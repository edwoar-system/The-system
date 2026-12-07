// Coins for the things that aren't quests but are the point: sleeping and getting up on time, keeping the night
// block, keeping a "Lock in now" to the end, keeping last night's promise (the phone-free first hour), learning
// (time and score) and today's goals. All small, all capped, all in one place so the economy stays easy to tune.
// Anchor (game/economy.js): a good day of quests is about 40 coins; a day that also gets all of these right adds
// about 20–25.
import { bedTonight, wakeTonight } from "./profile";
import { nightSummary } from "./alarms";
import { saidGoodnight } from "./night";

export const BONUS = {
  sleepBed: 3, // in bed on time
  sleepUp: 3, // up on time
  sleepGrace: 0.25, // hours after the time that still count
  night: 3, // the night block kept (no unlock all night)
  commit: 3, // the phone-free first hour you promised last night, done
  lockPer: 15, // minutes of a kept "Lock in now" per coin (×2 when there was no way out)
  lockMax: 8, // per lock
  lockDay: 12, // per day
  learnPer: 5, // minutes of learning per coin
  learnMaxSession: 4,
  learnScore: [[1, 2], [0.8, 1]], // score ≥ … → extra coins
  learnDay: 10,
  goal: 1, // each of the first 3 goals of the day reached
  goalsAll: 3, // every goal of the day reached (at least 2)
};

const hourOf = (ms) => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60; };

// Last night, paid at the morning check-in. bed/up: true (on time), false (late) or null (no way to tell).
// In bed: asleep from Apple Health, or the goodnight in Wind down, by tonight's bedtime (+15 min).
// Up: the alarm you stopped or Health's wake-up, within your wake window (+15 min); without either, the check-in
// itself counts only when it shows you were up in time (it can't show you weren't).
export function sleepPay(player, dateKey, now = Date.now()) {
  const rec = nightSummary(player?.nights?.[dateKey]);
  const start = rec?.start ?? saidGoodnight(player, now) ?? null;
  let bed = null;
  if (start) {
    let h = hourOf(start);
    if (h < 15) h += 24; // after midnight
    bed = h <= bedTonight(player?.profile, start) + BONUS.sleepGrace;
  }
  const upAt = rec?.up ?? null;
  const { wake, wakeLate } = wakeTonight(player?.profile, upAt ?? now);
  const u = hourOf(upAt ?? now);
  const inWindow = u >= wake - 2 && u <= wakeLate + BONUS.sleepGrace;
  const up = upAt ? inWindow : inWindow ? true : null;
  return { bed, up, coins: (bed ? BONUS.sleepBed : 0) + (up ? BONUS.sleepUp : 0) };
}

// The night block (a bedtime rule) kept: no unlock of it and no pass from 18:00 last night until now.
// null when no night block applied last night.
export function nightKept(player, dateKey, now = Date.now()) {
  const b = player?.blocking;
  if (!b?.on) return null;
  const y = new Date(`${dateKey}T12:00:00`);
  y.setDate(y.getDate() - 1);
  const iosDay = y.getDay() + 1;
  const rules = (b.rules ?? []).filter((r) => r.on !== false && r.kind === "bedtime" && (!r.days?.length || r.days.includes(iosDay)));
  if (!rules.length) return null;
  y.setHours(18, 0, 0, 0);
  const from = y.getTime();
  const u = b.unlock;
  const lifted = u?.from >= from && u.from <= now && (u.pass || !u.rules || u.rules.some((id) => rules.some((r) => r.id === id)));
  const pass = player.passUsedAt >= from && player.passUsedAt <= now;
  return !lifted && !pass;
}

// A "Lock in now" that ran to its end (not ended early, no pass during it): coins once, by its length.
export function lockReward(player, now = Date.now(), today = null) {
  const l = player?.blocking?.lockNow;
  if (!l?.from || !l.until || l.until > now) return null;
  if (player.lockPaid?.from === l.from) return null;
  const min = Math.max(0, Math.round((l.until - l.from) / 60000));
  const pass = player.passUsedAt >= l.from && player.passUsedAt < l.until;
  const paidToday = today && player.lockPaid?.date === today ? player.lockPaid.day ?? 0 : 0;
  const base = pass ? 0 : Math.floor(min / BONUS.lockPer) * (l.strength === "none" ? 2 : 1);
  return { from: l.from, min, kept: !pass, coins: Math.max(0, Math.min(BONUS.lockMax, base, BONUS.lockDay - paidToday)), paidToday };
}

// Learning: a coin per 5 minutes (max 4 a session), +1/+2 for a good score, at most 10 a day.
export function learnCoins(minutes, score, paidToday = 0) {
  const base = Math.min(BONUS.learnMaxSession, Math.floor(Math.max(0, minutes) / BONUS.learnPer));
  const extra = score == null ? 0 : (BONUS.learnScore.find(([min]) => score >= min)?.[1] ?? 0);
  return Math.max(0, Math.min(base + extra, BONUS.learnDay - paidToday));
}
