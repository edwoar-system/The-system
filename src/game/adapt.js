// The System learns with you (level 1). Per skill it keeps the last outcomes of its quests on your board (done or
// not): skipped a lot → its quests come smaller; done every time → a little bigger. One step a week at most, never
// below half or above one and a half times the usual length. "Too easy / too hard" on a done quest moves it at once.
// Sick days don't count, nor quests you swapped for a plan of your own. Only counts, never what you typed.
// players.adapt = { [skill]: { r: "1101…" (newest last), f: factor, at: week of the last change, fb: last feedback } }.
// Pure rules; lib/day.js records (when a new board is made) and applies them (getQuest), QuestSheet asks.

export const ADAPT_KEEP = 10; // outcomes kept per skill
export const ADAPT_MIN_N = 4; // needed before anything changes
export const F_MIN = 0.5;
export const F_MAX = 1.5;
export const STEP_DOWN = 0.8;
export const STEP_UP = 1.1;
export const LOW = 0.35; // done less often than this → smaller
export const HIGH = 0.9; // done at least this often (over 6+) → bigger
export const FEEL = { easy: 1.15, hard: 0.8, right: 1 };

const clamp = (f) => Math.round(Math.min(F_MAX, Math.max(F_MIN, f)) * 100) / 100;
const rateOf = (r) => (r.length ? [...r].filter((c) => c === "1").length / r.length : null);

// The board of a day → { skill: [1, 0, …] } (main quests, extra quests and the side quest that had a skill).
export function outcomes(day, getQuest) {
  const out = {};
  const add = (x) => {
    if (!x?.id || x.by === "did") return; // a stand-in: the quest itself wasn't done or skipped
    const q = getQuest(x.id);
    if (!q?.skill || q.planned || q.did || q.trial || q.challenge || q.rehab || q.program != null) return;
    (out[q.skill] = out[q.skill] ?? []).push(x.done ? 1 : 0);
  };
  (day?.mains ?? []).forEach(add);
  (day?.guild ?? []).forEach(add);
  if (day?.side) add(day.side);
  return out;
}

// One skill's entry after new outcomes (week = this week's key, so it moves at most once a week).
export function nextEntry(cur, list, week) {
  const e = { r: "", f: 1, ...(cur ?? {}) };
  const r = (e.r + list.join("")).slice(-ADAPT_KEEP);
  const out = { ...e, r };
  if (r.length < ADAPT_MIN_N || e.at === week) return out;
  const rate = rateOf(r);
  if (rate < LOW && e.f > F_MIN) return { ...out, f: clamp(e.f * STEP_DOWN), at: week };
  if (rate >= HIGH && r.length >= 6 && e.f < F_MAX) return { ...out, f: clamp(e.f * STEP_UP), at: week };
  return out;
}

// Yesterday's board into the record (lib/day.js ensureDay, when today's board is made).
export function recordDay(adapt, day, getQuest, { sick = false, week = "" } = {}) {
  const next = { ...(adapt ?? {}) };
  if (!day || sick || day.first) return next;
  for (const [skill, list] of Object.entries(outcomes(day, getQuest))) next[skill] = nextEntry(next[skill], list, week);
  return next;
}

// "Too easy" / "Just right" / "Too hard" on a done quest of this skill. One answer a day per skill counts: a
// second answer the same day replaces the first (it doesn't stack).
export function feelEntry(cur, feel, week, today) {
  const e = { r: "", f: 1, ...(cur ?? {}) };
  const base = e.fbDate === today && e.fbBase != null ? e.fbBase : e.f;
  return { ...e, f: clamp(base * (FEEL[feel] ?? 1)), fb: feel, fbDate: today, fbBase: base, at: week };
}

// A quest of a skill the System has learned about: its length moves with the factor (in 5-minute steps, at least 5,
// never over your own maximum for the skill).
export function withAdapt(q, adapt, profile = null) {
  const f = q?.skill ? adapt?.[q.skill]?.f : null;
  if (!f || f === 1 || !q.minutes || q.did || q.trial || q.planned || q.challenge || q.rehab) return q;
  let minutes = Math.max(5, Math.round((q.minutes * f) / 5) * 5);
  const max = profile?.skillPrefs?.[q.skill]?.maxMin;
  if (max && minutes > max) minutes = max;
  return minutes === q.minutes ? q : { ...q, minutes, adapted: f, baseMinutes: q.minutes };
}

// What the System has learned about a skill, for the skill page: null when nothing yet.
export function adaptView(adapt, skill) {
  const e = adapt?.[skill];
  if (!e?.r) return null;
  return { n: e.r.length, done: [...e.r].filter((c) => c === "1").length, f: e.f ?? 1, fb: e.fb ?? null };
}

// Level 2, only if you turn it on (Settings → The System learns): anonymous counts per week — per skill, how many
// of its quests were on boards and how many got done — added up for everyone in stats/w-<Monday>. Never who you
// are, never what you typed, never Screen Time. players.statsWeek = { key, s: { skill: [offered, done] } }.
export const STATS_MIN_PEOPLE = 5; // a skill's line shows only when at least this many people shared it
export function addToWeek(statsWeek, day, getQuest, week) {
  const cur = statsWeek?.key === week ? statsWeek : { key: week, s: {} };
  const s = { ...cur.s };
  for (const [skill, list] of Object.entries(outcomes(day, getQuest))) {
    const [o, d] = s[skill] ?? [0, 0];
    s[skill] = [o + list.length, d + list.filter(Boolean).length];
  }
  return { key: week, s };
}
// Everyone's rate for a skill from a week's doc: null when too few people shared it.
export function crowdRate(doc, skill) {
  const x = doc?.s?.[skill];
  if (!x || (x.p ?? 0) < STATS_MIN_PEOPLE || !x.o) return null;
  return x.d / x.o;
}
