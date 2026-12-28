// The phone block when you get up: no phone for the first part of the morning, for as long as you choose
// (15 min, 30 min, an hour, or your own length). Promised the night before (players.commit = { date, nophone, min })
// or chosen in the morning check-in (day.checkin.nophoneMin). It locks your apps from "Start the day" and puts the
// `nophone` main quest on the board, which finishes by itself when the lock runs out.
import { actionsFor, statesBetween } from "./blocking";
import { todayKey } from "./quests";

export const WAKE_CHOICES = [15, 30, 60];
export const WAKE_MIN = 5;
export const WAKE_MAX = 180;
export const WAKE_DEFAULT = 60;

export const cleanWake = (m) => Math.max(WAKE_MIN, Math.min(WAKE_MAX, Math.round(Number(m) || WAKE_DEFAULT)));
// The length promised last night for this morning, if any.
export const promisedWake = (player, dateKey) => (player?.commit?.date === dateKey && player.commit.nophone ? cleanWake(player.commit.min ?? WAKE_DEFAULT) : null);
// Today's length: chosen in the check-in, else promised, else an hour.
export const wakeMinutes = (player, day) => cleanWake(day?.checkin?.nophoneMin ?? promisedWake(player, day?.date) ?? WAKE_DEFAULT);

// The quest for it: the effort counts about a quarter of the phone-free time (an hour = 15 min of effort).
export function wakeQuest(base, minutes, words) {
  if (!base) return null;
  const label = minutes === 60 ? words?.hourTitle ?? "hour" : `${minutes} min`;
  return { ...base, title: String(words?.title ?? "Phone-free first {n} after waking").replace("{n}", label), minutes: Math.max(5, Math.round(minutes / 4 / 5) * 5), lockMin: minutes };
}

// ---------- Started by stopping your alarm (build 1.11.0) ----------
// Promised last night with "Start it when I stop my alarm" on (blocking.wakeAuto): the app arms that morning
// (03:00–13:00, the "arm") and the phone starts the "wake" monitor when a The System alarm is stopped in it
// (lib/blocking.js armWake, modules/system-native systemStartWakeLock).
export const WAKE_ACT = "wake";
export const WAKE_SHIELD = "wake"; // its own block screen, so a lock running at night keeps its own
const dayStartMs = (date) => new Date(`${date}T00:00:00`).getTime();
export function wakeArmFor(player, now = Date.now()) {
  const c = player?.commit;
  if (!player?.blocking?.wakeAuto || !c?.nophone || !c.date) return null;
  if (c.date !== todayKey(new Date(now)) && c.date !== todayKey(new Date(now + 86400000))) return null;
  const start = dayStartMs(c.date);
  const arm = { date: c.date, from: start + 3 * 3600000, to: start + 13 * 3600000, min: Math.max(15, cleanWake(c.min ?? WAKE_DEFAULT)) };
  return now > arm.to ? null : arm;
}
// Did the alarm start it (`started`, ms) inside this arm's window, and is it still running at `now`?
export const wakeRan = (arm, started) => !!arm && Number.isFinite(Number(arm.from)) && started >= arm.from && started <= arm.to;
export const wakeRunning = (arm, started, now = Date.now()) => wakeRan(arm, started) && now >= started && now < started + Math.max(15, Number(arm.min) || 60) * 60000;
// The lock the alarm started (read from the phone), when the plan doesn't have it yet; null otherwise.
export function wakeLockToSave(player, started, arm, now = Date.now()) {
  if (!wakeRan(arm, started)) return null;
  if (todayKey(new Date(started)) !== todayKey(new Date(now))) return null;
  const cur = player?.blocking?.lockNow;
  if (cur?.why === "nophone" && Math.abs((cur.from ?? 0) - started) < 5 * 60000) return null;
  return { from: started, until: started + Math.max(15, Number(arm.min) || 60) * 60000, apps: "all", strength: "none", why: "nophone" };
}
// What the phone needs for a morning: the actions to start with, by the moment the alarm is stopped, and to end
// with, by the moment it ends ([{ at, actions }]: the last one at or before that moment applies).
export function wakeActions(plan, arm) {
  const mins = arm.min * 60000;
  const sealed = { ...plan, lockNow: { from: arm.from, until: arm.to + mins + 60000, apps: "all", strength: "none", why: "nophone" } };
  const toWake = (list) => list.map((a) => (a.shieldId === "lock" ? { ...a, shieldId: WAKE_SHIELD } : a));
  return {
    starts: statesBetween(sealed, arm.from, arm.to).map(([at, st]) => ({ at, actions: toWake(actionsFor(st)) })),
    ends: statesBetween(plan, arm.from + mins, arm.to + mins + 60000).map(([at, st]) => ({ at, actions: actionsFor(st) })),
  };
}
