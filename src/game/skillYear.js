// A year of one skill, day by day (Jan 1, from Edward's reels: one strip of lit squares per skill, with the hours next
// to it). Brighter = longer than your usual session of that skill, so ten minutes of push-ups can shine as much as an
// hour and a half of climbing. Pure rules; lib/skillYear.js reads and writes, components/Lights.js draws.
//
// players/{uid}/years/{YYYY} = { upTo: "YYYY-MM-DD", skills: { japanese: "0090…" }, start: { japanese: 4210 } }
//   skills: one character per day of that year (index 0 = 1 January): "0" = not trained, "1"–"y" (base 36) = about
//           that many × 5 minutes, "z" = trained, but how long isn't known anymore
//   start:  the minutes each skill already had when that year began, so a year's own hours can be counted
import { addDays, dayIndex } from "./pixels";

export const STEP_MIN = 5;
const UNKNOWN = "z";
const TOP = 34; // "y"
export const codeOf = (min) => (min > 0 ? Math.min(TOP, Math.max(1, Math.ceil(min / STEP_MIN))).toString(36) : "0");
// Minutes behind a character: 0 = nothing, null = trained but not known how long.
export const minutesOf = (c) => (!c || c === "0" ? 0 : c === UNKNOWN ? null : parseInt(c, 36) * STEP_MIN);

const keyOfNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const numOf = (key) => { const [y, m, d] = key.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
// players.skills[s].recent holds exact minutes for the last two weeks of training; older days come from the year's own
// document, or (the first time, or after a long break) from the quest log.
export const RECENT_DAYS = 13;

// The day from which the quest log has to be read, or null when the last two weeks are enough.
export function logFrom(stored, today) {
  if (!stored?.upTo) return `${today.slice(0, 4)}-01-01`;
  return stored.upTo >= addDays(today, -RECENT_DAYS) ? null : addDays(stored.upTo, -1);
}

// Minutes per skill per day out of the quest log. questOf(id) gives the quest with its skill and minutes.
export function minutesFromLog(entries, questOf) {
  const out = {};
  for (const e of entries) {
    if (!e?.date || !e.questId || e.slot === "shop") continue;
    // Small things and quests with friends say it themselves (lib/train.js); the rest is worked out from the quest.
    let q = e.skill && e.minutes > 0 ? e : null;
    if (!q) try { q = questOf(e.questId); } catch { q = null; }
    if (!q?.skill || !(q.minutes > 0)) continue;
    const s = (out[q.skill] ??= {});
    s[e.date] = (s[e.date] ?? 0) + q.minutes;
  }
  return out;
}

// One year of every skill. skills = players.skills, whose `days` say on which days you trained; stored = what the
// year's document had; log = minutesFromLog of the part that was read again.
export function foldYear(year, stored, skills, log, today) {
  const y = String(year);
  const out = {};
  const now = numOf(today);
  for (const [id, e] of Object.entries(skills ?? {})) {
    const chars = (stored?.skills?.[id] ?? "").padEnd(366, "0").split("");
    const trained = new Set(e?.days ?? []);
    // The last two weeks are always counted again, so an undo shows.
    for (let n = now - RECENT_DAYS; n <= now; n++) {
      const key = keyOfNum(n);
      if (key.startsWith(y) && !trained.has(n)) chars[dayIndex(key)] = "0";
    }
    for (const n of trained) {
      if (n > now) continue;
      const key = keyOfNum(n);
      if (!key.startsWith(y)) continue;
      const i = dayIndex(key);
      const exact = e.recent?.[n];
      if (exact != null) chars[i] = codeOf(exact);
      else if (log?.[id]?.[key]) chars[i] = codeOf(log[id][key]);
      else if (chars[i] === "0") chars[i] = UNKNOWN;
    }
    const s = chars.join("");
    if (/[^0]/.test(s)) out[id] = s;
  }
  return out;
}

// The minutes each skill had when this year began: what it has now, less what was added since 1 January. A skill you
// started this year had none (nothing is stored for it).
export function startOf(year, skills, log, today) {
  const first = numOf(`${year}-01-01`);
  const start = {};
  for (const [id, e] of Object.entries(skills ?? {})) {
    if (!(e?.days ?? []).some((n) => n < first)) continue;
    let since = 0;
    for (const n of e?.days ?? []) {
      if (n < first || n > numOf(today)) continue;
      since += e.recent?.[n] ?? log?.[id]?.[keyOfNum(n)] ?? 0;
    }
    const before = Math.round((e?.minutes ?? 0) - since);
    if (before > 0) start[id] = before;
  }
  return start;
}

// The exact minutes of one skill in one year. now/next = that year's document and the one after it.
export function minutesIn(id, skills, yearDoc, nextDoc) {
  const end = nextDoc ? nextDoc.start?.[id] ?? 0 : skills?.[id]?.minutes ?? 0;
  return Math.max(0, Math.round(end - (yearDoc?.start?.[id] ?? 0)));
}

// How bright a day is, 0–3, next to what's usual for that skill (the middle one of all its known sessions).
export function usualOf(strings) {
  const all = strings.flatMap((s) => [...(s ?? "")]).map(minutesOf).filter((m) => m > 0).sort((a, b) => a - b);
  return all.length ? all[Math.floor((all.length - 1) / 2)] : 0;
}
export function lightOf(c, usual) {
  const m = minutesOf(c);
  if (m === 0) return 0;
  if (m == null || !usual) return 2;
  return m < usual * 0.75 ? 1 : m <= usual * 1.2 ? 2 : 3;
}

// What to say about a year (or any stretch) of days: how many, since when, and the longest run.
export function storyOf(litKeys) {
  const keys = [...litKeys].sort();
  if (!keys.length) return null;
  let best = { from: keys[0], to: keys[0], n: 1 };
  let run = best;
  for (let i = 1; i < keys.length; i++) {
    run = keys[i] === addDays(run.to, 1) ? { from: run.from, to: keys[i], n: run.n + 1 } : { from: keys[i], to: keys[i], n: 1 };
    if (run.n > best.n) best = run;
  }
  return { n: keys.length, first: keys[0], last: keys[keys.length - 1], run: best };
}
