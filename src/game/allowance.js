// Allowances: ways to open a blocked rule for free (or cheaper), and limits on how long it can be open in a day.
// Pure rules; game/blocking.js `unlockQuote` uses them and lib/blocking.js `unlockFor` books them.
//
// Per rule (all optional, set in the rule editor):
//   rule.free  = { n, min }       n free opens a day, each up to `min` minutes ("3 × 5 min free, then coins")
//   rule.cycle = { min, every }   a free open of up to `min` minutes, once every `every` minutes, all day long
//   rule.cap   = { after, cool }  after `after` minutes open (free and paid together) it stays sealed for `cool`
//                                 minutes; then the count starts over
// The rule's price (`rule.price`, coins per 15 min) rises by `rule.rise` % with every PAID unlock today, so the first
// opens can be free and every paid one after that costs more.
//
// For everyone (Blocking → Prices, all on by default, each can be turned off):
//   limits.deal = { on, pct, max, free }   every main quest done today takes pct% off (at most max%), and all of
//                                          them done gives `free` minutes once a day
//   limits.earn = { on, reps, min, perDay } "Earn it": `reps` push-ups (the camera counts them where it can) for
//                                          `min` free minutes, at most perDay times a day
//   limits.read = { on, min, free, perDay } "Read first": read one lesson for `min` minutes, then `free` minutes
//                                          open for free, at most perDay times a day (like Earn it). Older settings
//                                          { on, min, pct } (a discount) read as the new defaults.
//
// What was used today: blocking.ruleUnlocks = { date, n, min, free, last, cool, tot } with one entry per rule id:
//   n = paid unlocks (for the rise) · min = minutes open since the last cooldown · free = free opens used ·
//   last = when the last "free every" open started (ms) · cool = sealed until (ms) · tot = minutes open today
// and blocking.bonus = { date, quests: minutes of the all-quests gift used, earn: times earned }.

import { friendOf } from "./friendAsk";

export const DEFAULT_DEAL = { on: true, pct: 10, max: 50, free: 15 };
export const DEFAULT_EARN = { on: true, reps: 20, min: 10, perDay: 3, ex: "pushup" };
// Earn it with other exercises (earn.ex: one of these, or "any" = you pick each time). `reps` is in push-ups;
// per = how many of this one count as one push-up. ex: the exercise it is in the library (it counts as training too). Plank counts seconds. parts: injuries that rule it out.
export const EARN_EXERCISES = [
  { id: "pushup", ex: "pushup", per: 1, cam: "pushup", parts: ["wrist", "elbow", "shoulder", "collarbone", "hand", "ribs"] },
  { id: "squat", ex: "bwSquat", per: 1.5, cam: "squat", parts: ["knee", "hip", "ankle", "foot"] },
  { id: "situp", ex: "crunch", per: 1.5, parts: ["back", "neck", "collarbone", "ribs"] },
  { id: "lunge", ex: "lunge", per: 1.5, parts: ["knee", "hip", "ankle", "foot"] },
  { id: "jack", ex: "jumpingJack", per: 2.5, parts: ["knee", "ankle", "foot", "jar"] },
  { id: "burpee", ex: "burpee", per: 0.5, parts: ["wrist", "shoulder", "knee", "ankle", "collarbone", "hand", "ribs", "foot", "jar"] },
  { id: "pullup", ex: "pullup", per: 0.25, parts: ["shoulder", "elbow", "wrist", "collarbone", "hand", "ribs"] },
  { id: "plank", ex: "plank", per: 3, unit: "s", parts: ["shoulder", "back", "elbow", "collarbone", "ribs"] },
  { id: "wallsit", ex: "wallSit", per: 3, unit: "s", parts: ["knee", "hip"] },
];
export const earnExById = Object.fromEntries(EARN_EXERCISES.map((e) => [e.id, e]));
// How many of an exercise you need (at least 3; seconds for the holds).
export const earnTarget = (earn, exId) => Math.max(3, Math.round((earn?.reps ?? DEFAULT_EARN.reps) * (earnExById[exId]?.per ?? 1)));
// The exercises you can earn it with now: the one you set, or all of them ("any"), minus what loads an injury.
// If the one you set would hurt, the others open up.
// injuredParts from game/injury.js injuryParts ("all" = no sport for now: nothing to earn it with).
export function earnChoices(earn, injuredParts = []) {
  if (injuredParts.includes("all")) return [];
  const safe = EARN_EXERCISES.filter((e) => !e.parts.some((p) => injuredParts.includes(p)));
  const set = earn?.ex ?? DEFAULT_EARN.ex;
  if (set !== "any" && safe.some((e) => e.id === set)) return [earnExById[set]];
  return safe;
}
export const DEFAULT_READ = { on: true, min: 5, free: 10, perDay: 3 };

// Choices shown in the editor.
export const FREE_N = [1, 2, 3, 5];
export const FREE_MIN = [5, 10, 15];
export const CYCLE_MIN = [5, 10, 15, 30, 60];
export const CYCLE_EVERY = [15, 35, 60, 120];
export const CAP_AFTER = [30, 60, 90, 120];
export const CAP_COOL = [30, 60, 120, 240];
export const EARN_REPS = [10, 20, 30, 50];
export const EARN_MIN = [5, 10, 15];
export const READ_MIN = [3, 5, 10];
export const READ_FREE = [5, 10, 15];

const posInt = (x) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.round(Number(x)) : 0);

// A rule's allowances, cleaned (anything missing or zero = off).
export function allowOf(rule) {
  const f = rule?.free;
  const c = rule?.cycle;
  const k = rule?.cap;
  return {
    free: posInt(f?.n) && posInt(f?.min) ? { n: posInt(f.n), min: posInt(f.min) } : null,
    cycle: posInt(c?.min) && posInt(c?.every) ? { min: posInt(c.min), every: Math.max(posInt(c.every), posInt(c.min)) } : null,
    cap: posInt(k?.after) && posInt(k?.cool) ? { after: posInt(k.after), cool: posInt(k.cool) } : null,
  };
}

export const dealOf = (limits) => ({ ...DEFAULT_DEAL, ...(limits?.deal ?? {}) });
// Twenty push-ups is a lot when your best is twelve. Until you set a number yourself it follows your own max (60% of it,
// at least 5), and it's ten when you're just starting.
export function earnStart(player) {
  const max = Number(player?.maxes?.pushups) || 0;
  if (max) return Math.max(5, Math.min(DEFAULT_EARN.reps, Math.round(max * 0.6)));
  return player?.profile?.activity?.fit === "start" ? 10 : DEFAULT_EARN.reps;
}
export const earnOf = (limits, start = DEFAULT_EARN.reps) => ({ ...DEFAULT_EARN, reps: start, ...(limits?.earn ?? {}) });
export function readOf(limits) {
  const r = limits?.read ?? {};
  // The old "read first = cheaper" settings: keep only on/off, the rest takes the new defaults.
  const old = r.pct != null && r.free == null;
  const rest = { ...r };
  delete rest.pct;
  return { ...DEFAULT_READ, ...(old ? { on: r.on ?? DEFAULT_READ.on } : rest) };
}

// Today's use (an empty one on a new day).
export function usageOf(limits, date) {
  const u = limits?.ruleUnlocks?.date === date ? limits.ruleUnlocks : {};
  return { date, n: { ...(u.n ?? {}) }, min: { ...(u.min ?? {}) }, free: { ...(u.free ?? {}) }, last: { ...(u.last ?? {}) }, cool: { ...(u.cool ?? {}) }, tot: { ...(u.tot ?? {}) } };
}
export function bonusOf(limits, date) {
  const b = limits?.bonus?.date === date ? limits.bonus : {};
  return { date, quests: b.quests ?? 0, earn: b.earn ?? 0, read: b.read ?? 0, friend: b.friend ?? 0 };
}

// One rule now: { freeLeft, freeMin, cycleMin, cycleAt, coolUntil, capLeft, freeNow, freeHow }.
//   freeNow = minutes a free open gives right now (0 = none); freeHow = "cycle" | "free" | null
//   (the cycle first, so the daily free opens are kept for later).
export function ruleAllow(rule, usage, t) {
  const a = allowOf(rule);
  const id = rule.id;
  const freeUsed = usage.free[id] ?? 0;
  const freeLeft = a.free ? Math.max(0, a.free.n - freeUsed) : 0;
  const cycleAt = a.cycle ? (usage.last[id] ? usage.last[id] + a.cycle.every * 60000 : 0) : Infinity;
  const coolUntil = (usage.cool[id] ?? 0) > t ? usage.cool[id] : 0;
  const capLeft = a.cap ? Math.max(0, a.cap.after - (usage.min[id] ?? 0)) : Infinity;
  const cycleNow = a.cycle && cycleAt <= t;
  const freeHow = cycleNow ? "cycle" : freeLeft > 0 ? "free" : null;
  const freeMin = freeHow === "cycle" ? a.cycle.min : freeHow === "free" ? a.free.min : 0;
  return { ...a, freeLeft, cycleAt, coolUntil, capLeft, freeHow, freeNow: Math.min(freeMin, capLeft) };
}

// Several rules opened together (an unlock option): free only if every rule that costs coins has a free open now
// (rules with a free unlock anyway don't need one); sealed while any of them cools down.
export function optionAllow(rules, usage, t) {
  const each = rules.map((r) => ({ rule: r, a: ruleAllow(r, usage, t) }));
  const paying = each.filter(({ rule }) => rule.strength === "coins");
  const free = paying.length > 0 && paying.every(({ a }) => a.freeNow > 0) ? Math.min(...paying.map(({ a }) => a.freeNow)) : 0;
  return {
    free,
    freeHow: free ? Object.fromEntries(paying.map(({ rule, a }) => [rule.id, a.freeHow])) : null,
    cool: Math.max(0, ...each.map(({ a }) => a.coolUntil)),
    capLeft: Math.min(Infinity, ...each.map(({ a }) => a.capLeft)),
    nextFree: paying.length ? Math.max(...paying.map(({ a }) => (a.freeNow > 0 ? t : a.cycle ? a.cycleAt : Infinity))) : Infinity,
  };
}

// The quest deal now. ctx = { mainsDone, mainsAll } from today's board.
export function questDeal(limits, ctx, bonus) {
  const d = dealOf(limits);
  if (!d.on) return { pct: 0, free: 0, done: ctx?.mainsDone ?? 0, all: ctx?.mainsAll ?? 0 };
  const done = Math.max(0, ctx?.mainsDone ?? 0);
  const all = Math.max(0, ctx?.mainsAll ?? 0);
  const allDone = all > 0 && done >= all;
  return { pct: Math.min(d.max, done * d.pct), free: allDone ? Math.max(0, d.free - (bonus?.quests ?? 0)) : 0, done, all };
}
export function earnNow(limits, bonus, start) {
  const e = earnOf(limits, start);
  const left = e.on ? Math.max(0, e.perDay - (bonus?.earn ?? 0)) : 0;
  return { ...e, left, ok: left > 0 };
}
// Read first now: { on, min, free, perDay, left, ok }.
export function readNow(limits, bonus) {
  const r = readOf(limits);
  const left = r.on ? Math.max(0, r.perDay - (bonus?.read ?? 0)) : 0;
  return { ...r, left, ok: left > 0 };
}

// The ways to open an option, in the order the unlock screen shows them.
export const HOWS = ["free", "quests", "earn", "read", "friend", "pay"];

// Book an unlock (pure): the new usage and bonus. how: free | quests | earn | read | pay. Only pay counts as a paid
// unlock (the rise, the daily limit); earn and read count their own uses.
export function bookUnlock(usage, bonus, { rules, how, minutes, freeHow, now, until }) {
  const u = { ...usage, n: { ...usage.n }, min: { ...usage.min }, free: { ...usage.free }, last: { ...usage.last }, cool: { ...usage.cool }, tot: { ...(usage.tot ?? {}) } };
  const b = { ...bonus };
  for (const r of rules) {
    const id = r.id;
    if (how === "pay") u.n[id] = (u.n[id] ?? 0) + 1;
    if (how === "free" && freeHow?.[id] === "cycle") u.last[id] = now;
    if (how === "free" && freeHow?.[id] === "free") u.free[id] = (u.free[id] ?? 0) + 1;
    // Minutes open today in all (game/taper.js reads it for "slowly stop").
    u.tot[id] = Math.round(((u.tot[id] ?? 0) + minutes) * 10) / 10;
    const a = allowOf(r);
    if (a.cap) {
      const total = (u.min[id] ?? 0) + minutes;
      if (total >= a.cap.after - 0.01) { u.cool[id] = until + a.cap.cool * 60000; u.min[id] = 0; }
      else u.min[id] = Math.round(total * 10) / 10;
    }
  }
  if (how === "quests") b.quests = (b.quests ?? 0) + minutes;
  if (how === "earn") b.earn = (b.earn ?? 0) + 1;
  if (how === "read") b.read = (b.read ?? 0) + 1;
  if (how === "friend") b.friend = (b.friend ?? 0) + 1;
  return { usage: u, bonus: b };
}

// Looser allowances (for commitments and Hard mode): more or longer free opens, a free cycle added or more often,
// the cap taken away, later or with a shorter cooldown.
export function allowLooser(oldRule, newRule) {
  const o = allowOf(oldRule);
  const n = allowOf(newRule);
  const fo = o.free ? o.free.n * o.free.min : 0;
  const fn = n.free ? n.free.n * n.free.min : 0;
  if (fn > fo || (n.free && o.free && n.free.min > o.free.min)) return true;
  if (n.cycle && (!o.cycle || n.cycle.min / n.cycle.every > o.cycle.min / o.cycle.every + 1e-9 || n.cycle.min > o.cycle.min)) return true;
  if (o.cap && (!n.cap || n.cap.after > o.cap.after || n.cap.cool < o.cap.cool)) return true;
  return false;
}
export function bonusesLooser(o = {}, n = {}) {
  const a = { deal: dealOf(o), earn: earnOf(o), read: readOf(o) };
  const b = { deal: dealOf(n), earn: earnOf(n), read: readOf(n) };
  if (b.deal.on && (!a.deal.on || b.deal.pct > a.deal.pct || b.deal.max > a.deal.max || b.deal.free > a.deal.free)) return true;
  if (b.earn.on && (!a.earn.on || b.earn.reps < a.earn.reps || b.earn.min > a.earn.min || b.earn.perDay > a.earn.perDay)) return true;
  if (b.read.on && (!a.read.on || b.read.min < a.read.min || b.read.free > a.read.free || b.read.perDay > a.read.perDay)) return true;
  const fa = friendOf(o), fb = friendOf(n);
  if (fb.on && (!fa.on || fb.max > fa.max || fb.perDay > fa.perDay)) return true;
  return false;
}

// One short line about a rule's allowances, for its card: "3 × 5 min free a day · free 5 min every 35 min ·
// sealed 2 h after 60 min". `words` = i18n strings (t.blocking.allow).
export function allowLine(rule, words, fill) {
  const a = allowOf(rule);
  const parts = [];
  if (a.free) parts.push(fill(words.freeLine, { n: a.free.n, m: a.free.min }));
  if (a.cycle) parts.push(fill(words.cycleLine, { m: a.cycle.min, every: a.cycle.every }));
  if (a.cap) parts.push(fill(words.capLine, { after: a.cap.after, cool: a.cap.cool }));
  return parts.join(" · ");
}
