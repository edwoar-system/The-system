// Dec 30: Edward's phone died, the app started without internet, didn't find his account in its empty cache and wrote a
// new player over the real one: level 1, 0 EXP, 0 coins, no name (skins, streak, skills stayed: the write was a merge).
// lib/player.js can't do that any more; this file knows how to see it and what to put back. Pure (lib/rescue.js reads
// and writes).
import { levelFromXp } from "./economy";

// The fields createPlayer writes, so the only ones that were lost.
export const LOST_FIELDS = ["name", "coins", "xp", "level", "tour", "reveal", "playDays", "createdAt"];

const num = (v) => Number(v) || 0;
export const msOf = (ts) => (typeof ts?.toMillis === "function" ? ts.toMillis() : ts instanceof Date ? ts.getTime() : typeof ts?.seconds === "number" ? ts.seconds * 1000 + Math.floor(num(ts.nanoseconds) / 1e6) : null);
const statSum = (p) => Object.values(p?.statXp ?? {}).reduce((n, v) => n + num(v), 0);
const keyOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// An account that's older than its own birthday and has far less EXP than its stats and weekly numbers add up to.
// Every quest adds to both, so a normal account always has at least as much EXP as its stats together.
export function looksWiped(p) {
  if (!p) return false;
  const born = msOf(p.createdAt);
  if (!born) return false;
  const most = Math.max(statSum(p), ...(p.snaps ?? []).map((s) => num(s?.xp)));
  if (most - num(p.xp) < Math.max(60, most * 0.1)) return false;
  const first = [...(p.snaps ?? []).map((s) => s?.d), ...Object.values(p.lastDoneBySkill ?? {}), ...Object.values(p.lastDoneByStat ?? {})].filter((d) => typeof d === "string").sort()[0];
  const loggedBefore = num(p.feats?.quests) >= 3;
  return (!!first && first <= keyOf(born)) || loggedBefore;
}

// Old numbers plus what came in since. The name you typed again wins.
export function putBack(old, now) {
  const xp = num(old?.xp) + num(now?.xp);
  return {
    name: now?.name || old?.name || null,
    coins: num(old?.coins) + num(now?.coins),
    xp,
    level: levelFromXp(xp).level,
    // Level-up rewards were paid up to the old level already (lib/level.js): coming back isn't levelling up.
    levelPaid: Math.max(num(now?.levelPaid), num(old?.levelPaid), levelFromXp(num(old?.xp)).level),
    tour: old?.tour ?? "seen",
    reveal: old?.reveal ?? "all",
    playDays: old?.playDays ?? null,
    createdAt: old?.createdAt ?? null,
  };
}

// Without the old version: the last weekly snapshot from before it happened (game/progress.js), plus the quest log
// since that day. Coins aren't in there.
export function lastSnap(p) {
  const born = msOf(p?.createdAt);
  const day = born ? keyOf(born) : "9999-12-31";
  return [...(p?.snaps ?? [])].filter((s) => s?.d && s.d <= day && num(s.xp) > 0).sort((a, b) => num(a.xp) - num(b.xp)).pop() ?? null;
}
export function xpFromLog(p, log) {
  const s = lastSnap(p);
  const since = (log ?? []).filter((e) => e?.date && (!s || e.date > s.d)).reduce((n, e) => n + num(e.xp), 0);
  return Math.max(num(s?.xp) + since, statSum(p));
}
