// Penalty Zone rules (see the rules doc): a missed main quest at the deadline sends you in, unless a shield is used.
// Inside: apps sealed (with app blocking), no EXP loss, shop open. Out: a redemption quest, or wait 24 hours.

import { needsFirst } from "./firstQuests";
import { dayTimes } from "./profile";
import { sickOn } from "./sick";
import { lifeDay } from "./away";
import { injuryEasy } from "./injury";
import { todayKey } from "./quests";

export const PENALTY = {
  deadlineHour: 24, // midnight
  hours: 24, // how long the zone lasts if you don't redeem yourself
  morningHour: 7,
  defaultSeverity: "off", // optional: you turn it on yourself (setup or Settings)
};

// off: no Penalty Zone at all (missed quests just stay missed). For people who want the quests without the pressure.
export const SEVERITIES = ["off", "light", "normal", "harsh"];

// Redemption quests: same weight, so you can pick one that fits your day. Harsh asks more.
// Nothing is finished with one tap: each has a minimum time (the FINISHED button unlocks after it, counted from
// when you chose it), and the ones you can show need a photo (a screenshot of your run, your clean room).
// minutes: [normal, harsh]. photo: proof needed to finish.
// skill: what it trains when it's done (it counts like a session of that skill: minutes, rank sessions, muscles,
// EXP, and it fills or completes an open quest of that skill today; no coins). ex: the exercise its reps go to.
export const REDEMPTIONS = [
  { id: "pushups", normal: "150 push-ups, any sets", harsh: "225 push-ups, any sets", minutes: [12, 18], stat: "STR", cam: "pushup", reps: [150, 225], skill: "pushups", ex: "pushup" },
  { id: "squats", normal: "200 squats, any sets", harsh: "300 squats, any sets", minutes: [12, 18], stat: "STR", cam: "squat", reps: [200, 300], skill: "pistol", ex: "bwSquat" },
  { id: "run", normal: "Run 3 km", harsh: "Run 5 km", minutes: [15, 25], photo: true, stat: "AGI", skill: "running" },
  { id: "cycle", normal: "Cycle 45 min", harsh: "Cycle 70 min", minutes: [45, 70], photo: true, stat: "AGI", skill: "cycle" },
  { id: "tidy", normal: "Clean your room, 20 min", harsh: "Clean your room, 40 min", minutes: [20, 40], photo: true, stat: "VIT", skill: "tidy" },
  { id: "study", normal: "60 min deep study", harsh: "90 min deep study", minutes: [60, 90], stat: "INT", skill: "study" },
  { id: "meditate", normal: "Meditate 15 min", harsh: "Meditate 25 min", minutes: [15, 25], stat: "WIL", skill: "meditation" },
  { id: "read", normal: "Read 30 min", harsh: "Read 45 min", minutes: [30, 45], stat: "INT", skill: "reading" },
];

// The session a finished redemption counts as: { skill, minutes, ex } (reps: what the camera counted, else the
// number it asked for; logged as one set of all of them).
export function redemptionSession(penalty) {
  const r = redemptionById[penalty?.redemption];
  if (!r?.skill) return null;
  const minutes = redemptionMinutes(r, penalty.severity);
  const reps = r.ex ? Math.max(penalty.camReps ?? 0, redemptionReps(r, penalty.severity) ?? 0) : 0;
  return { skill: r.skill, minutes, title: redemptionTitle(r, penalty.severity), ...(r.ex ? { ex: { [r.ex]: { s: 1, r: reps } }, sets: { [r.ex]: 1 } } : {}) };
}
export const redemptionMinutes = (r, severity) => r.minutes[severity === "harsh" ? 1 : 0];
// Push-ups and squats can be counted by the camera (build 1.9.0): all reps counted = proof, no minimum time.
export const redemptionReps = (r, severity) => (r?.reps ? r.reps[severity === "harsh" ? 1 : 0] : null);
export const camProved = (penalty) => {
  const need = redemptionReps(redemptionById[penalty?.redemption], penalty?.severity);
  return !!need && (penalty?.camReps ?? 0) >= need;
};
// When FINISHED unlocks (ms timestamp), counted from the moment you chose it.
export const redemptionReadyAt = (penalty) => {
  const r = redemptionById[penalty?.redemption];
  return r ? (penalty.startedAt ?? 0) + redemptionMinutes(r, penalty.severity) * 60000 : null;
};
export const redemptionById = Object.fromEntries(REDEMPTIONS.map((r) => [r.id, r]));
export const redemptionTitle = (r, severity) => (severity === "harsh" ? r.harsh : r.normal);

// Your own Penalty Zone rules (Settings): the deadline and which ways out you get.
// profile.deadline: 21 | 22 | 23 | 24 (midnight, the default). A change counts from tomorrow, like the severity:
// profile.deadlineNext + profile.deadlineFrom ("YYYY-MM-DD").
export const DEADLINES = [21, 22, 23, 24];
export function deadlineFor(profile, dateKey) {
  if (profile?.deadlineNext && profile.deadlineFrom && dateKey && profile.deadlineFrom <= dateKey) return profile.deadlineNext;
  return DEADLINES.includes(profile?.deadline) ? profile.deadline : PENALTY.deadlineHour;
}
// Ways out you switched off (player.waysOff), and the ones that would load an injury, step aside. At least
// MIN_WAYS stay: the calm ones (study, meditate, read) come back first.
export const MIN_WAYS = 2;
const WAY_PARTS = { pushups: ["wrist", "elbow", "shoulder"], squats: ["knee", "hip", "ankle", "back"], run: ["knee", "ankle", "hip"], cycle: ["knee"] };
export function waysOut(player, injuredParts = []) {
  const off = new Set(player?.waysOff ?? []);
  const hurt = (r) => (WAY_PARTS[r.id] ?? []).some((p) => injuredParts.includes(p));
  const ways = REDEMPTIONS.filter((r) => !off.has(r.id) && !hurt(r));
  if (ways.length >= MIN_WAYS) return ways;
  const calm = REDEMPTIONS.filter((r) => !hurt(r) && !ways.includes(r));
  return [...ways, ...calm].slice(0, Math.max(MIN_WAYS, ways.length));
}

const at = (dateKey, hour, addDays = 0) => {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d + addDays, hour, 0, 0, 0).getTime();
};

// Your evening starts an hour before your bedtime (between 20:00 and 23:00): the bedtime quest shows up, app time costs more.
export function dayEndHour(profile) {
  return Math.min(23, Math.max(20, dayTimes(profile).bed - 1));
}
// The deadline for your main quests: midnight, or earlier if you set it (Settings). extraMin: time you gave
// yourself (30 minutes at a time, up to 2 hours past it).
export const deadlineHour = (day, profile = null) => deadlineFor(profile, day?.date) + (day?.extraMin ?? 0) / 60;
export const deadlineOf = (dateKey, profile = null, extraMin = 0) => at(dateKey, deadlineFor(profile, dateKey)) + extraMin * 60000;

// More time: 30 minutes at a time, four times at most (so until 02:00). Not recommended, so it costs a little:
// 10 coins, then 20, 30, 40; double in Hard mode.
export const EXTRA_STEP = 30;
export const EXTRA_PRICES = [10, 20, 30, 40];
export const extraBought = (day) => Math.round((day?.extraMin ?? 0) / EXTRA_STEP);
export const extraPrice = (day, hard = false) => {
  const p = EXTRA_PRICES[extraBought(day)];
  return p == null ? null : p * (hard ? 2 : 1);
};

// The board you're playing on: after midnight, yesterday's board stays open while the extra time you gave yourself runs.
export function boardKey(player, now = Date.now()) {
  const today = todayKey(new Date(now));
  const d = player?.day;
  if (d?.date && d.date < today && d.extraMin && !d.penaltyChecked && now < deadlineOf(d.date, player?.profile, d.extraMin)) return d.date;
  return today;
}

// When the penalty for a missed day ends: 24 hours after the deadline (Light: when you wake up).
// Finishing a redemption quest ends it earlier.
export function penaltyUntil(dateKey, severity = PENALTY.defaultSeverity, profile = null, extraMin = 0) {
  const start = deadlineOf(dateKey, profile, extraMin);
  if (severity === "light") return Math.max(start + 3600000, at(dateKey, 0, 1) + Math.round(dayTimes(profile).wake * 60) * 60000);
  return start + PENALTY.hours * 3600000;
}

// Does this day's board earn a penalty right now? Returns "penalty", "shield" or null.
export function penaltyDue(day, player, now = Date.now()) {
  if (!day?.date || day.penaltyChecked || day.first || needsFirst(player)) return null;
  if (!Array.isArray(day.mains) || day.mains.every((m) => m.done)) return null;
  if (now < deadlineOf(day.date, player?.profile, day.extraMin ?? 0)) return null;
  if (!penaltyOn(player, day.date)) return null;
  if (now >= penaltyUntil(day.date, severityFor(player, day.date), player?.profile, day.extraMin ?? 0)) return null; // already over (app wasn't opened)
  return (player.shields ?? 0) > 0 ? "shield" : "penalty";
}

export const isInPenalty = (player, now = Date.now()) =>
  player?.penalty?.status === "active" && now < player.penalty.until;

// Pressure is opt-in: no Penalty Zone until the player has locked in their setup, or when it's set to off.
export const setupDone = (player) => !!(player?.setupLocked || player?.penaltySeverity);
// No penalty on a sick day (game/sick.js).
export const penaltyOn = (player, dateKey) => setupDone(player) && severityFor(player, dateKey) !== "off" && !sickOn(player, dateKey) && !lifeDay(player, dateKey) && !injuryEasy(player);

// A severity change made after setup counts from the next day, so you can't soften tonight's penalty at 20:59.
export function severityFor(player, dateKey) {
  if (player?.penaltySeverityNext && player.penaltySeverityFrom && player.penaltySeverityFrom <= dateKey) return player.penaltySeverityNext;
  return player?.penaltySeverity ?? PENALTY.defaultSeverity;
}
