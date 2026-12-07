// "Slowly stop": cut something down step by step instead of all at once (social media, gaming, sweets, coffee…).
// From where you are now (start, per day) to where you want to be (goal) in a number of weekly steps. A week that
// went well (4 days or more within the limit) moves you one step down; a hard week holds the step (never back up,
// never a penalty). When the last step holds for a week, it's done: that's the new normal.
// Kinds: "app" = minutes a day of apps you block (a blocking rule): the limit becomes that rule's daily cap, so
// after it the apps stay sealed until tomorrow (only ever tighter than what you had); "minutes" and "count" =
// something you log yourself with one tap (+1 coffee, +15 min gaming).
// players.tapers = [{ id, kind, name, unit, start, goal, steps, step, weekKey, startedOn, ruleId?, days, done? }].
// Pure rules; lib/taper.js writes (and lib/day.js ensureDay records the days and moves the weeks).
import { usageOf } from "./allowance";
import { mondayOf } from "./gymPlus";

export const TAPER_MAX = 4;
export const DAYS_KEEP = 21;
export const KEEP_DAYS = 4; // days within the limit for a good week
export const STEPS = [3, 4, 5, 6, 8]; // weeks
export const CAP_COOL = 24 * 60; // after the day's minutes: sealed for the rest of the day (usage starts over at midnight)
export const PRESETS = [
  { id: "social", kind: "app", unit: "min", start: 90, goal: 20, steps: 6 },
  { id: "video", kind: "app", unit: "min", start: 90, goal: 30, steps: 5 },
  { id: "games", kind: "minutes", unit: "min", start: 120, goal: 45, steps: 6 },
  { id: "sweets", kind: "count", unit: "times", start: 4, goal: 1, steps: 4 },
  { id: "coffee", kind: "count", unit: "cups", start: 4, goal: 1, steps: 4 },
  { id: "energy", kind: "count", unit: "cans", start: 2, goal: 0, steps: 4 },
  { id: "own", kind: "count", unit: "times", start: 5, goal: 0, steps: 5 },
];
export const presetById = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
export const stepOf = (t) => (t.kind === "count" ? 1 : 5); // what one tap adds

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const activeTapers = (player) => (Array.isArray(player?.tapers) ? player.tapers : []).filter((t) => t && !t.done);

// The limit at a step: from start (step 0) to goal (the last step). The cut so far is rounded up (whole times,
// minutes in fives), so every early step is a real step down and any plateau comes at the end, near the goal.
export function limitAt(t, step) {
  const s = Math.min(t.steps, Math.max(0, step));
  const cut = ((t.start - t.goal) * s) / t.steps;
  const v = t.kind === "count" ? t.start - Math.ceil(cut - 1e-9) : t.start - Math.ceil(cut / 5 - 1e-9) * 5;
  return Math.max(t.goal, v);
}
export const todayLimit = (t) => limitAt(t, t.step ?? 1);

export function newTaper(preset, fields, today) {
  const p = presetById[preset] ?? presetById.own;
  const start = Math.max(1, Number(fields.start ?? p.start) | 0);
  const goal = Math.max(0, Math.min(start - 1, Number(fields.goal ?? p.goal) | 0));
  const steps = STEPS.includes(Number(fields.steps)) ? Number(fields.steps) : p.steps;
  const name = String(fields.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!name) return null;
  return {
    id: newId(), preset: p.id, kind: p.kind, unit: fields.unit ?? p.unit, name, start, goal, steps, step: 1,
    weekKey: mondayOf(today), startedOn: today, days: {}, ...(p.kind === "app" && fields.ruleId ? { ruleId: fields.ruleId } : {}),
  };
}

// Today's amount: logged (count/minutes) or the minutes the linked rule's apps were open (app).
export function amountOn(t, player, date) {
  if (t.kind === "app") {
    const u = usageOf(player?.blocking, date);
    return t.days?.[date] ?? (u.tot?.[t.ruleId] ?? 0);
  }
  return t.days?.[date] ?? 0;
}
export const keptOn = (t, player, date) => amountOn(t, player, date) <= todayLimit(t);

// One tap (+ or −) on today's count.
export function logTap(t, date, dir) {
  const cur = t.days?.[date] ?? 0;
  const next = Math.max(0, cur + dir * stepOf(t));
  return { ...t, days: trimDays({ ...(t.days ?? {}), [date]: next }) };
}
function trimDays(days) {
  const keys = Object.keys(days).sort().slice(-DAYS_KEEP);
  return Object.fromEntries(keys.map((k) => [k, days[k]]));
}

// The day that just ended, written down (app tapers: from that day's use; logged ones: 0 when nothing was logged).
export function recordDay(tapers, player, date) {
  return (tapers ?? []).map((t) => {
    if (t.done || date < t.startedOn || t.days?.[date] != null) return t;
    const v = t.kind === "app" ? usageOf(player?.blocking, date).tot?.[t.ruleId] ?? 0 : 0;
    return { ...t, days: trimDays({ ...(t.days ?? {}), [date]: v }) };
  });
}

// A new week: last week's days decide. Good (KEEP_DAYS within the limit) → one step down, or done after the
// last step held; else the step holds. Returns the tapers and what changed ({ id, kind: "down" | "done" | "held" }).
export function advanceWeek(tapers, today) {
  const week = mondayOf(today);
  const changes = [];
  const out = (tapers ?? []).map((t) => {
    if (t.done || t.weekKey === week) return t;
    const limit = todayLimit(t);
    const lastWeek = Object.entries(t.days ?? {}).filter(([d]) => d >= t.weekKey && d < week);
    const kept = lastWeek.filter(([, v]) => v <= limit).length;
    if (kept >= KEEP_DAYS) {
      if (t.step >= t.steps) { changes.push({ id: t.id, kind: "done" }); return { ...t, weekKey: week, done: true, doneOn: today }; }
      changes.push({ id: t.id, kind: "down", limit: limitAt(t, t.step + 1) });
      return { ...t, step: t.step + 1, weekKey: week };
    }
    changes.push({ id: t.id, kind: "held" });
    return { ...t, weekKey: week };
  });
  return { tapers: out, changes };
}

// The daily cap an app taper puts on its blocking rule: never looser than the cap the rule already has.
export function taperCap(cap, limit) {
  const after = Math.max(1, limit);
  if (!cap?.after || !cap?.cool) return { after, cool: CAP_COOL };
  return { after: Math.min(cap.after, after), cool: Math.max(cap.cool, CAP_COOL) };
}
// The blocking rules with every app taper's cap applied.
export function rulesWithTapers(rules, tapers) {
  const byRule = Object.fromEntries(activeTapers({ tapers }).filter((t) => t.kind === "app" && t.ruleId).map((t) => [t.ruleId, t]));
  return (rules ?? []).map((r) => (byRule[r.id] ? { ...r, cap: taperCap(r.cap, todayLimit(byRule[r.id])) } : r));
}
