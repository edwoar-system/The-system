// Ways to train a skill (SkillPage → Your way → Method): pick a known method or write your own. The quest window
// shows it as how to do today's session (game/guild.js withPrefs puts it on the quest as `method`).
// Text lives in i18n (t.methods); here only which skills each method fits.
import { LANGUAGE_SKILLS } from "./languages";
export const METHODS = [
  { id: "sets", kinds: ["reps"] }, // straight sets: 3–5 sets, stop 1–2 reps before failure
  { id: "pyramid", kinds: ["reps"] }, // 1, 2, 3… up until it gets hard, then back down
  { id: "ladder", kinds: ["reps"] }, // 1, 2, 3, 4, 5 with short rests, repeat the ladder
  { id: "groove", kinds: ["reps", "hold"] }, // grease the groove: many easy sets spread over the day
  { id: "emom", kinds: ["reps"] }, // every minute on the minute: a few reps at the top of each minute
  { id: "max", kinds: ["reps", "hold"] }, // one max set, then 2–3 sets at about half
  { id: "slow", kinds: ["reps"] }, // slow negatives / tempo: 3–5 s down
  { id: "skill", kinds: ["skill"] }, // short tries, full rest, stop when it gets sloppy
  { id: "pomodoro", kinds: ["mind"] }, // 25 min focus, 5 min break
  { id: "spaced", kinds: ["mind"] }, // spaced repetition: review what's due first, then new
  { id: "active", kinds: ["mind"] }, // active recall: close the book, write down what you remember, check
  { id: "feynman", kinds: ["mind"] }, // explain it in simple words as if to a 12-year-old, fill the gaps
];
// Which kind of skill: reps (strength), hold, skill (moves), mind (study, languages, reading, music).
const REPS = ["pushups", "pullups", "dips", "pistol", "core", "gym", "fingers", "grip", "kettlebell"];
const HOLD = ["planche", "frontlever", "handstand", "iso", "balance", "stretch", "splits", "mobility", "yoga"];
const MIND = ["study", "reading", ...LANGUAGE_SKILLS, "philosophy", "music", "piano", "guitar", "coding", "chess", "newwords", "deepwork", "sheetmusic", "medicine"];
export function skillKind(skill) {
  if (REPS.includes(skill)) return "reps";
  if (HOLD.includes(skill)) return "hold";
  if (MIND.includes(skill)) return "mind";
  return "skill";
}
export const methodsFor = (skill) => METHODS.filter((m) => m.kinds.includes(skillKind(skill)) || (skillKind(skill) === "hold" && m.kinds.includes("skill")));
