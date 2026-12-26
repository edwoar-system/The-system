// Low battery (Dec 26, Edward, with a broken collarbone and tired: "still be reminded to do productive stuff, but
// way less… pushed to do more Japanese, more learning, more school… shouldn't just be on my phone the whole day").
// One switch for days when you can do little:
//   players.lowBattery = { since, n (1–3 things a day), min (10 | 15 | 20 minutes each), remind (0–3 a day) }
//   (absent or null = off; not in Hard mode)
// - The board (game/boardRules.js): what an injury needs (your own exercises), a phone-free hour you promised, and up
//   to n short things for your mind, picked for you so there's nothing to choose: your first priority if it's a mind
//   skill, a language you learn, school, reading; the last place rotates through your other mind skills by date.
// - Each is at most `min` minutes (`shortQuest`, applied in getQuest). No side quest, extras, programs or urgent quests.
// - No Penalty Zone (game/penalty.js), and one thing done keeps the streak (`batteryKept`, lib/day.js ensureDay).
// - Instead of the nudges, at most `remind` gentle reminders a day, each naming one small thing (game/notify.js).
// - The block screen suggests one of them instead of scrolling (`shieldInstead`, lib/blocking.js).
import { skillById } from "./guild";
import { isHard } from "./hard";
import { dayNum } from "./skills";

export const BATTERY_N = [1, 2, 3];
export const BATTERY_MIN = [10, 15, 20];
export const BATTERY_REMIND = [0, 1, 2, 3];
export const BATTERY_DEFAULTS = { n: 3, min: 15, remind: 3 };

export const LANGUAGES = ["japanese", "korean", "mandarin", "russian", "spanish", "french", "german", "italian", "portuguese", "latin"];
// Calm ones that count as "mind" too.
const CALM = ["meditation", "journal", "philosophy", "deepwork"];
// Need two good hands: left out while an arm, shoulder or collarbone is hurt.
const HANDS = ["crafts", "cube", "music", "typing", "photo"];
const UPPER = ["collarbone", "shoulder", "elbow", "wrist", "hand", "ribs"];
// School comes right after your first priority and a language; reading leads the rotating last place.
const SCHOOL = "study";
const ROTATE_FIRST = "reading";

export const isMindSkill = (id) => skillById[id]?.stat === "INT" || CALM.includes(id);

export function batterySettings(player) {
  const b = player?.lowBattery;
  if (!b || typeof b !== "object") return null;
  return {
    since: b.since ?? null,
    n: BATTERY_N.includes(b.n) ? b.n : BATTERY_DEFAULTS.n,
    min: BATTERY_MIN.includes(b.min) ? b.min : BATTERY_DEFAULTS.min,
    remind: BATTERY_REMIND.includes(b.remind) ? b.remind : BATTERY_DEFAULTS.remind,
  };
}

// On for `date` (a "2026-12-27" key, or today when left out): switched on, from its start, and never in Hard mode.
export function batteryOn(player, date = null) {
  const b = batterySettings(player);
  if (!b || isHard(player)) return false;
  return !b.since || !date || b.since <= date;
}

const dayIndex = (date) => (date ? dayNum(date) : 0);

// Today's short things, in order: ids like "g:japanese". ok(id) = the quest exists and nothing hurt rules it out.
// 1 a day = the first of: your first priority, a language you learn, school. 2 = the first two. 3 = those two and a
// last place that goes round your other mind skills day by day, reading first.
export function batteryPicks(player, date, ok = () => true) {
  const b = batterySettings(player) ?? BATTERY_DEFAULTS;
  const upper = (player?.injuries ?? []).some((x) => UPPER.includes(x?.part));
  const fine = (sk) => isMindSkill(sk) && !(upper && HANDS.includes(sk)) && ok(`g:${sk}`);
  const uniq = (list) => [...new Set(list.filter(Boolean))];
  const picked = (player?.profile?.picked ?? []).filter(fine);
  const prio = (player?.priorities ?? []).map((p) => p?.skill ?? p?.skills?.[0]).filter((sk) => sk && fine(sk));
  // A language you learn: picked, practised every morning, or trained in the last 30 days.
  const recent = (sk) => (player?.skills?.[sk]?.days ?? []).some((d) => d >= dayIndex(date) - 30);
  const langs = uniq([...picked, ...(player?.morningCourses ?? []), ...LANGUAGES.filter(recent)].filter((sk) => LANGUAGES.includes(sk) && fine(sk)));
  const core = uniq([prio[0], langs[0], fine(SCHOOL) ? SCHOOL : null]);
  const pool = uniq([fine(ROTATE_FIRST) ? ROTATE_FIRST : null, ...prio.slice(1), ...picked, ...langs.slice(1)]).filter((sk) => !core.includes(sk));
  const out = core.slice(0, b.n >= 3 ? 2 : b.n);
  if (b.n >= 3 && pool.length) out.push(pool[dayIndex(date) % pool.length]);
  for (const sk of [...core, ...pool]) if (out.length < b.n && !out.includes(sk)) out.push(sk);
  return out.slice(0, b.n).map((sk) => `g:${sk}`);
}

// Short versions of the usual mind quests (titles say the minutes).
const SHORT = {
  study: "School: {min} min on one small part of one subject",
  reading: "Read for {min} min",
  latin: "Latin: {min} min, 10 words or a few lines",
  chess: "Chess: {min} min of puzzles",
  coding: "Coding: {min} min on one small thing",
  writing: "Writing: {min} min, one paragraph",
  maths: "Maths: {min} min, a few problems",
  deepwork: "Focus: {min} min on one thing, phone in another room",
};

// A quest while the battery is low: never longer than `min`, the title saying so.
export function shortQuest(q, min) {
  if (!q || !min || q.did || q.trial || q.challenge || q.planned || q.own) return q;
  if (!q.skill || !isMindSkill(q.skill) || !q.minutes || q.minutes <= min) return q;
  const title = SHORT[q.skill] ? SHORT[q.skill].replace("{min}", String(min))
    : /\b\d+ min\b/.test(q.title ?? "") ? q.title.replace(/\b\d+ min\b/, `${min} min`)
      : `${q.title} (${min} min)`;
  return { ...q, minutes: min, title, baseMinutes: q.baseMinutes ?? q.minutes, short: true };
}

// The streak holds over a low-battery day with at least one thing done (yesterday's board, read on the new day).
export function batteryKept(lastDay) {
  if (!lastDay?.rules?.some((n) => n.id === "battery")) return false;
  return (lastDay.mains ?? []).some((m) => m.done);
}

// When the reminders come: spread over your day (from a few hours after you wake to a few before the evening),
// out of busy blocks. hours: { wake, evening } in hours; outside(h) moves h out of a busy block (or null).
export function batteryTimes(remind, { wake, evening }, outside = (h) => h) {
  const n = Math.max(0, Math.min(3, remind | 0));
  if (!n) return [];
  const from = wake + 2.5;
  const to = Math.max(from, Math.min(evening - 2, 20));
  const raw = n === 1 ? [from + (to - from) * 0.35] : Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
  return [...new Set(raw.map((h) => Math.round(h * 4) / 4).map((h) => outside(h)).filter((h) => h != null))];
}

// The block screen's line: the first thing on a low-battery day, by skill.
export function shieldInstead(player, date) {
  if (!batteryOn(player, date)) return null;
  const first = batteryPicks(player, date)[0];
  const sk = first ? first.slice(2) : null;
  return sk && skillById[sk] ? skillById[sk].name : null;
}
