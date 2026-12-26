// Days in a row (Dec 26, Edward: "a Japanese discipline… something 100 days in a row becomes a habit… I want to try
// it shorter, like 21 days in a row… clear that I'm trying it, and reminded every day"). One thing, every day, for
// 21 / 30 / 66 / 100 days. In Japan a hundred days of visiting a shrine was a vow (hyakunichi-mōde), and someone who
// quits after three days is a "three-day monk" (mikka bōzu). Honest about the science: habits take 18 to 254 days,
// about 66 on average (Lally et al. 2010), so 21 days is a strong start, not a finish line.
//
// players.rows = [{ id, what: { skill } | { text }, days, start: "YYYY-MM-DD", done: [dates ticked by hand],
//   mode: "strict" | "twice", remind: "HH:MM" | null, best, restarts, status: "on" | "won" | "stopped", claimed? }]
// strict: miss a day and the row breaks. twice ("never miss twice"): one missed day is bridged if you're back the
// next day; two in a row break it. A skill counts by itself on days you trained it (skills[skill].days).
import { dayNum } from "./skills";

export const ROW_LENGTHS = [21, 30, 66, 100];
export const ROW_MODES = ["strict", "twice"];
export const MAX_ROWS = 3;
export const DEFAULT_REMIND = "19:00";
// What finishing pays: 2 coins and 5 EXP per day of the row.
export const rowReward = (days) => ({ coins: days * 2, xp: days * 5 });
export const MILESTONES = [3, 7, 14, 21, 30, 50, 66, 100];

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (n) => { const d = new Date(n * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const activeRows = (player) => (player?.rows ?? []).filter((r) => r && r.status === "on");

// Was the row's thing done on this date? (ticked by hand, or the skill trained that day)
export function doneOn(row, dateKey, player) {
  if ((row?.done ?? []).includes(dateKey)) return true;
  const skill = row?.what?.skill;
  return !!skill && (player?.skills?.[skill]?.days ?? []).includes(dayNum(dateKey));
}

// Where a row stands today: n days counted, today done or not, broken (and after how many), won, and the chain of
// days for the card ({ date, s: done | bridged | missed | today | future }).
export function rowState(row, today, player) {
  const start = dayNum(row.start);
  const end = dayNum(today);
  const days = Math.max(1, row.days ?? 21);
  let n = 0;
  let misses = 0;
  let bridged = 0;
  let broken = false;
  let brokeAfter = 0;
  const chain = [];
  for (let d = start; d <= end; d++) {
    const key = keyOf(d);
    const done = doneOn(row, key, player);
    if (d === end) { if (done) n += 1; chain.push({ date: key, s: done ? "done" : "today" }); break; }
    if (done) { n += 1; misses = 0; chain.push({ date: key, s: "done" }); continue; }
    misses += 1;
    if (row.mode === "twice" && misses === 1) { bridged += 1; chain.push({ date: key, s: "bridged" }); continue; }
    broken = true;
    brokeAfter = n;
    chain.push({ date: key, s: "missed" });
    break;
  }
  // A bridged day only stays bridged if you were back the next day: two misses in a row break it (checked above),
  // and a miss yesterday with nothing today yet is still open (it breaks tomorrow).
  const won = !broken && n >= days;
  const todayDone = !broken && chain[chain.length - 1]?.date === today && chain[chain.length - 1].s === "done";
  // The rest of the chain, still to come.
  const have = chain.length;
  if (!broken) for (let k = 0; have + k < days + bridged; k++) chain.push({ date: keyOf(end + k + 1), s: "future" });
  return { n, days, todayDone, broken, brokeAfter, bridged, won, left: Math.max(0, days - n), chain: chain.slice(0, days + bridged) };
}

// The words for a row's thing: the skill's name or your own text.
export const rowWhat = (row, skillName = (s) => s) => (row?.what?.skill ? skillName(row.what.skill) : String(row?.what?.text ?? ""));

// Pure changes (lib/inarow.js saves them).
export function addRow(list, { skill = null, text = "", days = 21, mode = "strict", remind = DEFAULT_REMIND, together = null }, today, id = `r${Date.now().toString(36)}`) {
  const on = (list ?? []).filter((r) => r.status === "on");
  if (on.length >= MAX_ROWS) return list ?? [];
  const what = skill ? { skill } : { text: String(text).trim().slice(0, 60) };
  if (!what.skill && !what.text) return list ?? [];
  const row = { id, what, days: ROW_LENGTHS.includes(days) ? days : 21, start: today, done: [], mode: ROW_MODES.includes(mode) ? mode : "strict", remind: /^\d{2}:\d{2}$/.test(remind ?? "") ? remind : null, best: 0, restarts: 0, status: "on", ...(together ? { together: String(together) } : {}) };
  return [...(list ?? []).filter((r) => r.status === "on" || (r.status === "won" && !r.claimed)), row];
}
export const tickRow = (list, id, today) => (list ?? []).map((r) => (r.id === id && r.status === "on" && !(r.done ?? []).includes(today) ? { ...r, done: [...(r.done ?? []).filter((d) => d >= r.start).slice(-120), today] } : r));
export const untickRow = (list, id, today) => (list ?? []).map((r) => (r.id === id ? { ...r, done: (r.done ?? []).filter((d) => d !== today) } : r));
// Start again from today after a break (your best is kept).
export function restartRow(list, id, today, player) {
  return (list ?? []).map((r) => {
    if (r.id !== id) return r;
    const st = rowState(r, today, player);
    return { ...r, start: today, done: (r.done ?? []).includes(today) ? [today] : [], best: Math.max(r.best ?? 0, st.brokeAfter, st.n), restarts: (r.restarts ?? 0) + 1, status: "on" };
  });
}
export const stopRow = (list, id) => (list ?? []).filter((r) => r.id !== id);
// Finished: the row is won (the reward is paid once, in lib/inarow.js).
export const winRow = (list, id, today) => (list ?? []).map((r) => (r.id === id ? { ...r, status: "won", wonAt: today, claimed: true } : r));
// Keep going: a won row goes on to the next length (21 → 30 → 66 → 100), same start.
export function extendRow(list, id) {
  return (list ?? []).map((r) => {
    const next = ROW_LENGTHS.find((x) => x > (r.days ?? 21));
    return r.id === id && next ? { ...r, days: next, status: "on", claimed: false } : r;
  });
}
// The line for today (card and reminder): which milestone, or how many are left.
export function rowLineKey(st) {
  if (st.won) return "won";
  if (st.broken) return "broken";
  const n = st.todayDone ? st.n : st.n + 1; // the day you're on
  if (n === 3) return "day3";
  if (st.left === 1 && !st.todayDone) return "last";
  return st.todayDone ? "doneToday" : "todo";
}
export { keyOf as rowKeyOf };

// Together (lib/together.js): what you share with the friends in a row together (rowsTogether/{id}.p.<uid>):
// the days you did it, so their screen can draw your chain the same way. Your row stays yours.
export function shareOf(row, today, player) {
  const st = rowState(row, today, player);
  const done = st.chain.filter((c) => c.s === "done").map((c) => c.date).slice(-110);
  return { start: row.start, days: row.days ?? 21, mode: row.mode ?? "strict", done, n: st.n, best: Math.max(row.best ?? 0, st.brokeAfter), broken: st.broken, won: st.won || row.status === "won" };
}
// A friend's row from what they shared (no skill: their done days are already counted in).
export const sharedRow = (p) => ({ start: p?.start, days: p?.days ?? 21, mode: p?.mode ?? "strict", done: p?.done ?? [] });
// Key order doesn't matter (Firestore hands maps back sorted), so compare field by field.
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).filter((k) => k !== "at").sort().map((k) => `${k}:${stable(v[k])}`).join(",")}}` : JSON.stringify(v ?? null));
export const sameShare = (a, b) => !!a && !!b && stable(a) === stable(b);
export const TOGETHER_MAX = 4; // you + 3 friends

