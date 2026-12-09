// Spread it out: "50 fingertip push-ups, 50 pull-ups and a 2-minute dead hang over the next 6 hours, an hour of
// physics in between, and chill the rest." The System turns totals and a time window into a loose, optional plan:
// rounds every ~45 minutes (a few reps of everything) and study blocks in the gaps. Miss a round and the rest gets
// a bit more each; nothing is a main quest, nothing can fail. Rounds and blocks you finish are logged like
// "I did something" (coins, EXP, the day review).
// players.spread = { date, start, until, items: [{ id, kind: "ex" | "block", name, ex?, skill, unit, total, done }],
//   rounds: [{ at, done }], blocks: [{ at, minutes, item, done }] }.
// Pure; lib/spread.js saves and logs, components/Spread.js shows it.
import { exerciseById } from "./gym";

export const ROUND_GAP = 45; // minutes between rounds
export const MIN_ROUNDS = 2;
export const MAX_ROUNDS = 10;
export const BLOCK_MAX = 45; // a study/read block is at most this long
export const LATE = 20 * 60000; // a round counts as "now" until this long after its time

// What you can spread: exercises (reps or seconds, from the exercise list) and blocks of time.
export const QUICK_EX = ["pushup", "fingertipPushup", "pullup", "deadHang", "bwSquat", "plank", "dips"];
export const BLOCKS = [
  { id: "study", name: "Study", skill: "study" },
  { id: "reading", name: "Read", skill: "reading" },
  { id: "japanese", name: "Language", skill: "japanese" },
  { id: "meditation", name: "Meditate", skill: "meditation" },
  { id: "walk", name: "Walk", skill: "walk" },
];
const blockById = Object.fromEntries(BLOCKS.map((b) => [b.id, b]));

// Which skill an exercise counts for: one you're into first, else the skill it belongs to most.
const EX_SKILL = {
  pushups: ["pushup", "knucklePushup", "diamondPushup", "pikePushup"], fingers: ["fingertipPushup", "pushupMix", "fourFingerPushup", "threeFingerPushup", "towelHang", "fingerExt"],
  pullups: ["pullup", "chinup", "negativePullup", "scapPull", "invertedRow"], grip: ["deadHang"], core: ["plank", "crunch", "hollowHold", "legRaise", "sidePlank"],
  pistol: ["bwSquat"], dips: ["dips", "chairDips"],
};
export function skillOfExercise(id, liked = []) {
  const own = Object.entries(EX_SKILL).filter(([, ids]) => ids.includes(id)).map(([s]) => s);
  if (id === "deadHang") own.push("pullups", "fingers", "frontlever");
  if (id === "fingertipPushup") own.push("pushups");
  return own.find((s) => liked.includes(s)) ?? own[0] ?? "gym";
}

// An exercise as a spread item. unit: reps or secs (the exercise's own).
export function exItem(id, total, liked = []) {
  const e = exerciseById[id];
  if (!e || !(total > 0)) return null;
  return { id: `ex:${id}`, kind: "ex", ex: id, name: e.name, skill: skillOfExercise(id, liked), unit: e.unit === "secs" ? "secs" : "reps", total: Math.round(total), done: 0 };
}
export function blockItem(id, minutes, name = null) {
  const b = blockById[id];
  if (!b || !(minutes > 0)) return null;
  return { id: `bl:${id}`, kind: "block", name: name || b.name, skill: b.skill, unit: "min", total: Math.round(minutes), done: 0 };
}

// total split over n parts in steps (1 rep, 5 seconds): the first parts get the extra.
export function split(total, n, step = 1) {
  if (n <= 0) return [];
  const units = Math.max(0, Math.round(total / step));
  const base = Math.floor(units / n);
  const extra = units - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < extra ? 1 : 0)) * step);
}
const stepOf = (item) => (item.unit === "secs" ? 5 : 1);

// The plan. start/until in ms.
export function makeSpread({ start, until, items, date }) {
  const span = Math.max(30, (until - start) / 60000);
  const exItems = items.filter((x) => x.kind === "ex");
  const blockItems = items.filter((x) => x.kind === "block");
  const n = exItems.length ? Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, Math.round(span / ROUND_GAP))) : 0;
  const gap = n ? span / n : span;
  const first = Math.min(10, gap / 3);
  const rounds = Array.from({ length: n }, (_, i) => ({ at: Math.round(start + (first + gap * i) * 60000), done: false }));
  // Blocks: each item cut into blocks of at most BLOCK_MAX, placed evenly, right after a round (or spread over the window).
  const pieces = blockItems.flatMap((x) => {
    const k = Math.ceil(x.total / BLOCK_MAX);
    return split(x.total, k, 5).filter(Boolean).map((minutes) => ({ item: x.id, minutes }));
  });
  const blocks = pieces.map((p, j) => {
    const f = (j + 1) / (pieces.length + 1);
    let at = start + f * span * 60000;
    if (n) {
      const r = Math.min(n - 1, Math.floor(f * n));
      at = rounds[r].at + 5 * 60000;
    }
    return { at: Math.round(at), minutes: p.minutes, item: p.item, done: false };
  });
  // Two blocks after the same round: the second waits for the first.
  blocks.sort((a, b) => a.at - b.at).forEach((b, i, all) => {
    if (i > 0 && b.at < all[i - 1].at + all[i - 1].minutes * 60000) b.at = all[i - 1].at + all[i - 1].minutes * 60000 + 5 * 60000;
  });
  return { date, start, until, items: items.map((x) => ({ ...x, done: 0 })), rounds, blocks };
}

const live = (s, now) => s?.rounds?.some((r) => !r.done) || s?.blocks?.some((b) => !b.done);
export const spreadOn = (s, date, now = Date.now()) => !!s && s.date === date && live(s, now) && now < s.until + 2 * 3600000;

// The rounds still to do (not done), and which one is now: the first undone round whose time came (or the next).
export function roundsLeft(s) {
  return (s?.rounds ?? []).map((r, i) => ({ ...r, i })).filter((r) => !r.done);
}
export function currentRound(s, now = Date.now()) {
  const left = roundsLeft(s);
  return left.find((r) => now < r.at + LATE) ?? left[left.length - 1] ?? null;
}
// What a round asks now: what's left of each exercise, split over the rounds still to do (missed ones included, so
// nothing is lost: the rest just gets a little more each).
export function roundAmounts(s, roundIndex) {
  const left = roundsLeft(s);
  const k = left.findIndex((r) => r.i === roundIndex);
  if (k < 0) return {};
  return Object.fromEntries((s.items ?? []).filter((x) => x.kind === "ex").map((x) => {
    const rest = Math.max(0, x.total - (x.done ?? 0));
    return [x.id, split(rest, left.length, stepOf(x))[k] ?? 0];
  }));
}

// After a round: done counts move up, the round is done. → { items, rounds }.
export function finishRound(s, roundIndex, amounts = roundAmounts(s, roundIndex)) {
  return {
    items: s.items.map((x) => (amounts[x.id] ? { ...x, done: Math.min(x.total, (x.done ?? 0) + amounts[x.id]) } : x)),
    rounds: s.rounds.map((r, i) => (i === roundIndex ? { ...r, done: true } : r)),
  };
}
export function finishBlock(s, blockIndex) {
  const b = s.blocks[blockIndex];
  return {
    items: s.items.map((x) => (x.id === b.item ? { ...x, done: Math.min(x.total, (x.done ?? 0) + b.minutes) } : x)),
    blocks: s.blocks.map((y, i) => (i === blockIndex ? { ...y, done: true } : y)),
  };
}

// The minutes a round takes, roughly (3 s a rep, the hold itself, a minute between exercises).
export function roundMinutes(s, amounts) {
  const secs = (s.items ?? []).filter((x) => amounts[x.id]).reduce((a, x) => a + (x.unit === "secs" ? amounts[x.id] : amounts[x.id] * 3) + 60, 0);
  return Math.max(1, Math.round(secs / 60));
}

// The timeline, in order: rounds and blocks with their times.
export function timeline(s) {
  return [
    ...(s?.rounds ?? []).map((r, i) => ({ kind: "round", i, at: r.at, done: r.done })),
    ...(s?.blocks ?? []).map((b, i) => ({ kind: "block", i, at: b.at, done: b.done, minutes: b.minutes, item: b.item })),
  ].sort((a, b) => a.at - b.at);
}
