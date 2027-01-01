// Ready-made routines: a list of exercises (from gym.js) with reps or seconds, done for a number of rounds.
// "Start" walks you through it one exercise at a time (components/Routine.js) and logs it at the end.
// Each routine belongs to a skill, so finishing it trains that skill (and ticks its quest if one is open).
import { dayMuscles, exerciseById, setsLoad } from "./gym";

// item: [exercise id, amount (reps or seconds, per side if the exercise has sides)]
export const ROUTINES = [
  { id: "abs15", skill: "core", name: "Abs circuit", level: "Medium", rounds: 3, rest: 45, items: [["hollowHold", 20], ["legRaise", 10], ["sidePlank", 20], ["crunch", 15]],
    why: "Front, lower and side abs in one circuit. The hollow hold carries straight over to handstand and planche." },
  { id: "abs5", skill: "core", name: "5-minute core", level: "Easy", rounds: 1, rest: 15, items: [["plank", 40], ["deadBug", 10], ["sidePlank", 20], ["reverseCrunch", 12]],
    why: "The tiny version for busy or lazy days. Never miss twice." },
  { id: "absHard", skill: "core", name: "Hard core", level: "Hard", rounds: 3, rest: 60, items: [["vUp", 10], ["hangingRaise", 10], ["russianTwist", 20], ["lSit", 10], ["dragonFlag", 4]],
    why: "Strong abs for calisthenics and power moves. Needs a bar and a bench." },
  { id: "stretchMorning", skill: "stretch", name: "Morning stretch", level: "Easy", rounds: 1, rest: 5, items: [["catCow", 10], ["worldsGreatest", 3], ["couchStretch", 30], ["hamstringStretch", 30], ["thoracic", 6], ["childPose", 45]],
    why: "Wakes up the hips, back and hamstrings. Good first thing after waking, before the phone." },
  { id: "stretchFull", skill: "stretch", name: "Full-body stretch", level: "Easy", rounds: 1, rest: 5, items: [["catCow", 10], ["couchStretch", 45], ["pigeon", 45], ["hamstringStretch", 30], ["quadStretch", 30], ["butterfly", 45], ["doorwayChest", 30], ["cobra", 30], ["calfStretch", 30], ["neckStretch", 30], ["childPose", 60]],
    why: "Everything once. Best after training or in the evening, when your muscles are warm." },
  { id: "splits", skill: "stretch", name: "Hips and splits", level: "Medium", rounds: 1, rest: 10, items: [["frogStretch", 60], ["pigeon", 45], ["couchStretch", 45], ["pancake", 60], ["frontSplit", 45], ["deepSquat", 60]],
    why: "For middle and front splits, breaking freezes and climbing high steps. Only a strong stretch, never pain." },
  { id: "handstandFingers", skill: "handstand", name: "Handstand and fingers", level: "Medium", rounds: 1, rest: 30, items: [["wristPrep", 90], ["wallHandstand", 30], ["wallHandstand", 30], ["wallHandstand", 30], ["handstandFree", 10], ["fingerExt", 20], ["deadHang", 30], ["fingertipPushup", 5], ["riceBucket", 60]],
    why: "Your morning workout: handstand holds and free attempts, then finger strength for climbing." },
  { id: "plancheSession", skill: "planche", name: "Planche session", level: "Hard", rounds: 1, rest: 60, items: [["wristPrep", 90], ["plancheLean", 20], ["plancheLean", 20], ["frogStand", 20], ["tuckPlanche", 8], ["tuckPlanche", 8], ["tuckPlanche", 8], ["pseudoPlanche", 6], ["hollowHold", 30]],
    why: "Leans and tuck holds, then pseudo planche push-ups. Short, perfect holds; stop if your wrists complain." },
  { id: "frontLeverSession", skill: "frontlever", name: "Front lever session", level: "Hard", rounds: 1, rest: 90, items: [["scapPull", 10], ["tuckFrontLever", 10], ["tuckFrontLever", 10], ["tuckFrontLever", 10], ["tuckFlRaise", 6], ["tuckFlRaise", 6], ["hangingRaise", 10], ["deadHang", 30]],
    why: "Holds first while you're fresh, then raises. Needs a bar." },
  { id: "homeFull", skill: "pushups", name: "Full body at home", level: "Medium", rounds: 3, rest: 60, items: [["pushup", 12], ["bwSquat", 20], ["invertedRow", 10], ["gluteBridge", 15], ["plank", 40], ["burpee", 8]],
    why: "No equipment except a sturdy table. Every big muscle group once per round." },
  { id: "pushHome", skill: "pushups", name: "Push day at home", level: "Medium", rounds: 3, rest: 60, items: [["pushup", 15], ["pikePushup", 8], ["chairDips", 12], ["diamondPushup", 10]],
    why: "Chest, shoulders and triceps. Pike push-ups build toward handstand push-ups." },
  { id: "pullBar", skill: "pullups", name: "Pull day on a bar", level: "Medium", rounds: 3, rest: 90, items: [["pullup", 6], ["invertedRow", 10], ["scapPull", 10], ["deadHang", 30]],
    why: "Back, biceps and grip. Swap pull-ups for negatives if you can't do 6 yet." },
  { id: "legsHome", skill: "pistol", name: "Legs at home", level: "Medium", rounds: 3, rest: 60, items: [["bwSquat", 20], ["bulgarian", 8], ["gluteBridge", 15], ["wallSit", 45], ["calfRaiseBw", 15]],
    why: "Legs without weights. Bulgarian split squats with a chair are harder than they look." },
  { id: "fingerPushups", skill: "fingers", name: "Finger push-up test", level: "Hard", rounds: 3, rest: 90, items: [["pushup", 10], ["knucklePushup", 8], ["fingertipPushup", 5], ["pushupMix", 12]],
    why: "Flat, knuckle and fingertip push-ups, then a mix set. Log your best fingertip set each week and try fewer fingers once five feel easy." },
  { id: "climbBalance", skill: "boulder", name: "Climber's balance", level: "Easy", rounds: 2, rest: 30, items: [["pushup", 12], ["fingerExt", 20], ["pikePushup", 8], ["shoulderDislocate", 10], ["sidePlank", 20]],
    why: "Climbing is all pulling. This trains the opposite muscles so your shoulders and elbows stay healthy." },
  { id: "breakingBase", skill: "breakdance", name: "Breaking conditioning", level: "Medium", rounds: 2, rest: 45, items: [["wristPrep", 60], ["frogStand", 20], ["mountainClimber", 30], ["lSit", 10], ["hollowHold", 20], ["frogStretch", 45]],
    why: "Wrists, freeze balance, core and hips: the base for freezes and power moves." },
  { id: "cardioHome", skill: "running", name: "Cardio at home", level: "Medium", rounds: 3, rest: 45, items: [["jumpingJack", 60], ["highKnees", 30], ["burpee", 10], ["mountainClimber", 30]],
    why: "For rainy days. Gets your heart rate up without leaving your room." },
];
export const routineById = Object.fromEntries(ROUTINES.map((r) => [r.id, r]));
export const routinesFor = (skill) => ROUTINES.filter((r) => r.skill === skill);

// The flat list of steps: every item for every round, with a rest after each round except the last.
export function routineSteps(r) {
  const steps = [];
  for (let round = 1; round <= r.rounds; round += 1) {
    r.items.forEach(([id, amount]) => {
      const e = exerciseById[id];
      if (!e) return;
      const sides = e.side ? ["left", "right"] : [null];
      sides.forEach((side) => steps.push({ kind: "ex", id, amount, unit: e.unit ?? "reps", side, round }));
    });
    if (round < r.rounds && r.rest) steps.push({ kind: "rest", amount: r.rest, round });
  }
  return steps;
}

// Rough length in minutes: about 3 s a rep, the seconds of each hold, 30 s to reset between sets, plus rests.
export function routineMinutes(r) {
  const s = routineSteps(r).reduce((n, st) => n + (st.kind === "rest" ? st.amount : st.unit === "secs" ? st.amount + 30 : st.amount * 3 + 30), 0);
  return Math.max(5, Math.round(s / 60 / 5) * 5);
}

// What was done, as sets per exercise, and the muscles that worked (for the body map and the log).
export function routineSets(r, doneSteps) {
  const sets = {};
  doneSteps.forEach((st) => { if (st.kind === "ex") sets[st.id] = (sets[st.id] ?? 0) + (st.side === "right" ? 0 : 1); });
  return sets;
}
export const setsMuscles = (sets) => dayMuscles(Object.entries(sets).map(([id, n]) => ({ id, sets: n })));
// What `n` of an exercise comes to, done any way you like: sets of about 12 (holds: of 45 seconds), its minutes, and what
// that puts on your muscles.
export function repsWork(exId, n) {
  const e = exerciseById[exId];
  const sets = Math.max(1, Math.min(12, Math.round(n / (e?.unit === "secs" ? 45 : 12))));
  return { minutes: Math.max(1, Math.round((n * (e?.unit === "secs" ? 1 : 3) + sets * 30) / 60)), load: setsLoad([{ id: exId, sets }]) };
}
// Everything completeQuest needs of logged sets ({ exercise: how many }): the muscles, what they put on them, the minutes.
export const gymOf = (sets, minutes) => ({ muscles: setsMuscles(sets), load: setsLoad(Object.entries(sets).map(([id, n]) => ({ id, sets: n }))), minutes });

// Which exercises to offer when you log a skill ("what did you do?").
const SKILL_CATS = {
  balance: ["balance", "legs"], skate: ["balance", "legs"], surf: ["balance", "core"], windsurf: ["balance", "core"], snowboard: ["balance", "legs"], ski: ["balance", "legs"],
  core: ["core"], stretch: ["stretch"], yoga: ["stretch", "balance"], mobility: ["stretch"], gym: ["push", "pull", "legs", "core"],
  pushups: ["push"], dips: ["push"], pullups: ["pull"], frontlever: ["pull", "skill"], planche: ["skill", "push"], handstand: ["skill"],
  pistol: ["legs"], fingers: ["grip"], grip: ["grip"], boulder: ["grip", "pull"], rope: ["cardio"], breakdance: ["skill", "core"], iso: ["core", "skill"],
};
// The exercises that belong to a skill most, shown first (the rest of its categories follow).
export const SKILL_FIRST = {
  balance: ["oneLegStand", "oneLegEyesClosed", "tiptoeStand", "oneLegTiptoe", "oneLegTiptoeEyesClosed", "tandemStand", "oneLegReach", "singleLegRdl"],
  planche: ["tuckPlanche", "plancheLean", "frogStand", "pseudoPlanche", "wristPrep", "hollowHold"],
  frontlever: ["tuckFrontLever", "tuckFlRaise", "scapPull", "hangingRaise", "deadHang"],
  handstand: ["wallHandstand", "handstandFree", "wristPrep", "pikePushup", "wallHspu", "frogStand"],
  fingers: ["fingertipPushup", "pushupMix", "knucklePushup", "fourFingerPushup", "threeFingerPushup", "deadHang", "fingerExt", "riceBucket", "towelHang"],
  pushups: ["pushup", "knucklePushup", "diamondPushup", "fingertipPushup", "pushupMix", "pikePushup"],
  pullups: ["pullup", "chinup", "negativePullup", "scapPull", "invertedRow", "deadHang"],
  // Climbing: what you'd log next to the climbs (pulling and hanging), first.
  boulder: ["pullup", "deadHang", "chinup", "towelHang", "archerPullup", "hangingRaise"],
  core: ["crunch", "plank", "hollowHold", "legRaise", "sidePlank", "hangingRaise"],
  stretch: ["hamstringStretch", "couchStretch", "pigeon", "butterfly", "pikeFold", "frontSplit"],
  breakdance: ["frogStand", "wristPrep", "lSit", "hollowHold", "mountainClimber"],
};
export function exercisesFor(skill, all) {
  const cats = SKILL_CATS[skill];
  const first = SKILL_FIRST[skill] ?? [];
  if (!cats && !first.length) return [];
  const byId = Object.fromEntries(all.map((e) => [e.id, e]));
  const top = first.map((id) => byId[id]).filter(Boolean);
  const rest = all.filter((e) => !first.includes(e.id) && cats && (cats.includes(e.cat) || (e.also ?? []).some((c) => cats.includes(c))) && (skill === "gym" || e.place === "home"))
    .sort((a, b) => cats.indexOf(a.cat) - cats.indexOf(b.cat));
  return [...top, ...rest];
}

// Rough minutes from logged sets: about 3 s a rep (or the hold's seconds) plus a minute of rest per set.
// ex: { id: { sets, reps, each? } } (each: reps per set when they differ, e.g. [12, 10, 8]).
export function setsMinutes(ex) {
  const s = Object.entries(ex).reduce((n, [id, v]) => {
    const e = exerciseById[id];
    const def = e?.unit === "secs" ? 20 : 10;
    const list = setReps(v, e?.reps || def);
    return n + list.reduce((a, r) => a + (e?.unit === "secs" ? r : r * 3) + 60, 0);
  }, 0);
  return Math.max(1, Math.round(s / 60));
}
// The reps of each set: [12, 10, 8].
export function setReps(v, def = 10) {
  const n = Math.max(0, v?.sets ?? 0);
  return Array.from({ length: n }, (_, i) => Number(v?.each?.[i]) || v?.reps || def);
}
// What's saved on the day: { s, r, rs? } (r: the average, for older readers; rs only when the sets differ).
export function exSaved(v, def = 10) {
  const list = setReps(v, def);
  const r = list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;
  const ws = setKg(v);
  return { s: list.length, r: r || null, ...(new Set(list).size > 1 ? { rs: list } : {}), ...(ws.some((w) => w > 0) ? { ws } : {}) };
}
// Each set's weight in kg (extra weight for bodyweight exercises), or [] when you didn't add weights.
export function setKg(v) {
  if (!Array.isArray(v?.kg)) return [];
  const n = Math.max(0, v?.sets ?? 0);
  return Array.from({ length: n }, (_, i) => Math.max(0, Math.min(999, Math.round((Number(String(v.kg[i] ?? "").replace(",", ".")) || 0) * 4) / 4)));
}
// A saved entry back to sets with weights: [{ w, r }] (for the gym history).
export function savedSets(x) {
  const n = typeof x === "number" ? x : x?.s ?? 0;
  return Array.from({ length: Math.min(20, n) }, (_, i) => ({ w: Number(x?.ws?.[i]) || 0, r: Number(x?.rs?.[i] ?? x?.r) || 0 }));
}
// Reps are worth as much as minutes: 20 fingertip push-ups in 2 minutes are hard work. Each set is worth
// 1 + 8 × (how close it was to your max)^1.5 minutes of effort (a max set ≈ 9 minutes, an easy half set ≈ 4).
// Your max: what you told the System (maxes[skill]) or the camera saw (camMax), for the skill's own exercise;
// otherwise twice the exercise's usual set (fingertip push-ups: 5 → 10, pull-ups: 8 → 16). Holds the same in seconds.
export const MAX_OF = { pushup: "pushups", pullup: "pullups", dips: "dips", bwSquat: "squats", deadHang: "grip", plank: "core" };
export function refMax(id, player) {
  const e = exerciseById[id];
  const said = MAX_OF[id] ? Number(player?.maxes?.[MAX_OF[id]]) || 0 : 0;
  const seen = Number(player?.camMax?.[id]?.n) || 0;
  const own = Math.max(said, seen);
  return own > 0 ? own : Math.max(e?.unit === "secs" ? 30 : 6, (e?.reps || 10) * 2);
}
export function effortMinutes(ex, player = null) {
  const m = Object.entries(ex).reduce((n, [id, v]) => {
    const ref = refMax(id, player);
    return n + setReps(v, exerciseById[id]?.reps || 10).reduce((a, r) => a + (r > 0 ? 2 + 10 * Math.min(1.3, r / ref) ** 1.5 : 0), 0);
  }, 0);
  return Math.round(m);
}
// Back from the saved form to the sheet's form.
export const exFromSaved = (x) => ({ sets: x?.s ?? 0, reps: x?.r ?? 0, ...(Array.isArray(x?.rs) ? { each: x.rs } : {}) });
