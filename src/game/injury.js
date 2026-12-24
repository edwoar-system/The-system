// Injuries: something that hurts for weeks (a wrist, a knee, a back), separate from being sick for a few days.
// While one is there, quests that load that part leave the board (game/sick.js `hurts`), and a short, gentle
// mobility quest for it takes their place (`rh:<part>`). Once a week the System asks "Is it better?".
// Gentle only: this is not treatment. Anything that lasts, swells, goes numb or gets worse → a physio or a doctor.
//
// players.injuries = [{ id, part, level: mild | bad, since: "YYYY-MM-DD", note?, checked?: "YYYY-MM-DD", trend? }]
import { BODY_PARTS } from "./sick";

export const INJURY_PARTS = BODY_PARTS; // wrist, elbow, shoulder, neck, back, hip, knee, ankle
export const INJURY_LEVELS = ["mild", "bad"];
export const MAX_INJURIES = 3;
export const CHECK_DAYS = 7; // "Is it better?" once a week
export const PHYSIO_DAYS = 21; // still there after three weeks: see someone (a bad one after one week)

const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);

export const activeInjuries = (player) => (player?.injuries ?? []).filter((x) => x && INJURY_PARTS.includes(x.part));
// How you play while injured (players.injuryMode): "push" keeps the normal board minus what hurts (the default);
// "easy" = at most 2 normal quests besides the mobility, no side quest, and no penalty while it lasts.
export const INJURY_MODES = ["push", "easy"];
export const injuryEasy = (player) => player?.injuryMode === "easy" && activeInjuries(player).length > 0;
export const injuryDays = (inj, today) => daysBetween(inj.since, today) + 1;
export const checkDue = (inj, today) => daysBetween(inj.checked ?? inj.since, today) >= CHECK_DAYS;
export const seeSomeone = (inj, today) => injuryDays(inj, today) > (inj.level === "bad" ? 7 : PHYSIO_DAYS) || inj.trend === "worse";

// Gentle mobility for each part: a few minutes, pain-free range only.
export const REHAB = {
  wrist: ["Wrist circles, 10 each way", "Prayer stretch, light, 20 s", "Tendon glides: fist, flat hand, hook, 5 times", "Open and close your hand slowly, 15 times"],
  elbow: ["Bend and straighten the arm slowly, 15 times", "Turn the palm up and down, 15 times", "Light wrist stretch both ways, 20 s each"],
  shoulder: ["Pendulum swings, arm hanging, 30 s each way", "Wall slides, only as high as it stays pain-free, 10 times", "Shoulder blade squeezes, 10 times"],
  neck: ["Chin tucks, 10 times", "Slow head tilts to each side, 5 each", "Shoulder rolls backwards, 10 times"],
  back: ["Cat-cow on hands and knees, 10 slow rounds", "Knees to chest, 30 s", "Pelvic tilts lying down, 10 times", "A calm 10-minute walk"],
  hip: ["Glute bridges, slow, 10 times", "Half-kneeling hip flexor stretch, 30 s each side", "Figure-4 stretch lying down, 30 s each side"],
  knee: ["Quad squeezes, leg straight, 10 × 5 s", "Straight-leg raises, 10 each side", "Heel slides lying down, 10 times", "Calf stretch against a wall, 30 s"],
  ankle: ["Draw the alphabet with your foot", "Calf raises on both feet, slow, 10 times", "Towel scrunches with your toes, 30 s", "Stand on both feet, eyes closed, 30 s"],
};

// The quest for one part (getQuest resolves `rh:<part>`). `names` = i18n words (t.injury).
export function rehabQuest(id, names = {}) {
  const part = String(id).slice(3);
  if (!REHAB[part]) return null;
  return {
    id, stat: "VIT", type: "mobility", difficulty: "easy", minutes: 8, rehab: part, skill: "stretch",
    title: (names.questTitle ?? "Gentle mobility: {part}").replace("{part}", names.parts?.[part] ?? part),
    how: REHAB[part].join(". ") + ".",
    why: names.questWhy ?? "Moving it gently, without pain, usually helps it heal better than doing nothing. Stop if it hurts more than a little.",
    tiny: REHAB[part][0],
  };
}

// Add, update and remove (pure: return the new list).
export function addInjury(list, { part, level = "mild", note = "" }, today, id = `${Date.now().toString(36)}`) {
  const rest = (list ?? []).filter((x) => x.part !== part);
  return [...rest, { id, part, level: INJURY_LEVELS.includes(level) ? level : "mild", since: today, ...(note ? { note: String(note).slice(0, 120) } : {}) }].slice(-MAX_INJURIES);
}
// The weekly check: better (milder, or gone when it was mild), same, worse (a bad one stays bad).
export function checkInjury(list, id, answer, today) {
  return (list ?? []).flatMap((x) => {
    if (x.id !== id) return [x];
    if (answer === "healed" || (answer === "better" && x.level === "mild")) return [];
    if (answer === "better") return [{ ...x, level: "mild", checked: today, trend: "better" }];
    if (answer === "worse") return [{ ...x, level: "bad", checked: today, trend: "worse" }];
    return [{ ...x, checked: today, trend: "same" }];
  });
}
export const removeInjury = (list, id) => (list ?? []).filter((x) => x.id !== id);
