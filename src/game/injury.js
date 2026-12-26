// Injuries: something that hurts for weeks (a wrist, a knee, a broken collarbone), separate from being sick for a
// few days. While one is there, quests that load that part leave the board (game/sick.js `hurts`), and what it
// needs comes instead. Dec 26 (Edward: "my shoulder is broken, so I cannot do shoulder mobility"): what it needs
// depends on what happened, not only where:
//   strain, sprain   soft tissue (PEACE & LOVE, Dubois & Esculier, BJSM 2020): protect it for the first 1–3 days,
//                    then gentle, pain-free movement and load, guided by pain; pain-free cardio helps.
//   fracture,        a broken bone (also a dislocation or an operation): NO generic mobility for it. Only the
//   dislocation,     exercises your hospital or physio gave you (in the Netherlands often the Virtual Fracture Care
//   surgery          sheet), if you got any. Nothing that could make you fall or that hits (contact, boards,
//                    climbing), and for an arm, collarbone or rib nothing that jolts it (running, jumping).
//                    "No sport for now" keeps every training quest off, except walking.
//                    A broken collarbone: sling up to ~3 weeks, sport again from ~6 weeks guided by pain, fully
//                    comfortable by ~3 months (VFC leaflets; NHS: most people recover in 6–8 weeks).
//   concussion       24–48 h of relative rest (daily life, short calm walks, less screen time), then step up slowly;
//                    contact or fall-risk sport only after a doctor clears you (Amsterdam consensus 2022/2023).
//   pain             it hurts and you don't know why: gentle mobility, and see someone sooner.
// Gentle only: this is not treatment. Anything that lasts, swells, goes numb or gets worse → a physio or a doctor.
//
// players.injuries = [{ id, part, kind, level: mild | bad, since: "YYYY-MM-DD", sport?: "none" | "around",
//   exercises?: bool, note?, checked?: "YYYY-MM-DD", trend? }]
import { BODY_PARTS, injuredMuscles } from "./sick";

// Where. The extra parts load what a nearby one does (a collarbone works like a shoulder, a hand like a wrist).
export const INJURY_PARTS = ["head", "neck", "collarbone", "shoulder", "elbow", "wrist", "hand", "ribs", "back", "hip", "knee", "ankle", "foot"];
const PART_AS = { collarbone: ["shoulder"], hand: ["wrist"], foot: ["ankle"], ribs: [], head: ["neck"] };
export const UPPER = ["neck", "collarbone", "shoulder", "elbow", "wrist", "hand", "ribs"];
// What happened.
export const INJURY_KINDS = ["strain", "sprain", "fracture", "dislocation", "surgery", "concussion", "pain"];
export const BONE_KINDS = ["fracture", "dislocation", "surgery"];
export const SPORT_CHOICES = ["none", "around"];
export const INJURY_LEVELS = ["mild", "bad"];
export const MAX_INJURIES = 3;
export const CHECK_DAYS = 7; // "Is it better?" once a week
export const PHYSIO_DAYS = 21; // a strain still there after three weeks: see someone (a bad one after one week)
export const PROTECT_DAYS = 3; // soft tissue: the first days are for protecting it

// Skills with a real chance of a fall or a hit (bad for a healing bone or a head).
export const FALL_RISK = ["snowboard", "ski", "skate", "surf", "windsurf", "boulder", "parkour", "handstand", "breakdance", "football", "basketball", "hockey", "martial", "boxing", "volleyball", "othersport", "cycle", "rope"];
// Skills that jolt the body with every step or landing (a broken arm, collarbone or rib feels each one).
export const JARRING = ["running", "sprints", "rope", "parkour", "basketball", "football", "hockey", "tennis", "volleyball", "dance", "footwork", "skate", "hike", "tabletennis"];
// Ribs: twisting, bracing and deep breathing hurt.
const RIB_SKILLS = ["swim", "rowing", "golf", "tennis", "boxing", "martial", "core", "planche", "frontlever", "breakdance", "pushups", "pullups", "dips", "gym", "kettlebell", "yoga"];
const RIB_MUSCLES = ["upperAbs", "lowerAbs", "obliques", "serratus"];
const CONTACT = ["football", "basketball", "hockey", "martial", "boxing", "othersport", "rugby"];

const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
const kindOf = (x) => (INJURY_KINDS.includes(x?.kind) ? x.kind : "strain");
export const isBone = (x) => BONE_KINDS.includes(kindOf(x));

export const activeInjuries = (player) => (player?.injuries ?? []).filter((x) => x && INJURY_PARTS.includes(x.part));
// How you play while injured (players.injuryMode): "push" keeps the normal board minus what hurts (the default);
// "easy" = at most 2 normal quests besides what it needs, no side quest, and no penalty while it lasts.
export const INJURY_MODES = ["push", "easy"];
export const injuryEasy = (player) => player?.injuryMode === "easy" && activeInjuries(player).length > 0;
export const injuryDays = (inj, today) => daysBetween(inj.since, today) + 1;
export const injuryWeek = (inj, today) => Math.floor((injuryDays(inj, today) - 1) / 7) + 1;
export const checkDue = (inj, today) => daysBetween(inj.checked ?? inj.since, today) >= CHECK_DAYS;
// When to see someone: a soft-tissue one after 3 weeks (a bad one after 1), a broken bone after 6 weeks without
// getting better, anything that got worse, a concussion that still bothers you after 2 weeks.
export function seeSomeone(inj, today) {
  if (inj.trend === "worse") return true;
  const n = injuryDays(inj, today);
  const k = kindOf(inj);
  if (k === "concussion") return n > 14;
  if (BONE_KINDS.includes(k)) return n > 42 && inj.trend !== "better";
  return n > (inj.level === "bad" ? 7 : PHYSIO_DAYS);
}
// Where it is in healing, for the card: { phase, week }.
//   soft tissue: protect (days 1–3) → load
//   bone:        heal (weeks 1–3) → light use (3–6) → build up (6+)
//   concussion:  rest (days 1–2) → step up
export function injuryPhase(inj, today) {
  const k = kindOf(inj);
  const n = injuryDays(inj, today);
  if (k === "concussion") return { phase: n <= 2 ? "rest" : "stepUp", day: n };
  if (BONE_KINDS.includes(k)) return { phase: n <= 21 ? "heal" : n <= 42 ? "light" : "build", week: injuryWeek(inj, today) };
  if (k === "pain") return { phase: "load", day: n };
  return { phase: n <= PROTECT_DAYS ? "protect" : "load", day: n };
}

// What your injuries keep off the board: muscles (≥30% of a quest), skills, and `rest` = no training at all.
// Works with game/sick.js `hurts(q, load)`. `parts` = the plain body parts, for part-based lists (ways out, earn it).
export function injuryLoad(list) {
  const items = (list ?? []).filter((x) => x && INJURY_PARTS.includes(x.part));
  const base = [...new Set(items.flatMap((x) => [...(PART_AS[x.part] ?? []), ...(BODY_PARTS.includes(x.part) ? [x.part] : [])]))];
  const load = injuredMuscles(base);
  const add = (ids) => ids.forEach((s) => load.skills.add(s));
  const parts = new Set([...base, ...items.map((x) => x.part)]);
  for (const x of items) {
    const k = kindOf(x);
    if (x.part === "ribs") { RIB_MUSCLES.forEach((m) => load.add(m)); add(RIB_SKILLS); }
    if (BONE_KINDS.includes(k)) {
      add(FALL_RISK);
      if (UPPER.includes(x.part)) { add(JARRING); parts.add("jar"); }
    }
    if (k === "concussion") { add(FALL_RISK); add(CONTACT); add(JARRING); parts.add("jar"); parts.add("head"); }
    if (x.sport === "none") { load.rest = true; parts.add("all"); }
  }
  load.parts = [...parts];
  return load;
}
// The plain parts of the player's injuries (for ways out and Earn it): "jar" when jolting hurts, "all" = no sport.
export const injuryParts = (player) => injuryLoad(activeInjuries(player)).parts;

// Gentle mobility for soft tissue: a few minutes, pain-free range only.
export const REHAB = {
  wrist: ["Wrist circles, 10 each way", "Prayer stretch, light, 20 s", "Tendon glides: fist, flat hand, hook, 5 times", "Open and close your hand slowly, 15 times"],
  hand: ["Open and close your hand slowly, 15 times", "Touch each fingertip to your thumb, 5 rounds", "Spread your fingers wide and relax, 10 times"],
  elbow: ["Bend and straighten the arm slowly, 15 times", "Turn the palm up and down, 15 times", "Light wrist stretch both ways, 20 s each"],
  shoulder: ["Pendulum swings, arm hanging, 30 s each way", "Wall slides, only as high as it stays pain-free, 10 times", "Shoulder blade squeezes, 10 times"],
  collarbone: ["Shoulder blade squeezes, gently, 10 times", "Pendulum swings, arm hanging, 30 s each way", "Shoulder rolls backwards, slowly, 10 times"],
  neck: ["Chin tucks, 10 times", "Slow head tilts to each side, 5 each", "Shoulder rolls backwards, 10 times"],
  back: ["Cat-cow on hands and knees, 10 slow rounds", "Knees to chest, 30 s", "Pelvic tilts lying down, 10 times", "A calm 10-minute walk"],
  ribs: ["Slow belly breaths, 2 minutes", "A calm 10-minute walk", "Shoulder rolls backwards, gently, 10 times"],
  hip: ["Glute bridges, slow, 10 times", "Half-kneeling hip flexor stretch, 30 s each side", "Figure-4 stretch lying down, 30 s each side"],
  knee: ["Quad squeezes, leg straight, 10 × 5 s", "Straight-leg raises, 10 each side", "Heel slides lying down, 10 times", "Calf stretch against a wall, 30 s"],
  ankle: ["Draw the alphabet with your foot", "Calf raises on both feet, slow, 10 times", "Towel scrunches with your toes, 30 s", "Stand on both feet, eyes closed, 30 s"],
  foot: ["Draw the alphabet with your foot", "Towel scrunches with your toes, 30 s", "Roll the sole over a ball, gently, 1 minute"],
  head: ["A calm walk, 10–15 minutes, at a pace where you can talk", "Stop if your symptoms get more than a little worse"],
};

// The quest an injury puts on the board, if any, today (null = none):
//   soft tissue after the first days and "pain": gentle mobility; a broken bone: only your own exercises from the
//   hospital or physio, if you got some; a concussion: a calm walk.
export function rehabFor(inj, today) {
  const k = kindOf(inj);
  if (k === "concussion") return "walk";
  if (BONE_KINDS.includes(k)) return inj.exercises ? "own" : null;
  if (k !== "pain" && injuryDays(inj, today) <= PROTECT_DAYS) return null;
  return REHAB[inj.part] ? "mobility" : null;
}
export const rehabIds = (list, today) => [...new Set((list ?? []).filter((x) => rehabFor(x, today)).map((x) => `rh:${x.part}`))].slice(0, 2);

// The quest for one part (getQuest resolves `rh:<part>`). `names` = i18n words (t.injury), `player` to know the kind.
export function rehabQuest(id, names = {}, player = null, today = null) {
  const part = String(id).slice(3);
  if (!REHAB[part]) return null;
  const inj = activeInjuries(player).find((x) => x.part === part);
  const how = inj ? rehabFor(inj, today ?? inj.since) ?? "mobility" : "mobility";
  const partName = names.parts?.[part] ?? part;
  if (how === "own") {
    return {
      id, stat: "VIT", type: "mobility", difficulty: "easy", minutes: 10, rehab: part, skill: "stretch",
      title: (names.ownTitle ?? "Your exercises for your {part}").replace("{part}", partName),
      how: names.ownHow ?? "Only the exercises your hospital or physio gave you, the way they showed you. Nothing more.",
      why: names.ownWhy ?? "Doing them a few times a day keeps the joint from getting stiff while the bone heals.",
      tiny: names.ownTiny ?? "One round of your exercises",
    };
  }
  if (how === "walk") {
    return {
      id, stat: "VIT", type: "mobility", difficulty: "easy", minutes: 15, rehab: part, skill: "walk",
      title: names.walkTitle ?? "A calm walk",
      how: REHAB.head.join(". ") + ".",
      why: names.walkWhy ?? "Light activity helps you recover from a concussion better than lying still. Keep it easy.",
      tiny: "5 minutes outside",
    };
  }
  return {
    id, stat: "VIT", type: "mobility", difficulty: "easy", minutes: 8, rehab: part, skill: "stretch",
    title: (names.questTitle ?? "Gentle mobility: {part}").replace("{part}", partName),
    how: REHAB[part].join(". ") + ".",
    why: names.questWhy ?? "Moving it gently, without pain, usually helps it heal better than doing nothing. Stop if it hurts more than a little.",
    tiny: REHAB[part][0],
  };
}

// Add, update and remove (pure: return the new list).
export function addInjury(list, { part, kind = "strain", level = "mild", note = "", since = null, sport = null, exercises = false }, today, id = `${Date.now().toString(36)}`) {
  const rest = (list ?? []).filter((x) => x.part !== part);
  const k = INJURY_KINDS.includes(kind) ? kind : "strain";
  const needsSport = BONE_KINDS.includes(k) || k === "concussion";
  const start = /^\d{4}-\d{2}-\d{2}$/.test(since ?? "") && since <= today ? since : today;
  return [...rest, {
    id, part, kind: k, level: INJURY_LEVELS.includes(level) ? level : "mild", since: start,
    ...(needsSport ? { sport: SPORT_CHOICES.includes(sport) ? sport : "none" } : {}),
    ...(BONE_KINDS.includes(k) ? { exercises: !!exercises } : {}),
    ...(note ? { note: String(note).slice(0, 120) } : {}),
  }].slice(-MAX_INJURIES);
}
// Change one thing on an injury (sport, exercises): only known fields.
export function patchInjury(list, id, patch) {
  return (list ?? []).map((x) => (x.id !== id ? x : {
    ...x,
    ...(SPORT_CHOICES.includes(patch.sport) ? { sport: patch.sport } : {}),
    ...(typeof patch.exercises === "boolean" ? { exercises: patch.exercises } : {}),
  }));
}
// The weekly check: better (milder, or gone when it was mild), same, worse (a bad one stays bad). A broken bone or
// a concussion is only gone when you say it healed.
export function checkInjury(list, id, answer, today) {
  return (list ?? []).flatMap((x) => {
    if (x.id !== id) return [x];
    if (answer === "healed") return [];
    if (answer === "better" && x.level === "mild" && !isBone(x) && kindOf(x) !== "concussion") return [];
    if (answer === "better") return [{ ...x, level: "mild", checked: today, trend: "better" }];
    if (answer === "worse") return [{ ...x, level: "bad", checked: today, trend: "worse" }];
    return [{ ...x, checked: today, trend: "same" }];
  });
}
export const removeInjury = (list, id) => (list ?? []).filter((x) => x.id !== id);
// When it happened, from the add sheet: today, yesterday, a few days, a week, a few weeks ago.
export const WHEN = { today: 0, yesterday: 1, days: 3, week: 7, weeks: 21 };
export function sinceFor(when, today) {
  const n = WHEN[when] ?? 0;
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
