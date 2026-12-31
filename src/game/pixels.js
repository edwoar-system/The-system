// Your year in squares: one square per day, brighter the more you did that day. Modelled on the bullet journal
// "year in pixels" (months across, days down). Counts come from the quest log, so it also fills in the past.
//
// players.pixels = { upTo: "YYYY-MM-DD", days: { "2026": "0021…" } }
//   one character per day of that year (index 0 = 1 January), "0"–"3"; upTo = the last day written down
//   (never today: today is always read from the log). Pure rules; lib/pixels.js reads and writes.

// How many things make each shade: 1–2, 3–4, 5 or more.
export const STEPS = [1, 3, 5];
export const levelOf = (n) => STEPS.filter((s) => n >= s).length;

// A log entry that is something you did: not a purchase, not collecting a party reward.
export const isDone = (e) => e?.slot !== "shop" && !String(e?.questId ?? "").startsWith("party:claim:");
export const doneOn = (entries) => entries.filter((e) => e?.date && isDone(e));
export function countByDay(entries) {
  const out = {};
  for (const e of doneOn(entries)) out[e.date] = (out[e.date] ?? 0) + 1;
  return out;
}

const utc = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (key, n) => new Date(utc(key) + n * 86400000).toISOString().slice(0, 10);
export const dayIndex = (key) => Math.round((utc(key) - utc(`${key.slice(0, 4)}-01-01`)) / 86400000);
export const keyOf = (year, month, day) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
export const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export const levelAt = (days, key) => Number(days?.[key.slice(0, 4)]?.[dayIndex(key)] ?? 0);

function put(days, key, level) {
  const year = key.slice(0, 4);
  const s = (days[year] ?? "").padEnd(366, "0");
  const i = dayIndex(key);
  days[year] = s.slice(0, i) + level + s.slice(i + 1);
}

// The stored days with every day from `from` up to `today` counted again (so an undo or a late log shows).
// from = null: nothing stored yet, start at the first day in the log.
export function mergeDays(stored, counts, from, today) {
  const days = { ...(stored ?? {}) };
  const first = from ?? Object.keys(counts).sort()[0];
  if (!first) return days;
  for (let key = first; key <= today; key = addDays(key, 1)) {
    const level = levelOf(counts[key] ?? 0);
    if (level || levelAt(days, key)) put(days, key, level);
  }
  return days;
}

// What goes into players.pixels: everything before today. Null when nothing changed.
export function toStore(cache, days, today) {
  const upTo = addDays(today, -1);
  const past = {};
  for (const [year, s] of Object.entries(days)) {
    if (year > today.slice(0, 4)) continue;
    const cut = year === today.slice(0, 4) ? s.slice(0, dayIndex(today)).padEnd(366, "0") : s;
    past[year] = cut;
  }
  const same = cache?.upTo === upTo && Object.keys(past).every((y) => cache.days?.[y] === past[y]);
  return same ? null : { upTo, days: past };
}

// The first day with anything on it (days before it are "not started yet", not missed days).
export function firstDay(days) {
  for (const year of Object.keys(days ?? {}).sort()) {
    const i = [...days[year]].findIndex((c) => c !== "0");
    if (i >= 0) return addDays(`${year}-01-01`, i);
  }
  return null;
}
export const activeIn = (days, year) => [...(days?.[year] ?? "")].filter((c) => c !== "0").length;
export const activeEver = (days) => Object.keys(days ?? {}).reduce((n, y) => n + activeIn(days, y), 0);
// The years with anything in them, plus this one.
export const yearsOf = (days, today) => [...new Set([...Object.keys(days ?? {}).filter((y) => activeIn(days, y)), today.slice(0, 4)])].sort().map(Number);
