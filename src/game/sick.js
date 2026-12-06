// Sick mode: "I'm sick" → what's wrong and how bad. Pure rules.
// players.sick = { since, kind, level, where: [body parts] } while sick; players.sickLog = [dates] (last 60);
// players.sickBack = { until } = the easier days after you're better.
// While sick: no penalty, the streak stays as it was, the weekly target doesn't drop, and the board is recovery
// quests (or, for an injury, your normal board without what uses that body part).
import { questMuscles } from "./muscles";

export const SICK_KINDS = ["cold", "fever", "stomach", "head", "injury", "low"];
export const SICK_LEVELS = ["light", "sick", "bed"];
export const BODY_PARTS = ["wrist", "elbow", "shoulder", "neck", "back", "hip", "knee", "ankle"];
export const BACK_DAYS = 2;
export const DOCTOR_DAYS = 5;

// Which muscles each body part pauses.
const PART_MUSCLES = {
  wrist: ["forearmFlexors", "forearmExtensors"],
  elbow: ["biceps", "brachialis", "tricepsLong", "tricepsLateral", "forearmFlexors", "forearmExtensors"],
  shoulder: ["frontDelt", "sideDelt", "rearDelt", "rotatorCuff", "upperTraps", "upperChest"],
  neck: ["neck", "upperTraps"],
  back: ["lowerBack", "lats", "rhomboids", "midTraps", "lowerTraps"],
  hip: ["hipFlexors", "gluteMax", "gluteMed", "adductors"],
  knee: ["rectusFemoris", "vastusLateralis", "vastusMedialis", "hamstringOuter", "hamstringInner"],
  ankle: ["gastrocnemius", "soleus", "tibialis"],
};
// Skills that load a body part even when the muscle map doesn't show it (push-ups on the wrists, running on the knees).
const PART_SKILLS = {
  wrist: ["pushups", "handstand", "planche", "dips", "boulder", "fingers", "grip", "breakdance", "yoga", "kettlebell", "boxing", "martial", "frontlever", "pullups", "volleyball", "parkour", "tennis", "golf", "tabletennis", "basketball", "gym", "hockey"],
  elbow: ["pushups", "pullups", "dips", "handstand", "planche", "frontlever", "boulder", "tennis", "golf", "boxing", "gym", "kettlebell", "rowing"],
  shoulder: ["pushups", "pullups", "dips", "handstand", "planche", "frontlever", "boulder", "swim", "tennis", "volleyball", "boxing", "martial", "breakdance", "rowing", "kettlebell", "gym", "basketball"],
  neck: ["breakdance", "martial", "boxing", "handstand", "yoga", "football"],
  back: ["gym", "kettlebell", "rowing", "boulder", "golf", "breakdance", "frontlever", "planche", "martial", "ski", "snowboard", "hockey"],
  hip: ["running", "sprints", "pistol", "football", "dance", "martial", "breakdance", "hike", "parkour", "rowing", "stretch", "ski", "snowboard", "hockey"],
  knee: ["running", "sprints", "pistol", "football", "basketball", "ski", "snowboard", "skate", "dance", "hike", "parkour", "volleyball", "tennis", "martial", "breakdance", "rope", "cycle", "hockey"],
  ankle: ["running", "sprints", "pistol", "football", "basketball", "ski", "snowboard", "skate", "dance", "hike", "parkour", "volleyball", "tennis", "martial", "breakdance", "rope", "walk", "toes", "balance", "hockey"],
};
export const injuredMuscles = (where = []) => {
  const set = new Set(where.flatMap((p) => PART_MUSCLES[p] ?? []));
  set.skills = new Set(where.flatMap((p) => PART_SKILLS[p] ?? []));
  return set;
};

// A quest that uses an injured part (its skill is on the list, or a muscle there does 30% or more).
export function hurts(q, injured) {
  if (!injured?.size || !q) return false;
  if (injured.skills?.has(q.skill)) return true;
  const w = questMuscles(q);
  return !!w && Object.entries(w).some(([m, k]) => k >= 0.3 && injured.has(m));
}

const addDays = (key, n) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400000);

export const sickNow = (player) => !!player?.sick?.since;
// Was this day a sick day? (now, or in the log)
export const sickOn = (player, dateKey) => (sickNow(player) && player.sick.since <= dateKey) || (player?.sickLog ?? []).includes(dateKey);
export const sickDays = (player, today) => (sickNow(player) ? daysBetween(player.sick.since, today) + 1 : 0);
export const backEasy = (player, today) => !sickNow(player) && !!player?.sickBack?.until && today <= player.sickBack.until;

// Today's main quests while sick. Injury only: null (keep the normal board, minus what hurts: see day.js).
export function sickMains(sick) {
  if (!sick) return null;
  if (sick.kind === "injury" && sick.level === "light") return null;
  if (sick.kind === "low") return sick.level === "bed" ? ["g:water", "g:sleep"] : ["g:outside", "g:reachout", "g:journal"];
  if (sick.level === "bed" || sick.kind === "fever") return ["g:water", "g:sleep"];
  if (sick.level === "sick") return ["g:water", "g:sleep", "g:breath"];
  return null; // light: normal board, made smaller and easier (day.js)
}

// No sport while you have a fever, are in bed, or (stomach/flu) feel properly sick.
export const noSport = (sick) => !!sick && (sick.kind === "fever" || sick.level === "bed" || (sick.level === "sick" && sick.kind !== "injury" && sick.kind !== "low"));

// Fields to write when you say you're sick, and when you're better.
export function startSick(player, { kind, level, where }, today) {
  const was = player?.sick;
  return {
    sick: { since: was?.since ?? today, kind, level, where: kind === "injury" ? where ?? [] : [] },
    sickLog: [...new Set([...(player?.sickLog ?? []), today])].slice(-60),
    sickBack: null,
  };
}
export function endSick(player, today) {
  if (!sickNow(player)) return null;
  const log = new Set(player.sickLog ?? []);
  // Every day from the start until yesterday counts as a sick day (no penalty, streak kept).
  for (let d = player.sick.since; d < today; d = addDays(d, 1)) log.add(d);
  return { sick: null, sickLog: [...log].sort().slice(-60), sickBack: { until: addDays(today, BACK_DAYS - 1) } };
}

// The streak stays as it was: the last "all mains done" day moves up to yesterday, so sick days don't break it.
export function keepStreak(player, today) {
  if (!(player?.streak > 0) || !player?.lastAllMainsDate) return null;
  const y = addDays(today, -1);
  return player.lastAllMainsDate < y ? { lastAllMainsDate: y } : null;
}
