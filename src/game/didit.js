// "I did something": log what you actually did, even without a quest. Three levels, so 5 minutes of playing
// around on your hands and an hour to your limit both count, just not the same. Pure rules; the sheet is
// components/DidIt.js and the write is completeQuest(…, "did") in lib/day.js.
import { skillById } from "./guild";
import { activityById } from "./activities";
import { goalSkills } from "./goals";
import { interestSkills } from "./profile";

// play: no minimum, keeps the skill fresh (no rank session). train: a real session. push: to your limit.
export const DID_LEVELS = {
  play: { difficulty: "easy", minutes: [1, 5, 10, 20], def: 5, session: false },
  train: { difficulty: "normal", minutes: [15, 30, 45, 60], def: 30, session: true },
  push: { difficulty: "hard", minutes: [10, 20, 30, 60, 90], def: 30, session: true },
  // Hardest ever: past your limit, the most intense session you've had. Once a week at most (players.limitLog).
  max: { difficulty: "extreme", minutes: [20, 30, 60, 90, 120], def: 60, session: true },
};
export const DID_ORDER = ["play", "train", "push", "max"];
export const MAX_EVERY_DAYS = 7;
const dayMs = 86400000;
// When "Hardest ever" can be logged again: null = now. Dates are "YYYY-MM-DD".
export function maxNextDate(player, today) {
  const last = (player?.limitLog ?? []).map((x) => x.date).filter(Boolean).sort().at(-1);
  if (!last) return null;
  const next = new Date(Date.parse(`${last}T12:00:00Z`) + MAX_EVERY_DAYS * dayMs).toISOString().slice(0, 10);
  return next > today ? next : null;
}

// act: an everyday activity from game/activities.js ("Did the dishes"), which names the entry; the skill still counts.
export const didId = (skill, level, minutes, act = null) => `did:${skill}:${level}:${minutes}${act ? `:${act}` : ""}`;
export function didQuest(id) {
  const [, skill, level, m, actId] = String(id).split(":");
  const act = actId && activityById[actId]?.skill === skill ? activityById[actId] : null;
  const s = skillById[skill];
  const L = DID_LEVELS[level];
  const minutes = Math.max(1, Math.min(240, Number(m) || 0));
  if (!s || !L || !minutes) return null;
  return { id, skill, stat: s.stat, type: s.type ?? skill, difficulty: L.difficulty, minutes, did: level, title: act ? act.name : s.name, ...(act ? { act: act.id } : {}), how: "", own: true };
}

// The skills to offer first: goal skills, then the ones you ticked, most recently done first.
export function didSkills(player) {
  const goal = goalSkills(player?.profile);
  const liked = interestSkills(player?.profile);
  const last = player?.lastDoneBySkill ?? {};
  const all = [...new Set([...goal, ...liked])].filter((id) => skillById[id]);
  return all.sort((a, b) => (goal.has(b) - goal.has(a)) || String(last[b] ?? "").localeCompare(String(last[a] ?? "")));
}

// An open quest on today's board for this skill: logging a real session there ticks that quest instead.
export function openQuestFor(day, skill, getQuest) {
  const slots = [
    ...(day?.mains ?? []).map((x) => [x, "main"]),
    ...(day?.guild ?? []).map((x) => [x, "guild"]),
    ...(day?.side ? [[day.side, "side"]] : []),
  ];
  for (const [x, slot] of slots) {
    // Autopilot work adds up minutes instead (the day check finishes it, game/dayCheck.js).
    if (x.done || x.id.startsWith("ap:")) continue;
    const q = getQuest(x.id);
    if (q?.skill === skill) return { id: x.id, slot, title: q.title };
  }
  return null;
}

// What you did is about as long as that quest: logging it ticks the quest itself. An hour on a 20-minute quest is
// logged as the hour it was; the day check then ticks the quest (game/dayCheck.js).
export const sameSize = (q, minutes) => minutes >= (q?.minutes ?? 0) * 0.8 && minutes <= Math.max(5, (q?.minutes ?? 0) * 1.25);

// An extra hard session stands in for a main quest: "pushed my limit" for 30+ minutes, or a training of an hour or
// more, can count as one open main quest a day (it already paid its coins; the main counts as done, so the
// all-clear and the streak work). Not the phone-free hour, not a "never miss twice" comeback.
export const STAND_IN_MAX = 1; // a day
export const standInOk = (d) => !!d && !d.stood && !d.penalty && (d.level === "max" && (d.minutes ?? 0) >= 20) || ((d.level === "push" && (d.minutes ?? 0) >= 30) || (d.level === "train" && (d.minutes ?? 0) >= 60));
// The sessions today that could stand in (with their place in day.did), if today's stand-in is still free.
export function standInChoices(day) {
  if ((day?.standIns ?? 0) >= STAND_IN_MAX) return [];
  return (day?.did ?? []).map((d, i) => ({ ...d, i })).filter(standInOk);
}
// Mains a session can stand in for: not the phone-free hour, a comeback, a program session, a duty, a challenge
// item, rehab, or a plan of your own (those are their own promise).
export const standInFor = (id) => !!id && id !== "nophone" && !/^(cb|p|d|ch|chs|rh|pl|ap):/.test(id);
export const standInMains = (day) => (day?.mains ?? []).filter((m) => !m.done && standInFor(m.id));

// Something you did that isn't in the list ("visited grandma"): your own words name the entry, and you pick
// what it counts for, from these (plus your own skills).
export const OWN_TEXT_MAX = 60;
export const cleanOwn = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, OWN_TEXT_MAX);
export const OWN_SKILLS = ["reachout", "kindness", "helphome", "chores", "outside", "walk", "crafts", "music", "reading", "study", "docu", "plan", "volunteer", "cook"];
