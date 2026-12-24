// Exercise families: one name on a list ("Push-ups", "Pull-ups") that opens all its variations, grouped.
// Logging (DidIt) and the exercise library show the family once; tapping it opens the variations.
// Fingertip push-ups are one row with a finger count (5, 4, 3, 2): each count is its own exercise.
//
// What the variations train (game/exercises.js, game/gym.js muscle weights) follows EMG studies where there
// are any: a narrow (diamond) hand position works chest and triceps more than normal or wide push-ups
// (Marcolin 2015, Cogley 2005, Intziegianni 2026); chin-ups work biceps and chest more than pull-ups, pull-ups
// the lower traps more (Youdas 2010, Dickie 2017); rings and other suspended push-ups work the abs much more.
import { exerciseById } from "./gym";
import { muscleById } from "./muscles";

export const FAMILIES = [
  {
    id: "pushup",
    base: "pushup",
    groups: [
      { key: "easier", ids: ["kneePushup", "inclinePushup"] },
      { key: "hands", ids: ["diamondPushup", "widePushup", "knucklePushup", "archerPushup", "typewriterPushup", "pseudoPlanche"] },
      { key: "fingers", fingers: [[5, "fingertipPushup"], [4, "fourFingerPushup"], [3, "threeFingerPushup"], [2, "twoFingerPushup"]] },
      { key: "power", ids: ["clapPushup", "supermanPushup"] },
      { key: "angle", ids: ["declinePushup", "pikePushup", "hinduPushup", "spidermanPushup", "pushupPlus"] },
      { key: "hard", ids: ["ringPushup", "tigerBendPushup", "russianPushup", "oneArmPushupNeg", "oneArmPushup"] },
    ],
  },
  {
    id: "pullup",
    base: "pullup",
    groups: [
      { key: "easier", ids: ["scapPull", "negativePullup", "invertedRow"] },
      { key: "grip", ids: ["chinup", "widePullup", "closePullup", "neutralPullup", "commandoPullup", "towelPullup"] },
      { key: "hard", ids: ["archerPullup", "archerChinup", "typewriterPullup", "lsitPullup", "chestToBar", "explosivePullup", "weightedPullup"] },
      { key: "top", ids: ["muscleUp", "oneArmNegative", "oneArmPullup"] },
    ],
  },
];

// What a variation is for when the muscles barely differ from the base: load, angle, power or a step up.
export const FOCUS = {
  kneePushup: "Easier: less of your weight on your hands",
  inclinePushup: "Easier: the higher the hands, the lighter",
  widePushup: "Wider shoulder range; not more chest",
  archerPushup: "One arm does most of the work",
  typewriterPushup: "Shifts the load arm to arm at the bottom",
  clapPushup: "Power and speed",
  oneArmPushupNeg: "Builds the one-arm push-up",
  negativePullup: "The way down only: builds your first pull-ups",
  widePullup: "Lats from a wider angle, shorter pull",
  closePullup: "More elbow bend: arms work harder",
  neutralPullup: "Kindest on the elbows; thumb-side forearm",
  archerPullup: "One arm does most of the work",
  typewriterPullup: "Shifts the load arm to arm at the top",
  explosivePullup: "Power: the road to muscle-ups",
  weightedPullup: "Same muscles, more load",
};

export const familyById = Object.fromEntries(FAMILIES.map((f) => [f.id, f]));

// Every exercise id of a family, base first (only ids that exist).
export function familyIds(f) {
  const ids = [f.base];
  for (const g of f.groups) for (const id of g.ids ?? g.fingers.map(([, x]) => x)) ids.push(id);
  return ids.filter((id) => exerciseById[id]);
}

const OF = {};
for (const f of FAMILIES) for (const id of familyIds(f)) OF[id] = f.id;
export const familyOf = (id) => OF[id] ?? null;

// A list of exercises with each family's members folded into one entry, at the first member's place:
// [{ ex } | { family }].
export function foldFamilies(list) {
  const out = [];
  const seen = new Set();
  for (const e of list) {
    const f = familyOf(e.id);
    if (!f) out.push({ ex: e });
    else if (!seen.has(f)) { seen.add(f); out.push({ family: familyById[f] }); }
  }
  return out;
}

// The muscles an exercise works most, as names: "Triceps (lateral head), Lower chest".
export function topMuscles(e, n = 2) {
  return Object.entries(e?.muscles ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([m]) => muscleById[m]?.name ?? m);
}

// What a variation works MORE than the family's base exercise (the difference is what makes it worth doing):
// up to n muscle names, biggest difference first; [] when nothing stands out.
export function moreThanBase(e, n = 2) {
  const f = familyById[familyOf(e?.id)];
  const base = f ? exerciseById[f.base] : null;
  if (!base || base.id === e.id) return [];
  const b = base.muscles ?? {};
  return Object.entries(e.muscles ?? {}).map(([m, w]) => [m, w - (b[m] ?? 0)]).filter(([, d]) => d >= 0.25)
    .sort((a, c) => c[1] - a[1]).slice(0, n).map(([m]) => muscleById[m]?.name ?? m);
}

// Variation of the day (Dec 2026): push-up and pull-up quests suggest one variation to do a set of, picked by
// your max (`maxes`) so it's within reach, and different every day (`shift` = "another one").
const DAY_POOLS = {
  pushups: { family: "pushup", tiers: [[0, ["easier"]], [10, ["hands", "angle"]], [25, ["hands", "angle", "power", "fingers5"]], [40, ["hard", "power", "fingers", "hands"]]] },
  pullups: { family: "pullup", tiers: [[0, ["easier"]], [3, ["grip"]], [8, ["grip", "hard"]], [15, ["hard", "top"]]] },
};
const hashStr = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
export function variationPool(skill, max = 0) {
  const p = DAY_POOLS[skill];
  if (!p) return [];
  const f = familyById[p.family];
  const keys = [...p.tiers].reverse().find(([from]) => (max ?? 0) >= from)?.[1] ?? p.tiers[0][1];
  const ids = keys.flatMap((k) => {
    if (k === "fingers5") return ["fingertipPushup"];
    const g = f.groups.find((x) => x.key === k);
    if (!g) return [];
    return g.fingers ? g.fingers.map(([, id]) => id) : g.ids;
  });
  return [...new Set(ids)].filter((id) => exerciseById[id]);
}
export function variationOfDay(skill, player, date, shift = 0) {
  const pool = variationPool(skill, player?.maxes?.[skill]);
  if (!pool.length) return null;
  const id = pool[(hashStr(`${date}:${skill}`) + shift) % pool.length];
  return { id, name: exerciseById[id].name, focus: FOCUS[id] ?? null, more: moreThanBase(exerciseById[id]) };
}
