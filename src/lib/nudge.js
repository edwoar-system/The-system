// Instead of scrolling: the phone side (game/nudge.js has the rules and the words).
// One Screen Time monitor, "nudge", runs every day from your wake time to your bedtime with one event per mark
// (30, 60, 90… minutes on the apps you picked). Each event's notification is written ahead of time with
// configureActions, again whenever the app opens or your day changes; the monitor itself is only restarted when
// the apps, the marks or the times change (a restart starts the day's count again).
// iOS 26 can fire these events too early (Apple forums, FB18061981): every event carries `neverTriggerBefore`
// (a mark can't be reached sooner than its minutes after the start), the same notification id (a burst shows as
// one), and skips when a bigger mark already fired today.
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { doc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { RNDA, authorized, pickSize, saveBlocking, screenTimeAvailable, selToken } from "./blocking";
import { currentDay, getQuest } from "./day";
import { quickLog } from "./quick";
import { addTodo } from "./todos";
import { NUDGE_ACTIVITY, NUDGE_SEL, firedSince, kindsOf, learnUp, nudgeEvents, nudgePlan, nudgeSettings, nudgeWindow, payNow } from "../game/nudge";
import { OPEN, questionById, questionOfDay } from "../game/questions";
import { courseById, COURSES } from "../game/courses";
import { activeInjuries } from "../game/injury";
import { sickOn } from "../game/sick";
import { batteryOn } from "../game/battery";
import { dayTimes } from "../game/profile";
import { boardKey } from "../game/penalty";
import { todayKey } from "../game/quests";
import { t } from "../i18n";

const STATE_KEY = "system_nudge"; // { sig, startMs, at, error? }
const HIST_KEY = "system_nudge_hist"; // [{ ms, kinds: { "30": "question" } }], the last 12 times the words changed
const SEEN_KEY = "system_nudge_seen"; // up to when fired marks were counted (ms)
const NOTE_ID = "system-nudge";
const safe = (f, d) => { try { return f(); } catch { return d; } };
const hash = (s) => { let h = 2166136261; for (const c of String(s ?? "")) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

export const nudgeReady = () => Platform.OS === "ios" && screenTimeAvailable();
export const nudgeApps = () => pickSize(NUDGE_SEL);

// What today looks like for the suggestions: your next open quest, a course, your book, a question, and what
// should step aside (an injury in the legs, a sick day, Low battery).
export function nudgeCtx(uid, player) {
  const date = boardKey(player ?? {});
  const day = currentDay(player, uid);
  const open = (day.mains ?? []).find((m) => !m.done && m.id !== "nophone");
  const qq = open ? getQuest(open.id, player) : null;
  const picked = player?.profile?.picked ?? [];
  const cid = (player?.morningCourses ?? []).find((id) => courseById[id]) ?? COURSES.find((c) => picked.includes(c.skill))?.id ?? null;
  // The question: today's, when it's an open one you haven't answered; else another open one, the same all day.
  const today = questionOfDay(uid, date, player?.thoughtsDone);
  const answeredToday = player?.thoughtDay?.date === date && (player.thoughtDay.n ?? 0) > 0;
  let q = today?.kind === "open" && !answeredToday ? today : null;
  if (!q) {
    const done = player?.thoughtsDone ?? {};
    const ids = OPEN.map((_, i) => `o${i}`).filter((id) => !done[id]);
    const list = ids.length ? ids : OPEN.map((_, i) => `o${i}`);
    q = questionById(list[parseInt(hash(`${uid}:${date}:nudge`), 36) % list.length]);
  }
  const inj = activeInjuries(player);
  return {
    date,
    quest: qq ? { id: open.id, slot: "main", title: qq.title } : null,
    course: cid ? { id: cid, name: courseById[cid].name } : null,
    book: player?.reading?.title ?? null,
    question: q ? { id: q.id, text: q.q } : null,
    injured: inj.length > 0,
    legsHurt: inj.some((x) => ["hip", "knee", "ankle", "foot"].includes(x.part)),
    sick: sickOn(player, date),
    battery: batteryOn(player, date),
  };
}

export function nudgePlanFor(uid, player) {
  const s = nudgeSettings(player?.blocking);
  const ctx = nudgeCtx(uid, player);
  return { s, ctx, plan: nudgePlan(player, s, ctx, t.instead, `${uid}:${ctx.date}`) };
}

function payloadOf(p, s) {
  return {
    title: p.title, body: p.body, identifier: NOTE_ID, threadIdentifier: NOTE_ID,
    ...(s.sound ? { sound: "default" } : {}),
    userInfo: { kind: "nudge", body: p.data },
  };
}

// Writes the words for every mark (cheap), and starts the monitor when it isn't running or its setup changed.
async function applyNudges(m, player, uid, now = Date.now()) {
  const { s, plan } = nudgePlanFor(uid, player);
  const running = safe(() => (m.getActivities() ?? []).includes(NUDGE_ACTIVITY), false);
  const prev = safe(() => m.userDefaultsGet(STATE_KEY), null) ?? null;
  if (!s.on || nudgeApps() === 0 || !plan.length) {
    if (running) safe(() => m.stopMonitoring([NUDGE_ACTIVITY]), null);
    if (prev) safe(() => m.userDefaultsRemove(STATE_KEY), null);
    return { on: false };
  }
  const win = nudgeWindow(dayTimes(player?.profile, now));
  const token = selToken(NUDGE_SEL);
  const sig = JSON.stringify([win.start, win.end, plan.map((p) => p.at), hash(token)]);
  const restart = !running || prev?.sig !== sig;
  const startMs = restart ? now : prev.startMs ?? now;
  // A mark can't be reached sooner than its minutes after the day's window opens either: guard the window that's
  // on now, or (after it closed) tomorrow's. Both are safe: Screen Time only counts inside the window.
  const at = (d, c) => { const x = new Date(d); x.setHours(c.hour, c.minute, 0, 0); return x.getTime(); };
  const endToday = at(now, win.end);
  const nextStart = now < endToday ? at(now, win.start) : at(now + 86400000, win.start);
  // The words first, so a mark reached right away already has them.
  for (const p of plan) {
    safe(() => m.configureActions({
      activityName: NUDGE_ACTIVITY, callbackName: "eventDidReachThreshold", eventName: String(p.at),
      actions: [{ type: "sendNotification", payload: payloadOf(p, s), neverTriggerBefore: Math.max(startMs, nextStart) + p.at * 60000, skipIfAlreadyTriggeredWithinMS: 10 * 60000, skipIfLargerEventRecordedSinceIntervalStarted: true }],
    }), null);
  }
  const kinds = Object.fromEntries(plan.map((p) => [String(p.at), p.kind]));
  const hist = safe(() => m.userDefaultsGet(HIST_KEY), []) ?? [];
  const lastKinds = hist[hist.length - 1]?.kinds;
  if (JSON.stringify(lastKinds) !== JSON.stringify(kinds)) safe(() => m.userDefaultsSet(HIST_KEY, [...hist, { ms: now, kinds }].slice(-12)), null);
  if (!restart) return { on: true, startMs };
  if (running) safe(() => m.stopMonitoring([NUDGE_ACTIVITY]), null);
  const events = plan.map((p) => ({ eventName: String(p.at), familyActivitySelection: token, threshold: { hour: Math.floor(p.at / 60), minute: p.at % 60 }, includesPastActivity: false }));
  try {
    await m.startMonitoring(NUDGE_ACTIVITY, { intervalStart: { ...win.start, second: 0 }, intervalEnd: { ...win.end, second: 0 }, repeats: true }, events);
    safe(() => m.userDefaultsSet(STATE_KEY, { sig, startMs, at: now }), null);
    if (!prev) safe(() => m.userDefaultsSet(SEEN_KEY, now), null);
    return { on: true, startMs, started: true };
  } catch (e) {
    safe(() => m.userDefaultsSet(STATE_KEY, { sig: null, startMs, at: now, error: String(e?.message ?? e).slice(0, 200) }), null);
    return { on: false, error: String(e?.message ?? e) };
  }
}

// Right now (after picking apps, which doesn't change the player): the same as the sync does.
export function nudgeSyncNow(uid, player) {
  const m = RNDA();
  if (!m || !uid || !player || !nudgeReady() || !authorized()) return Promise.resolve(null);
  return applyNudges(m, player, uid).catch(() => null);
}

// Marks that really fired since we last looked (not the too-early ones), with the kind each one carried.
export function newFires(m, player, now = Date.now()) {
  const s = nudgeSettings(player?.blocking);
  const st = safe(() => m.userDefaultsGet(STATE_KEY), null);
  const since = Math.max(Number(safe(() => m.userDefaultsGet(SEEN_KEY), 0)) || 0, now - 3 * 86400000);
  const records = {};
  for (const at of nudgeEvents(s)) {
    const ms = safe(() => m.userDefaultsGet(`events_${NUDGE_ACTIVITY}_eventDidReachThreshold_${at}`), null);
    if (ms) records[at] = ms;
  }
  const hist = safe(() => m.userDefaultsGet(HIST_KEY), []) ?? [];
  const win = nudgeWindow(dayTimes(player?.profile, now));
  const out = [];
  for (const f of firedSince(records, since)) {
    // Too early to be real: before its minutes after the start, or after the day's window began.
    const dayStart = new Date(f.ms);
    dayStart.setHours(win.start.hour, win.start.minute, 0, 0);
    if (st?.startMs && f.ms < st.startMs + f.at * 60000) continue;
    if (f.ms < dayStart.getTime() + f.at * 60000) continue;
    const h = [...hist].reverse().find((x) => x.ms <= f.ms);
    out.push({ ...f, kind: h?.kinds?.[String(f.at)] ?? null });
  }
  safe(() => m.userDefaultsSet(SEEN_KEY, now), null);
  return out;
}

// In Shell: keep the monitor and its words in step with your day; count what fired for the learning.
export function useNudgeSync(uid, player) {
  const live = useRef(player);
  live.current = player;
  const on = !!player?.blocking?.nudge?.on;
  let key = "off";
  if (on && player && nudgeReady()) {
    const { s, plan } = nudgePlanFor(uid, player);
    key = JSON.stringify([s, plan.map((p) => [p.at, p.body]), player?.profile?.wake, player?.profile?.bed, player?.profile?.wakeGoal, player?.profile?.bedGoal]);
  }
  useEffect(() => {
    if (!uid || !player || !nudgeReady() || !authorized()) return;
    const m = RNDA();
    if (!m) return;
    if (!on && !safe(() => (m.getActivities() ?? []).includes(NUDGE_ACTIVITY), false)) return;
    // After the blocking plan had its turn (it keeps a slot free for this one).
    const id = setTimeout(() => { applyNudges(m, live.current, uid).catch(() => {}); }, 1200);
    return () => clearTimeout(id);
  }, [key, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!uid) return undefined;
    const count = () => {
      const p = live.current;
      const m = RNDA();
      if (!p?.blocking?.nudge?.on || !m || !nudgeReady() || !authorized()) return;
      const fires = newFires(m, p).filter((f) => f.kind);
      if (fires.length) countShown(uid, fires.map((f) => f.kind)).catch(() => {});
      applyNudges(m, p, uid).catch(() => {});
    };
    const first = setTimeout(count, 4000);
    const sub = AppState.addEventListener("change", (st) => { if (st === "active") count(); });
    return () => { clearTimeout(first); sub.remove(); };
  }, [uid]);
}

// ---------- Database ----------

const pref = (uid) => doc(db, "players", uid);

async function countShown(uid, kinds) {
  await runTransaction(db, async (tx) => {
    const p = (await tx.get(pref(uid))).data() ?? {};
    let learn = p.nudgeLearn;
    for (const k of kinds) learn = learnUp(learn, k, "s", todayKey());
    tx.set(pref(uid), { nudgeLearn: learn, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// You did what it suggested: +1 coin (the first 3 a day), the count of scrolls broken, and the learning.
// water = a glass logged too; todo = the text added to today's list.
export async function nudgeDone(uid, kind, extra = {}) {
  if (kind === "water") await quickLog(uid, "water").catch(() => {});
  if (kind === "plan" && extra.todo) await addTodo(uid, extra.todo).catch(() => {});
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(pref(uid))).data() ?? {};
    const date = todayKey();
    const { pay: pays, day } = payNow(p.nudgeDay, date, !!extra.noCoin);
    tx.set(pref(uid), {
      nudgeLearn: learnUp(p.nudgeLearn, kind, "d", date),
      nudgeDay: day,
      feats: { scrollsBroken: (p.feats?.scrollsBroken ?? 0) + 1 },
      ...(pays ? { coins: (p.coins ?? 0) + pays } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return { coins: pays, n: day.n };
  });
}

// "Something else": a soft no for this kind.
export const nudgeNope = (uid, player, kind) =>
  setDoc(pref(uid), { nudgeLearn: learnUp(player?.nudgeLearn, kind, "n", todayKey()), updatedAt: serverTimestamp() }, { merge: true });

// "Not for me": this kind never comes again (until you tick it in the settings).
export function nudgeDrop(uid, player, kind) {
  const s = nudgeSettings(player?.blocking);
  const kinds = kindsOf(player, s).filter((k) => k !== kind);
  return saveBlocking(uid, { nudge: { ...(player?.blocking?.nudge ?? {}), kinds: kinds.length ? kinds : ["breathe"] } });
}

export const saveNudge = (uid, player, patch) => saveBlocking(uid, { nudge: { ...(player?.blocking?.nudge ?? {}), ...patch } });

// The phone-side state for the settings and System check: running, the marks, when it started, the last error.
export function nudgeStatus() {
  const m = RNDA();
  if (!m || !nudgeReady()) return { ready: false };
  const st = safe(() => m.userDefaultsGet(STATE_KEY), null);
  return { ready: true, authorized: authorized(), running: safe(() => (m.getActivities() ?? []).includes(NUDGE_ACTIVITY), false), startMs: st?.startMs ?? null, error: st?.error ?? null, apps: nudgeApps() };
}

// A test you can tap: the first nudge of today, as a notification in a few seconds (works in any app).
export async function sendTestNudge(uid, player, seconds = 6) {
  if (Platform.OS === "web") return false;
  const { plan, s } = nudgePlanFor(uid, player);
  const p = plan[0];
  if (!p) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: "nudge-test",
    content: { title: p.title, body: p.body, data: { ...p.data, test: true }, ...(s.sound ? { sound: "default" } : {}) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
  });
  return true;
}

export { NUDGE_SEL };
