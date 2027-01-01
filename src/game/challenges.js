// Challenges: a few things every day for a set number of days ("50 pull-ups, 50 fingertip push-ups and a
// 2-minute dead hang", "2 weeks of pre-snowboard"). While one runs, the board is only the challenge plus what
// supports it (stretching, a calm moment) at suggested times; the usual quests step aside (game/boardRules.js).
// "Too easy" / "Too hard" scale every amount up or down from the next quest on.
//
// players.challenge = { id, name, items: [{ id, name, amount, unit, skill?, note? }], support: [ids], days,
//   start: "YYYY-MM-DD", level (1 = as written), done: { "YYYY-MM-DD": true } }   (finished ones: challengeLog)
import { repsWork } from "./routines";

export const LEVEL_STEP = 0.15;
export const LEVEL_MIN = 0.4;
export const LEVEL_MAX = 2.5;
export const UNITS = ["reps", "secs", "min", "steps", "pages", "km"];

// Support quests (a time of day and a few minutes): what keeps the challenge going.
export const SUPPORT = {
  stretch: { skill: "stretch", minutes: 10, when: "morning" },
  mobility: { skill: "stretch", minutes: 8, when: "evening" },
  meditate: { skill: "meditation", minutes: 5, when: "evening" },
  walk: { skill: "walk", minutes: 20, when: "afternoon" },
  sleep: { skill: "sleep", minutes: 0, when: "night" },
};

export const CHALLENGES = [
  { id: "climber", days: 14, skill: "boulder", support: ["stretch", "meditate"], items: [
    { id: "pull", ex: "pullup", amount: 50, unit: "reps", skill: "pullups" },
    { id: "fingerpush", ex: "fingertipPushup", amount: 50, unit: "reps", skill: "fingers" },
    { id: "hang", ex: "deadHang", amount: 120, unit: "secs", skill: "fingers" },
  ] },
  { id: "snowboard", days: 14, skill: "snowboard", support: ["stretch", "mobility"], items: [
    { id: "squat", ex: "bwSquat", amount: 60, unit: "reps", skill: "pistol" },
    { id: "wallsit", ex: "wallSit", amount: 120, unit: "secs", skill: "iso" },
    { id: "plank", ex: "plank", amount: 90, unit: "secs", skill: "core" },
    { id: "jumps", ex: "jumpSquat", amount: 40, unit: "reps", skill: "snowboard" },
    { id: "balance", ex: "oneLegStand", amount: 60, unit: "secs", skill: "balance" },
  ] },
  { id: "pushup30", days: 30, skill: "pushups", support: ["mobility"], items: [{ id: "pushups", ex: "pushup", amount: 50, unit: "reps", skill: "pushups" }] },
  { id: "core14", days: 14, skill: "core", support: ["stretch"], items: [
    { id: "plank", ex: "plank", amount: 120, unit: "secs", skill: "core" },
    { id: "hollow", ex: "hollowHold", amount: 60, unit: "secs", skill: "core" },
    { id: "legraise", ex: "legRaise", amount: 30, unit: "reps", skill: "core" },
  ] },
  { id: "flex14", days: 14, skill: "stretch", support: ["meditate"], items: [
    { id: "pancake", amount: 3, unit: "min", skill: "stretch" },
    { id: "splits", amount: 3, unit: "min", skill: "stretch" },
    { id: "bridge", amount: 60, unit: "secs", skill: "stretch" },
  ] },
  { id: "steps21", days: 21, skill: "walk", support: ["stretch"], items: [{ id: "steps", amount: 10000, unit: "steps", skill: "walk" }] },
  { id: "read21", days: 21, skill: "reading", support: ["meditate"], items: [{ id: "pages", amount: 20, unit: "pages", skill: "reading" }] },
];
export const challengeById = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
export const challengeDay = (ch, today) => daysBetween(ch.start, today) + 1;
export const activeChallenge = (player, today) => {
  const ch = player?.challenge;
  return ch && ch.start <= today && challengeDay(ch, today) <= ch.days ? ch : null;
};
export const challengeOver = (player, today) => !!player?.challenge && challengeDay(player.challenge, today) > player.challenge.days;

// The amount for today: as written × your level, rounded to a sensible step.
export function amountOf(item, level = 1) {
  const x = item.amount * level;
  const step = item.unit === "steps" ? 500 : item.unit === "secs" ? 5 : item.unit === "min" ? 0.5 : item.unit === "km" ? 0.5 : 1;
  return Math.max(step, Math.round(x / step) * step);
}
// A rough time for the quest window and the board.
export function minutesOf(item, level = 1) {
  const n = amountOf(item, level);
  if (item.unit === "reps") return Math.max(5, Math.round(n / 8));
  if (item.unit === "secs") return Math.max(3, Math.round((n / 60) * 3));
  if (item.unit === "min") return Math.max(3, Math.round(n * 1.5));
  if (item.unit === "steps") return Math.round(n / 110);
  if (item.unit === "pages") return Math.round(n * 1.5);
  if (item.unit === "km") return Math.round(n * 7);
  return 10;
}

// Start one: a catalogue challenge (its words come from i18n) or your own ({ name, items, days }).
export function startChallenge(def, today, words = {}) {
  const items = (def.items ?? []).slice(0, 5).map((it, i) => ({
    id: it.id ?? `i${i}`, name: it.name ?? words.items?.[it.id] ?? it.id, amount: Math.max(1, Number(it.amount) || 1),
    unit: UNITS.includes(it.unit) ? it.unit : "reps", ...(it.skill ? { skill: it.skill } : {}), ...(it.note ? { note: it.note } : {}),
  }));
  return { id: def.id ?? "own", name: def.name ?? words.names?.[def.id] ?? "Challenge", items, support: (def.support ?? []).filter((s) => SUPPORT[s]),
    days: Math.max(3, Math.min(90, Number(def.days) || 14)), start: today, level: 1, done: {} };
}
export const rescale = (ch, harder) => ({ ...ch, level: Math.round(Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, (ch.level ?? 1) * (harder ? 1 + LEVEL_STEP : 1 - LEVEL_STEP))) * 100) / 100 });

// Quest ids on the board: `ch:<item>` and `chs:<support>`.
export const challengeIds = (ch) => [...ch.items.map((it) => `ch:${it.id}`), ...(ch.support ?? []).filter((s) => SUPPORT[s]?.minutes).map((s) => `chs:${s}`)];

// getQuest for those ids. `words` = t.challenge (titles per unit, support names and times).
export function challengeQuest(id, player, words = {}) {
  const ch = player?.challenge;
  if (!ch) return null;
  if (id.startsWith("chs:")) {
    const key = id.slice(4);
    const s = SUPPORT[key];
    if (!s) return null;
    return { id, stat: "VIT", type: "mobility", difficulty: "easy", minutes: s.minutes, skill: s.skill, challenge: ch.id, support: true,
      title: words.support?.[key] ?? key, how: (words.when?.[s.when] ?? s.when) + ".", tiny: words.supportTiny?.[key] ?? null };
  }
  const it = ch.items.find((x) => `ch:${x.id}` === id);
  if (!it) return null;
  const n = amountOf(it, ch.level ?? 1);
  return { id, stat: ["pages"].includes(it.unit) ? "INT" : ["steps", "km"].includes(it.unit) ? "AGI" : "STR", type: "challenge", difficulty: "normal",
    minutes: minutesOf(it, ch.level ?? 1), skill: it.skill ?? null, ...(EX_OF[it.id] && CHALLENGES.some((c) => c.id === ch.id) ? { load: repsWork(EX_OF[it.id], n).load } : {}), challenge: ch.id, amount: n, unit: it.unit,
    title: (words.units?.[it.unit] ?? "{n} {name}").replace("{n}", n.toLocaleString("en-US")).replace("{name}", it.name),
    how: it.note ?? words.anySets ?? "Any sets, any time of day.", tiny: (words.tiny ?? "A first set: {n}").replace("{n}", Math.max(1, Math.round(n / 5))) };
}

// ex: the exercise a built-in item is, so a wall sit lights your legs and not your abs (also for one you started before).
const EX_OF = Object.fromEntries(CHALLENGES.flatMap((c) => c.items.filter((it) => it.ex).map((it) => [it.id, it.ex])));

// The day counts when every challenge item is done (support quests are a bonus). Pure: the new challenge.
export const markDay = (ch, today) => ({ ...ch, done: { ...(ch.done ?? {}), [today]: true } });
export const daysDone = (ch) => Object.keys(ch?.done ?? {}).length;
