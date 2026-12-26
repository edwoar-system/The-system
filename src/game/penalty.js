// Penalty Zone rules (see the rules doc): a missed main quest at the deadline sends you in, unless a shield is used.
// Inside: apps sealed (with app blocking), no EXP loss, shop open. Out: a redemption quest, or wait 24 hours.

import { needsFirst } from "./firstQuests";
import { dayTimes } from "./profile";
import { sickOn } from "./sick";
import { lifeDay } from "./away";
import { injuryEasy, injuryParts } from "./injury";
import { batteryOn } from "./battery";
import { todayKey } from "./quests";

export const PENALTY = {
  deadlineHour: 24, // midnight
  hours: 24, // how long the zone lasts if you don't redeem yourself
  morningHour: 7,
  defaultSeverity: "off", // optional: you turn it on yourself (setup or Settings)
};

// off: no Penalty Zone at all (missed quests just stay missed). For people who want the quests without the pressure.
export const SEVERITIES = ["off", "light", "normal", "harsh"];

// Redemption quests (ways out): same weight, so you can pick one that fits your day.
// Nothing is finished with one tap: each has a minimum time (the FINISHED button unlocks after it, counted from
// when you chose it), and the ones you can show need a photo (a screenshot of your run, your clean room).
// Three sizes (Dec 26, Edward: "if I want it easier, then just less time consuming"): short / normal / long, set in
// Settings (`player.waySize`) or by the zone's severity (light → short, harsh → long). A zone keeps the size it
// started with (`penalty.size`), so making it easier only counts from the next one.
// minutes/reps/km: [short, normal, long]. photo: proof needed to finish.
// skill: what it trains when it's done (it counts like a session of that skill: minutes, rank sessions, muscles,
// EXP, and it fills or completes an open quest of that skill today; no coins). ex: the exercise its reps go to.
// learn: a course or language of your own (penalty.learn = its skill). mix: a bit of two or three calm things
// (penalty.parts, default read + learn), the time shared between them.
export const WAY_SIZES = ["short", "normal", "long"];
export const REDEMPTIONS = [
  { id: "pushups", minutes: [6, 12, 18], reps: [75, 150, 225], stat: "STR", cam: "pushup", skill: "pushups", ex: "pushup" },
  { id: "squats", minutes: [6, 12, 18], reps: [100, 200, 300], stat: "STR", cam: "squat", skill: "pistol", ex: "bwSquat" },
  { id: "run", minutes: [10, 15, 25], km: [2, 3, 5], photo: true, stat: "AGI", skill: "running" },
  { id: "cycle", minutes: [25, 45, 70], photo: true, stat: "AGI", skill: "cycle" },
  { id: "tidy", minutes: [10, 20, 40], photo: true, stat: "VIT", skill: "tidy" },
  { id: "study", minutes: [30, 60, 90], stat: "INT", skill: "study" },
  { id: "meditate", minutes: [8, 15, 25], stat: "WIL", skill: "meditation" },
  { id: "read", minutes: [15, 30, 45], stat: "INT", skill: "reading" },
  { id: "learn", minutes: [15, 30, 45], stat: "INT", learn: true },
  { id: "mix", minutes: [15, 30, 45], stat: "INT", mix: true },
];
export const MIX_PARTS = ["read", "learn", "study", "meditate"];
export const MIX_DEFAULT = ["read", "learn"];
const PART_SKILL = { read: "reading", study: "study", meditate: "meditation" };
// Which size a zone uses: its own (set when it started), else your setting, else from the severity.
export function waySize(player, penalty = null) {
  if (WAY_SIZES.includes(penalty?.size)) return penalty.size;
  if (WAY_SIZES.includes(player?.waySize)) return player.waySize;
  const sev = penalty?.severity ?? player?.penaltySeverity;
  return sev === "harsh" ? "long" : sev === "light" ? "short" : "normal";
}
const bySize = (arr, size) => arr?.[Math.max(0, WAY_SIZES.indexOf(size))] ?? arr?.[1];
export const redemptionMinutes = (r, size) => bySize(r.minutes, WAY_SIZES.includes(size) ? size : size === "harsh" ? "long" : "normal");
export const redemptionReps = (r, size) => (r?.reps ? bySize(r.reps, WAY_SIZES.includes(size) ? size : size === "harsh" ? "long" : "normal") : null);
export const redemptionKm = (r, size) => (r?.km ? bySize(r.km, WAY_SIZES.includes(size) ? size : "normal") : null);
// The parts of a mix (2 or 3) and the minutes of each: the total shared, rounded up.
export function mixParts(penalty, size) {
  const parts = (penalty?.parts ?? MIX_DEFAULT).filter((x) => MIX_PARTS.includes(x)).slice(0, 3);
  const use = parts.length >= 2 ? parts : MIX_DEFAULT;
  const each = Math.ceil(redemptionMinutes(redemptionById.mix, size) / use.length);
  return use.map((id) => ({ id, minutes: each }));
}
// How long before FINISHED unlocks (a mix: all its parts).
export const wayMinutes = (r, penalty, size) => (r?.mix ? mixParts(penalty, size).reduce((n, p) => n + p.minutes, 0) : redemptionMinutes(r, size));

// What you can learn for "learn" (and the learn part of a mix): languages and courses you picked or trained,
// philosophy, else school study. COURSE_SKILLS comes in from game/courses.js (kept out of here to stay light).
export function learnOptions(player, courseSkills = []) {
  const picked = new Set(player?.profile?.picked ?? []);
  const trained = player?.skills ?? {};
  const mine = courseSkills.filter((s) => picked.has(s) || trained[s]);
  const sorted = mine.sort((a, b) => (trained[b]?.minutes ?? 0) - (trained[a]?.minutes ?? 0));
  const withPhilo = (picked.has("philosophy") || trained.philosophy) && !sorted.includes("philosophy") ? [...sorted, "philosophy"] : sorted;
  return [...withPhilo.slice(0, 5), "study"];
}
const learnSkillOf = (penalty, player, courseSkills) => penalty?.learn ?? learnOptions(player, courseSkills)[0];

// The sessions a finished way out counts as: [{ skill, minutes, title?, ex?, sets? }] (reps: what the camera
// counted, else the number it asked for, logged as one set of all of them). Minutes you already logged in the app
// for the same skill since you chose it (a course you practised) aren't counted twice: penalty.base = minutes then.
export function redemptionSessions(penalty, player = null, courseSkills = []) {
  const r = redemptionById[penalty?.redemption];
  if (!r) return [];
  const size = waySize(player, penalty);
  const since = (skill) => Math.max(0, (player?.skills?.[skill]?.minutes ?? 0) - (penalty?.base?.[skill] ?? player?.skills?.[skill]?.minutes ?? 0));
  const left = (skill, minutes) => Math.max(0, minutes - since(skill));
  if (r.mix) {
    return mixParts(penalty, size).map((p) => {
      const skill = p.id === "learn" ? learnSkillOf(penalty, player, courseSkills) : PART_SKILL[p.id];
      return { skill, minutes: left(skill, p.minutes), part: p.id };
    }).filter((x) => x.skill && x.minutes > 0);
  }
  if (r.learn) {
    const skill = learnSkillOf(penalty, player, courseSkills);
    const minutes = left(skill, redemptionMinutes(r, size));
    return skill && minutes > 0 ? [{ skill, minutes }] : [];
  }
  if (!r.skill) return [];
  const minutes = redemptionMinutes(r, size);
  const reps = r.ex ? Math.max(penalty.camReps ?? 0, redemptionReps(r, size) ?? 0) : 0;
  return [{ skill: r.skill, minutes, ...(r.ex ? { ex: { [r.ex]: { s: 1, r: reps } }, sets: { [r.ex]: 1 } } : {}) }];
}
// Kept for old callers: the first session.
export const redemptionSession = (penalty, player = null, courseSkills = []) => redemptionSessions(penalty, player, courseSkills)[0] ?? null;
// Push-ups and squats can be counted by the camera (build 1.9.0): all reps counted = proof, no minimum time.
export const camProved = (penalty, player = null) => {
  const need = redemptionReps(redemptionById[penalty?.redemption], waySize(player, penalty));
  return !!need && (penalty?.camReps ?? 0) >= need;
};
// When FINISHED unlocks (ms timestamp), counted from the moment you chose it.
export const redemptionReadyAt = (penalty, player = null) => {
  const r = redemptionById[penalty?.redemption];
  return r ? (penalty.startedAt ?? 0) + wayMinutes(r, penalty, waySize(player, penalty)) * 60000 : null;
};
export const redemptionById = Object.fromEntries(REDEMPTIONS.map((r) => [r.id, r]));
// The words for a way out at a size: names = t.penalty (ways, parts), skillName(skill) for learn.
export function redemptionTitle(r, size, names = {}, penalty = null, skillName = (s) => s) {
  if (!r) return "";
  const sz = WAY_SIZES.includes(size) ? size : size === "harsh" ? "long" : "normal";
  const say = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s ?? r.id));
  if (r.mix) {
    const parts = mixParts(penalty, sz).map((p) => say(names.parts?.[p.id], { min: p.minutes, what: p.id === "learn" && penalty?.learn ? skillName(penalty.learn) : names.something ?? "" }));
    return parts.join(" + ").replace(/^./, (c) => c.toUpperCase());
  }
  return say(names.ways?.[r.id], { n: redemptionReps(r, sz) ?? "", km: redemptionKm(r, sz) ?? "", min: redemptionMinutes(r, sz), what: r.learn && penalty?.learn ? skillName(penalty.learn) : names.something ?? "" });
}

// Your own Penalty Zone rules (Settings): the deadline and which ways out you get.
// profile.deadline: 21 | 22 | 23 | 24 (midnight, the default). A change counts from tomorrow, like the severity:
// profile.deadlineNext + profile.deadlineFrom ("YYYY-MM-DD").
export const DEADLINES = [21, 22, 23, 24];
export function deadlineFor(profile, dateKey) {
  if (profile?.deadlineNext && profile.deadlineFrom && dateKey && profile.deadlineFrom <= dateKey) return profile.deadlineNext;
  return DEADLINES.includes(profile?.deadline) ? profile.deadline : PENALTY.deadlineHour;
}
// Ways out you switched off (player.waysOff), and the ones that would load an injury, step aside. At least
// MIN_WAYS stay: the calm ones (study, meditate, read, learn) come back first.
// injuredParts: plain parts (game/injury.js injuryParts: also "jar" = jolting hurts, "all" = no sport for now);
// left out = the player's own injuries.
export const MIN_WAYS = 2;
const WAY_PARTS = {
  pushups: ["wrist", "elbow", "shoulder", "collarbone", "hand", "ribs"], squats: ["knee", "hip", "ankle", "back", "foot"],
  run: ["knee", "ankle", "hip", "foot", "jar"], cycle: ["knee", "jar", "collarbone", "wrist", "hand"], tidy: ["back"],
};
const PHYSICAL = ["pushups", "squats", "run", "cycle"];
export function waysOut(player, injuredParts = null) {
  const parts = injuredParts ?? injuryParts(player);
  const off = new Set(player?.waysOff ?? []);
  const hurt = (r) => (WAY_PARTS[r.id] ?? []).some((p) => parts.includes(p)) || (parts.includes("all") && PHYSICAL.includes(r.id));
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
// Off on sick days, away days, while taking an injury easy, and on low-battery days (game/battery.js).
export const penaltyOn = (player, dateKey) => setupDone(player) && severityFor(player, dateKey) !== "off" && !sickOn(player, dateKey) && !lifeDay(player, dateKey) && !injuryEasy(player) && !batteryOn(player, dateKey);

// A severity change made after setup counts from the next day, so you can't soften tonight's penalty at 20:59.
export function severityFor(player, dateKey) {
  if (player?.penaltySeverityNext && player.penaltySeverityFrom && player.penaltySeverityFrom <= dateKey) return player.penaltySeverityNext;
  return player?.penaltySeverity ?? PENALTY.defaultSeverity;
}
