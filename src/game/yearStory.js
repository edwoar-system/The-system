// What your year in squares has to tell (Jan 1, from Edward's reels: one sentence, and only the squares it's about stay
// lit). Every story points at something good: a run, a full month, a day of the week you hardly ever miss, the time you
// came back. It never counts missed days or points at a dark stretch. Pure; components/YearPixels.js draws it.
import { addDays, daysInMonth, firstDay, keyOf, levelAt } from "./pixels";

const weekday = (key) => { const [y, m, d] = key.split("-").map(Number); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; }; // Monday = 0

// days = players.pixels.days with today in it. Returns [{ id, keys, ...numbers }], the whole year first; [] when
// there's nothing lit yet.
export function yearStories(days, year, today) {
  const start = firstDay(days);
  if (!start) return [];
  const from = start > `${year}-01-01` ? start : `${year}-01-01`;
  const to = today < `${year}-12-31` ? today : `${year}-12-31`;
  const lit = [];
  const runs = [];
  let total = 0;
  for (let key = from; key <= to; key = addDays(key, 1)) {
    total += 1;
    const level = levelAt(days, key);
    if (!level) continue;
    lit.push({ key, level });
    const last = runs[runs.length - 1];
    if (last && addDays(last.to, 1) === key) { last.to = key; last.n += 1; } else runs.push({ from: key, to: key, n: 1, gap: last ? 0 : null, prev: last?.to ?? null });
  }
  if (!lit.length) return [];
  const keys = lit.map((x) => x.key);
  const inRun = (r) => keys.filter((k) => k >= r.from && k <= r.to);
  const out = [{ id: "all", keys, n: keys.length, of: total, since: from, whole: start < `${year}-01-01` }];

  const run = runs.reduce((a, b) => (b.n > a.n ? b : a));
  if (run.n >= 4) out.push({ id: "run", keys: inRun(run), n: run.n, from: run.from, to: run.to, now: run.to >= addDays(today, -1) && run.to <= today });

  // The fullest month: of the months you were there for at least ten days.
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const a = keyOf(year, m, 1);
    const b = keyOf(year, m, daysInMonth(year, m));
    if (b < from || a > to) continue;
    const list = keys.filter((k) => k >= a && k <= b);
    const of = [...Array(daysInMonth(year, m))].filter((_, i) => { const k = keyOf(year, m, i + 1); return k >= from && k <= to; }).length;
    if (of >= 10 && list.length) months.push({ m, list, of, share: list.length / of });
  }
  if (months.length >= 2) {
    const best = months.reduce((a, b) => (b.share > a.share || (b.share === a.share && b.list.length > a.list.length) ? b : a));
    if (best.share >= 0.5) out.push({ id: "month", keys: best.list, n: best.list.length, of: best.of, month: best.m });
  }

  // The day of the week you hardly ever miss, when it really stands out.
  const week = [...Array(7)].map((_, d) => ({ d, of: 0, list: [] }));
  for (let key = from; key <= to; key = addDays(key, 1)) week[weekday(key)].of += 1;
  for (const k of keys) week[weekday(k)].list.push(k);
  const full = week.filter((w) => w.of >= 6);
  if (full.length === 7) {
    const best = full.reduce((a, b) => (b.list.length / b.of > a.list.length / a.of ? b : a));
    const share = best.list.length / best.of;
    if (share >= 0.65 && share - keys.length / total >= 0.08) out.push({ id: "weekday", keys: best.list, n: best.list.length, of: best.of, day: best.d });
  }

  // Coming back: three days or more away, and then at least four on.
  const back = runs.filter((r) => r.prev && r.n >= 4).map((r) => ({ ...r, off: Math.round((Date.parse(r.from) - Date.parse(r.prev)) / 86400000) - 1 })).filter((r) => r.off >= 3);
  if (back.length) {
    const best = back.reduce((a, b) => (b.n > a.n ? b : a));
    if (best.from !== run.from) out.push({ id: "back", keys: inRun(best), n: best.n, off: best.off, from: best.from });
  }

  const bright = lit.filter((x) => x.level === 3).map((x) => x.key);
  if (bright.length >= 3 && bright.length < keys.length) out.push({ id: "bright", keys: bright, n: bright.length });
  return out;
}

// January: the year has hardly begun, so the empty squares are what there is to say.
export const isFresh = (days, year, today) => today.slice(0, 4) === String(year) && today.slice(5) <= "01-10" && !!firstDay(days) && firstDay(days) < `${year}-01-01`;
export const squaresLeft = (year, today) => { let n = 0; for (let k = today; k.startsWith(String(year)); k = addDays(k, 1)) n += 1; return n; };
