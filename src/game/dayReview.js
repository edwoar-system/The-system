// The day review: in the evening, the whole day in one look, a grade and a reward for the day as a whole
// (not for one quest). Only the parts that apply today count: no side quest or no goals today don't pull a quiet
// day down. Everything else you did is a bonus on top (up to 25), so a day of other good things still grades well. Claimed once a day (lib/dayReview.js); the grade stays on the day.
import { quickById, quickToday } from "./quick";
import { WATER_GOAL } from "./effects";
import { prioList, topMoved } from "./priorities";
import { activeTapers, keptOn } from "./taper";

export const REVIEW_FROM_HOUR = 19;
export const GRADES = [["S", 90], ["A", 75], ["B", 55], ["C", 35], ["D", 0]];
export const REVIEW_COINS_PER = 10; // score points per coin (max 10)
export const REVIEW_S_BONUS = 2;
export const MAINS_MAX = 30; // main quests matter, but they're not the whole day
export const EXTRA_MAX = 25; // bonus points for everything else you did
export const EXTRA_MIN_PER_POINT = 3; // 75 minutes of extra stuff fills the bonus
const DID_WEIGHT = { play: 0.5, train: 1, push: 1.5, max: 2 };

// Everything you did besides the board: logged sessions ("I did…", weighted by how hard), extra quests you finished
// and quick taps (not water: that has its own part). { minutes, n }.
export function extraDone(player, day, getQuest = () => null) {
  let minutes = 0;
  let n = 0;
  for (const d of day?.did ?? []) {
    if (d.penalty) continue;
    minutes += (d.minutes ?? 0) * (DID_WEIGHT[d.level] ?? 1);
    n += 1;
  }
  for (const g of day?.guild ?? []) {
    if (!g.done) continue;
    minutes += getQuest(g.id)?.minutes ?? 15;
    n += 1;
  }
  for (const [id, taps] of Object.entries(quickToday(player))) {
    if (id === "water" || !quickById[id] || !taps) continue;
    minutes += quickById[id].minutes * taps;
    n += taps;
  }
  return { minutes: Math.round(minutes), n };
}

export const gradeOf = (score) => GRADES.find(([, min]) => score >= min)[0];

// parts: [{ id, earned, max, vars }] with max 0 for a bonus part. Returns { parts, score, grade, coins, xp }.
export function dayReview(player, day, { getQuest = () => null, now = new Date() } = {}) {
  const parts = [];
  const add = (id, earned, max, vars = {}) => parts.push({ id, earned: Math.round(earned * 10) / 10, max, vars });
  const mains = day?.mains ?? [];
  if (mains.length) {
    const done = mains.filter((m) => m.done).length;
    add("mains", (MAINS_MAX * done) / mains.length, MAINS_MAX, { done, n: mains.length });
  }
  if (day?.side?.id) add("side", day.side.done ? 8 : 0, 8);
  // The morning routine (when you have one; boards without it have it done from the start).
  if (day?.start && !day.first) add("morning", day.start.done ? 6 : 0, 6);
  const goals = day?.goals ?? [];
  if (goals.length) {
    const reached = goals.filter((g) => g.done).length;
    add("goals", (8 * reached) / goals.length, 8, { done: reached, n: goals.length });
  }
  const glasses = quickToday(player).water ?? 0;
  const goal = player?.profile?.waterGoal ?? WATER_GOAL;
  add("water", 4 * Math.min(1, glasses / goal), 4, { n: glasses, goal });
  if (player?.health?.steps) add("steps", day?.steps?.goal ? 4 : 0, 4);
  add("journal", day?.journal ? 6 : 0, 6);
  const moved = topMoved(player, day, getQuest);
  if (moved != null) add("priority", moved ? 6 : 0, 6, { text: prioList(player)[0].text });
  if (day?.sleepPaid) add("sleep", (day.sleepPaid.bed ? 2 : 0) + (day.sleepPaid.up ? 2 : 0), 4);
  // Slowly stop: within today's limit for each thing you're cutting down (game/taper.js).
  const tapers = activeTapers(player).filter((tp) => tp.startedOn <= day?.date);
  if (tapers.length) {
    const kept = tapers.filter((tp) => keptOn(tp, player, day.date)).length;
    add("taper", (6 * kept) / tapers.length, 6, { done: kept, n: tapers.length });
  }
  // Extra: everything else you did today (sessions you logged, extra quests, quick taps), a bonus on top.
  const extra = extraDone(player, day, getQuest);
  if (extra.n) add("extra", Math.min(EXTRA_MAX, extra.minutes / EXTRA_MIN_PER_POINT), 0, extra);

  const base = parts.filter((p) => p.max > 0);
  const earned = base.reduce((a, p) => a + p.earned, 0);
  const max = base.reduce((a, p) => a + p.max, 0);
  const bonus = parts.filter((p) => p.max === 0).reduce((a, p) => a + p.earned, 0);
  const score = Math.min(100, Math.round((max ? (100 * earned) / max : 0) + bonus));
  const grade = gradeOf(score);
  const coins = Math.round(score / REVIEW_COINS_PER) + (grade === "S" ? REVIEW_S_BONUS : 0);
  const xp = Math.round(score / 2);
  return { parts, score, grade, coins, xp, open: canReview(player, day, now) };
}

// From 19:00, or earlier once the evening has started (journal written, bedtime routine done).
export function canReview(player, day, now = new Date()) {
  if (!day || day.first || day.review) return false;
  return now.getHours() >= REVIEW_FROM_HOUR || !!day.journal || !!day.end?.done;
}
