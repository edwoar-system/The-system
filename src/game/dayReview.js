// The day review: in the evening, the whole day in one look, a grade and a reward for the day as a whole
// (not for one quest). Only the parts that apply today count: no side quest or no goals today don't pull a quiet
// day down. Extra sessions are a bonus on top. Claimed once a day (lib/dayReview.js); the grade stays on the day.
import { quickToday } from "./quick";
import { WATER_GOAL } from "./effects";
import { prioList, topMoved } from "./priorities";
import { activeTapers, keptOn } from "./taper";

export const REVIEW_FROM_HOUR = 19;
export const GRADES = [["S", 90], ["A", 75], ["B", 55], ["C", 35], ["D", 0]];
export const REVIEW_COINS_PER = 10; // score points per coin (max 10)
export const REVIEW_S_BONUS = 2;
export const EXTRA_MAX = 10; // bonus points for extra sessions

export const gradeOf = (score) => GRADES.find(([, min]) => score >= min)[0];

// parts: [{ id, earned, max, vars }] with max 0 for a bonus part. Returns { parts, score, grade, coins, xp }.
export function dayReview(player, day, { getQuest = () => null, now = new Date() } = {}) {
  const parts = [];
  const add = (id, earned, max, vars = {}) => parts.push({ id, earned: Math.round(earned * 10) / 10, max, vars });
  const mains = day?.mains ?? [];
  if (mains.length) {
    const done = mains.filter((m) => m.done).length;
    add("mains", (40 * done) / mains.length, 40, { done, n: mains.length });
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
  // Extra: done extra quests and real sessions you logged, a bonus on top.
  const extraN = (day?.guild ?? []).filter((g) => g.done).length + (day?.did ?? []).filter((d) => d.level !== "play").length;
  if (extraN) add("extra", Math.min(EXTRA_MAX, extraN * 5), 0, { n: extraN });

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
