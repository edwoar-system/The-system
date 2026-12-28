// Autopilot in Firestore (the rules are in game/autopilot.js): start a run, stop it early, end it, keep the record.
// Starting writes the run, its App blocking rules and the settings it changes in one transaction (and rebuilds
// today's board when today is day 1); ending puts back what it changed (game/autopilot.js apRestore).
import { useEffect, useRef } from "react";
import { collection, deleteField, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { playerRef, rebuildOpen } from "./board";
import { asReplace } from "./day";
import { showSystem } from "./popup";
import { todayKey } from "../game/quests";
import { addDays } from "../game/streak";
import { RULE_SLOTS, makePlan, monitorCount } from "../game/blocking";
import { FOCUS_MAX, LOG_MAX, NOTE_MAX, STOP_WAIT_H, apExitPrice, apFocused, apMark, apOn, apOver, apRestore, apRules, apRun, apSettings, apStop, apStopDue, apSummary, canStartToday, cleanPlan, cleanText, startMoment } from "../game/autopilot";
import { isHard } from "../game/hard";
import { setNoAppDelete } from "./systemNative";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const HOUR = 3600000;
const durText = (min) => { const m = Math.round(min); return m < 60 ? fill(t.autopilot.mins, { m }) : m % 60 ? fill(t.autopilot.hoursMins, { h: Math.floor(m / 60), m: m % 60 }) : fill(t.autopilot.hours, { h: m / 60 }); };

// The blocking map with a run's rules, exemptions and settings taken out again (null = wasn't set before).
function restored(blocking, run) {
  const patch = apRestore(blocking, run);
  const out = { ...(blocking ?? {}), ...patch };
  for (const [k, v] of Object.entries(patch)) if (v === null) delete out[k];
  return out;
}

// What a finished run leaves in the log (the last LOG_MAX). `last` = the player's board: when it's a day of the run
// that has no mark yet (the new day's mark comes with ensureDay, which may not have run yet), it counts too.
function logEntry(run, today, last, how, player = null) {
  const marks = { ...(run.marks ?? {}) };
  if (last?.date && !marks[last.date]) {
    const m = apMark(run, last);
    if (m && (m === "kept" || last.date < today)) marks[last.date] = m;
  }
  const s = apSummary({ ...run, marks }, today, null);
  const p = run.plan ?? {};
  // Enough of the plan to still show work that's done on today's board (game/autopilot.js pastRunFor), with the
  // blocks, dinner and order it was planned with.
  const plan = {
    work: p.work ?? [], level: p.level ?? null, strict: p.strict ?? null, weekend: p.weekend ?? "same", bad: p.bad ?? "full", startSchool: p.startSchool ?? 16, sessions: !!p.sessions, startFree: p.startFree ?? 10,
    ...(p.smart ? { smart: true, block: p.block ?? null, dinner: p.dinner ?? null, tests: p.tests ?? [], goal: p.goal ?? "" } : {}),
  };
  // The minutes you focused: the days that ended, and the last board when it's still a day of the run.
  const mins = apFocused(run, player, today, last?.date && last.date >= run.start && last.date <= run.end ? last : null, t.autopilot).total;
  return {
    start: run.start, end: run.end, days: run.days, work: s.work, level: plan.level, strict: plan.strict, plan, kept: s.kept, missed: s.missed, sick: s.sick, away: s.away, how, at: Date.now(),
    mins, ...(p.goal ? { goal: p.goal } : {}),
    // For "run it again": the whole plan and the gate's id (apps picked on the phone are kept under it).
    again: { plan: p, gate: run.rules?.gate ?? null },
  };
}

// The fields that end a run now. how: done | stopped | coins | shield | wait. rebuild: today's open work turns back
// into normal quests (a run stopped in the middle of a day).
function endFields(player, uid, how, extra = {}) {
  const run = apRun(player);
  const today = todayKey();
  const blocking = restored(player.blocking, run);
  const log = [...(player.autopilotLog ?? []), logEntry(run, today, player.day, how, player)].slice(-LOG_MAX);
  const next = { autopilot: deleteField(), autopilotLog: log, blocking: asReplace(player.blocking, blocking), ...extra };
  const view = { autopilot: null, blocking };
  return { next, view, log: log[log.length - 1] };
}

// answers: the interview's (game/autopilot.js cleanPlan reads them); when: "today" | "tomorrow"; ids: { gate, night }
// when apps were picked on the phone under the gate's id. Returns { start, today, kept }.
export function startAutopilot(uid, answers, when, ids = {}) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const today = todayKey();
    const old = apRun(player);
    if (old && !apOver(player, today)) throw new Error("running");
    const now = Date.now();
    const plan = cleanPlan(answers, player);
    const startToday = when === "today" && canStartToday(plan, player, new Date(now));
    const start = startToday ? today : addDays(today, 1);
    // A run that ended without being cleared (the app wasn't opened since): its rules and settings go first.
    const base = old ? restored(player.blocking, old) : { ...(player.blocking ?? {}) };
    const { gate, night } = apRules(plan, player.profile, { gate: t.autopilot.ruleGate, night: t.autopilot.ruleNight }, ids);
    const { set, saved, kept } = apSettings(base, plan, { hard: isHard(player, now) });
    const exempt = { ...(base.exempt ?? {}) };
    if (!startToday) { const at = startMoment(player.profile, today); exempt[gate.id] = at; if (night) exempt[night.id] = at; }
    const blocking = { ...base, ...set, rules: [...(base.rules ?? []).filter((r) => r.auto !== "ap"), gate, ...(night ? [night] : [])], exempt };
    const need = monitorCount(makePlan(blocking, player.profile, now));
    if (need > RULE_SLOTS) { const e = new Error("slots"); e.n = need; throw e; }
    const run = { v: 1, since: now, start, days: plan.days, end: addDays(start, plan.days - 1), plan, rules: { gate: gate.id, ...(night ? { night: night.id } : {}) }, set, saved, marks: {} };
    const next = { autopilot: run, blocking: asReplace(player.blocking, blocking), ...(old ? { autopilotLog: [...(player.autopilotLog ?? []), logEntry(old, today, null, "done", player)].slice(-LOG_MAX) } : {}) };
    const out = startToday ? rebuildOpen(player, next, uid, { autopilot: run, blocking }) : next;
    tx.set(playerRef(uid), { ...out, updatedAt: serverTimestamp() }, { merge: true });
    return { start, today: startToday, kept };
  });
}

// Stop early, the way the run's level allows: free (Gentle), coins or a streak shield (Firm), a day of waiting
// (Strict: askStop), never (Locked). Leaving early goes in the quest log.
export function stopAutopilot(uid, how = "free") {
  const logRef = doc(collection(db, "players", uid, "log"));
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const run = apRun(player);
    if (!run) return { cost: 0 };
    const today = todayKey();
    const kind = apStop(run);
    if (kind === "none") throw new Error("locked");
    if (kind === "wait" && !apStopDue(run)) throw new Error("wait");
    let extra = {};
    let cost = 0;
    if (kind === "coins") {
      if (how === "shield") {
        if ((player.streakShields ?? 0) < 1) throw new Error("no-shield");
        extra = { streakShields: player.streakShields - 1 };
      } else {
        cost = apExitPrice(run, today);
        if ((player.coins ?? 0) < cost) throw new Error("no-coins");
        extra = { coins: player.coins - cost, coinsSpent: (player.coinsSpent ?? 0) + cost };
      }
    }
    const used = kind === "coins" ? (how === "shield" ? "shield" : "coins") : kind === "wait" ? "wait" : "stopped";
    const { next, view } = endFields(player, uid, used, extra);
    tx.set(playerRef(uid), { ...rebuildOpen(player, next, uid, view), updatedAt: serverTimestamp() }, { merge: true });
    if (kind !== "free" || cost) tx.set(logRef, { questId: "shop:autopilot-exit", title: t.autopilot.logStop, coins: -cost, slot: "shop", date: today, at: serverTimestamp() });
    return { cost };
  });
}

// Strict: ask to stop; it happens STOP_WAIT_H hours later (on the first open after that). Cancel any time.
export function askStop(uid, cancel = false) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const run = apRun(player);
    if (!run || apStop(run) !== "wait") throw new Error("no");
    const stopAt = cancel ? deleteField() : run.stopAt ?? Date.now() + STOP_WAIT_H * HOUR;
    tx.set(playerRef(uid), { autopilot: { stopAt }, updatedAt: serverTimestamp() }, { merge: true });
    return cancel ? null : stopAt;
  });
}

// A run whose last day is over (or whose Strict wait is up) ends on the first open after: its rules and settings
// go back, the record goes to the log. Returns the log entry, or null.
export function endAutopilot(uid) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const run = apRun(player);
    if (!run) return null;
    const over = apOver(player, todayKey());
    if (!over && !apStopDue(run)) return null;
    const { next, view, log } = endFields(player, uid, over ? "done" : "wait");
    tx.set(playerRef(uid), { ...(over ? next : rebuildOpen(player, next, uid, view)), updatedAt: serverTimestamp() }, { merge: true });
    return log;
  });
}

// What exactly, for one day (planned the evening before or that morning): { [work id]: text }; empty lines go.
// note = what got in the way today (one line, optional), on the run's record for that day.
export function savePlanFor(uid, date, focus, note = null, noteDate = null) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const run = apRun(player);
    if (!run) throw new Error("no");
    const clean = Object.fromEntries(Object.entries(focus ?? {}).map(([k, v]) => [k, cleanText(v, FOCUS_MAX)]).filter(([, v]) => v));
    // Only a few days are kept: the ones still to come and the last three.
    const from = addDays(todayKey(), -3);
    const days = Object.fromEntries(Object.entries({ ...(run.focus ?? {}), [date]: clean }).filter(([d, v]) => d >= from && Object.keys(v ?? {}).length));
    // Replaced, not merged: a line you cleared goes (lib/day.js asReplace).
    const patch = { focus: asReplace(run.focus ?? {}, days) };
    if (note != null && noteDate) {
      const n = cleanText(note, NOTE_MAX);
      const notes = { ...(run.notes ?? {}) };
      if (n) notes[noteDate] = n; else delete notes[noteDate];
      patch.notes = asReplace(run.notes ?? {}, notes);
    }
    tx.set(playerRef(uid), { autopilot: patch, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// After a run: did you reach its goal? value: "yes" | "partly" | "no", on its log entry (by its time).
export function answerGoal(uid, at, value) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const log = (player.autopilotLog ?? []).map((x) => (x?.at === at ? { ...x, goalHit: ["yes", "partly", "no"].includes(value) ? value : null } : x));
    tx.set(playerRef(uid), { autopilotLog: log, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// Open the Autopilot sheet from anywhere (a link, Settings search); the quest board shows it.
const openers = new Set();
export const onOpenAutopilot = (fn) => { openers.add(fn); return () => openers.delete(fn); };
export const openAutopilot = () => openers.forEach((fn) => fn());

// In Shell: ends a finished run on open and says how it went.
export function useAutopilotEnd(uid, player) {
  const run = apRun(player);
  const due = !!run && (apOver(player, todayKey()) || apStopDue(run));
  const busy = useRef(false);
  // Locked runs (build 1.11.0): apps can't be deleted while it runs, and can again once it's over or stopped.
  const locked = !!run && run.plan?.strict === "locked" && apOn(player, todayKey()) && !due;
  useEffect(() => { if (uid) setNoAppDelete(locked); }, [uid, locked]);
  useEffect(() => {
    if (!uid || !due || busy.current) return;
    busy.current = true;
    endAutopilot(uid).then((log) => {
      if (!log) return;
      // Sick and away days don't count either way.
      const off = (log.sick ?? 0) + (log.away ?? 0);
      const n = Math.max(0, (log.work ?? log.days) - off);
      const share = n ? log.kept / n : 0;
      const lines = [fill(t.autopilot.endLine, { kept: log.kept, n }), ...(log.mins ? [fill(t.autopilot.endFocused, { t: durText(log.mins) })] : []), ...(off ? [fill(t.autopilot.endOff, { n: off })] : []), t.autopilot.endSub[share >= 0.85 ? "great" : share >= 0.5 ? "ok" : "low"], ...(log.goal ? [t.autopilot.endGoal] : [])];
      showSystem({ title: t.autopilot.endTitle, lines, tone: share >= 0.5 ? "buff" : "info" });
    }).catch(() => {}).finally(() => { busy.current = false; });
  }, [uid, due]);
}
