// Seeing yourself grow (Dec 26, Edward: "make progress more visible", every part optional and changeable):
//   1. Your collection: every skill you turned into a habit joins it. Themes, so it isn't corny unless you want
//      it to be: "shadow" (a Solo Leveling shadow army: ARISE), "stars" (each habit a star in your sky, joined
//      into constellations per attribute), "trophies" (a plain trophy hall), or off. Ranks I–VI by training days.
//   2. Past you: your attribute shape from about a month ago, dashed behind today's, with the growth per attribute.
//   3. Then and now: when you started tracking vs now (level, attributes, maxes, books, days trained a month).
//   4. Screen effects: clearing every main quest or a level up plays over the whole app (lib/fx.js, ScreenFx.js).
//   5. Your year in squares: one square per day from the quest log (game/pixels.js, YearPixels.js).
// Weekly snapshots make 2 and 3 possible (`players.snaps`); the first one can be rebuilt from the quest log.
// Pure: lib/progress.js saves, components show.
import { STATS } from "./quests";
import { dayNum } from "./skills";
import { levelFromXp, statValue } from "./economy";
import { HABIT_DAYS, HABIT_WINDOW } from "./rhythm";

export const COLLECTION_THEMES = ["shadow", "stars", "trophies"];
export const RANK_DAYS = [14, 30, 60, 100, 200, 365];
export const progressOpts = (player) => {
  const p = player?.progress ?? {};
  return {
    ghost: p.ghost !== false,
    thenNow: p.thenNow !== false,
    fx: p.fx !== false,
    pixels: p.pixels !== false,
    collection: COLLECTION_THEMES.includes(p.collection) || p.collection === "off" ? p.collection : "shadow",
  };
};

// The day a skill first became a habit: 14 training days within 21 days (null = not yet).
export function joinedOn(days) {
  const d = [...new Set(days ?? [])].sort((a, b) => a - b);
  let lo = 0;
  for (let hi = 0; hi < d.length; hi++) {
    while (d[hi] - d[lo] >= HABIT_WINDOW) lo += 1;
    if (hi - lo + 1 >= HABIT_DAYS) return d[hi];
  }
  return null;
}
export const rankOf = (total) => RANK_DAYS.filter((n) => total >= n).length;

// Everyone in your collection, strongest first. `resting` = not trained in 3 weeks (they stay, just dim).
export function members(player, today = dayNum()) {
  const out = [];
  for (const [skill, e] of Object.entries(player?.skills ?? {})) {
    const days = e?.days ?? [];
    const joined = joinedOn(days);
    if (joined == null) continue;
    const total = new Set(days).size;
    const rank = Math.max(1, rankOf(total));
    out.push({ skill, joined, total, rank, next: RANK_DAYS[rank] ?? null, resting: !days.some((x) => x > today - HABIT_WINDOW) });
  }
  return out.sort((a, b) => b.rank - a.rank || b.total - a.total || a.joined - b.joined);
}
// Skills on their way in: 8+ training days in the last 3 weeks (how many of the 14 they have).
export function forming(player, today = dayNum()) {
  const inside = new Set(members(player, today).map((m) => m.skill));
  return Object.entries(player?.skills ?? {})
    .filter(([skill]) => !inside.has(skill))
    .map(([skill, e]) => ({ skill, n: (e?.days ?? []).filter((x) => x > today - HABIT_WINDOW && x <= today).length }))
    .filter((f) => f.n >= 8)
    .sort((a, b) => b.n - a.n);
}
// What changed for one skill between two versions of its training days: it joined, or it ranked up.
export function memberNews(beforeDays, afterDays) {
  const was = joinedOn(beforeDays);
  const now = joinedOn(afterDays);
  if (now == null) return null;
  const rank = Math.max(1, rankOf(new Set(afterDays).size));
  if (was == null) return { kind: "join", rank };
  const before = Math.max(1, rankOf(new Set(beforeDays ?? []).size));
  return rank > before ? { kind: "rank", rank } : null;
}

// ---- Snapshots ----
export const SNAP_EVERY = 7;
export const SNAP_KEEP = 30;
const statsOf = (statXp) => Object.fromEntries(STATS.map((s) => [s, statValue(statXp?.[s] ?? 0)]));
export function snapOf(player, date) {
  const skills = Object.values(player?.skills ?? {});
  return {
    d: date,
    lv: levelFromXp(player?.xp ?? 0).level,
    xp: player?.xp ?? 0,
    st: statsOf(player?.statXp),
    mx: { ...(player?.maxes ?? {}) },
    min: skills.reduce((n, e) => n + (e?.minutes ?? 0), 0),
    ses: skills.reduce((n, e) => n + (e?.sessions ?? 0), 0),
    bk: (player?.booksDone ?? []).length,
  };
}
export const daysBetween = (a, b) => dayNum(b) - dayNum(a);
// A new one is due a week after the last (or when there is none).
export function snapDue(player, date) {
  const s = player?.snaps ?? [];
  return !s.length || daysBetween(s[s.length - 1].d, date) >= SNAP_EVERY;
}
// Add one: the first ever stays (it's "then"), plus the last SNAP_KEEP.
export function withSnap(snaps = [], snap) {
  const all = [...snaps.filter((s) => s.d !== snap.d), snap].sort((a, b) => (a.d < b.d ? -1 : 1));
  return all.length <= SNAP_KEEP + 1 ? all : [all[0], ...all.slice(-SNAP_KEEP)];
}
// The first snapshot rebuilt from the quest log: today's numbers minus everything earned after `date`.
// log = [{ date, stat, xp }]. Maxes, minutes and books can't be rebuilt, so they're left out.
export function snapFromLog(player, log, date) {
  const xp = { total: 0 };
  for (const e of log ?? []) {
    if (!e?.date || e.date <= date || !e.xp) continue;
    xp.total += e.xp;
    if (e.stat) xp[e.stat] = (xp[e.stat] ?? 0) + e.xp;
  }
  const statXp = Object.fromEntries(STATS.map((s) => [s, Math.max(0, (player?.statXp?.[s] ?? 0) - (xp[s] ?? 0))]));
  const total = Math.max(0, (player?.xp ?? 0) - xp.total);
  return { d: date, lv: levelFromXp(total).level, xp: total, st: statsOf(statXp), rebuilt: true };
}

// Past you: the snapshot closest to a month ago (at least 2 weeks old).
export function pastYou(player, date) {
  const s = (player?.snaps ?? []).filter((x) => daysBetween(x.d, date) >= 14 && x.st);
  if (!s.length) return null;
  const best = s.reduce((a, b) => (Math.abs(daysBetween(a.d, date) - 30) <= Math.abs(daysBetween(b.d, date) - 30) ? a : b));
  return { values: best.st, date: best.d, days: daysBetween(best.d, date) };
}

// Then and now: the first snapshot against today. Rows only where there is something to compare.
export const MAX_ROWS = ["pushups", "pullups", "squats", "dips", "core", "grip"];
export function thenNow(player, date) {
  const first = (player?.snaps ?? [])[0];
  const now = snapOf(player, date);
  if (!first || daysBetween(first.d, date) < 7) return { since: first?.d ?? null, rows: [] };
  const rows = [];
  if (now.lv > first.lv) rows.push({ id: "level", then: first.lv, now: now.lv });
  const grown = STATS.map((s) => ({ s, d: (now.st[s] ?? 0) - (first.st?.[s] ?? 0) })).filter((x) => x.d > 0).sort((a, b) => b.d - a.d);
  for (const { s } of grown.slice(0, 2)) rows.push({ id: "stat", stat: s, then: first.st?.[s] ?? 0, now: now.st[s] });
  for (const k of MAX_ROWS) if (first.mx?.[k] != null && (now.mx?.[k] ?? 0) > first.mx[k]) rows.push({ id: "max", key: k, then: first.mx[k], now: now.mx[k] });
  if (first.bk != null && now.bk > first.bk) rows.push({ id: "books", then: first.bk, now: now.bk });
  // Training days: your first 30 days with the System against the last 30.
  const days = [...new Set(Object.values(player?.skills ?? {}).flatMap((e) => e?.days ?? []))].sort((a, b) => a - b);
  const today = dayNum(date);
  if (days.length && today - days[0] >= 45) {
    const start = days[0];
    const firstMonth = days.filter((x) => x < start + 30).length;
    const lastMonth = days.filter((x) => x > today - 30).length;
    // Only growth: this card is for seeing how far you've come.
    if (lastMonth > firstMonth) rows.push({ id: "days", then: firstMonth, now: lastMonth });
  }
  return { since: first.d, rows };
}
