// "Most important right now": a short list, in order, of what matters most at the moment (an exam week, a race,
// learning Japanese, a person). Not to-dos and not goals for months: the few things this season is about.
// The System leans on it: a priority's skill counts as a goal skill (it comes up more often), the first one gets a
// place on the board every day unless its muscles are tired, and the day review asks about the first one.
// players.priorities = [{ id, text, skill? }]. Pure rules; lib/priorities.js writes, components/Priorities.js shows.
import { skillById } from "./guild";

export const PRIO_MAX = 5;
export const PRIO_TEXT_MAX = 60;
export const PRIO_TEXT_MIN = 2;

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const prioList = (player) => (Array.isArray(player?.priorities) ? player.priorities : []).filter((p) => p && String(p.text ?? "").trim());

export function cleanPrio({ text, skill = null } = {}) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, PRIO_TEXT_MAX);
  if (t.length < PRIO_TEXT_MIN) return null;
  return { id: newId(), text: t, ...(skill && skillById[skill] ? { skill } : {}) };
}
export function addPrio(list, item) {
  const p = cleanPrio(item);
  if (!p || list.length >= PRIO_MAX) return list;
  return [...list, p];
}
export const removePrio = (list, id) => list.filter((p) => p.id !== id);
// Move one place up (dir -1) or down (+1).
export function movePrio(list, id, dir) {
  const i = list.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// The skills of your priorities, first one first (no doubles).
export const prioSkills = (player) => [...new Set(prioList(player).map((p) => p.skill).filter((s) => s && skillById[s]))];

// The first priority's skill on today's board: if no main quest is for it yet, it takes the place of a main of
// the same kind (stat), else of the last ordinary main. Never in place of a program, gym day, duty or comeback.
// mains: quest ids; questFor(skill) → a guild quest id for that skill or null; getQuest(id) → quest.
export function withTopPriority(mains, player, questFor, getQuest, tiredHit = () => false) {
  const top = prioList(player)[0];
  if (!top?.skill || !skillById[top.skill]) return mains;
  if (mains.some((id) => getQuest(id)?.skill === top.skill)) return mains;
  const id = questFor(top.skill);
  const q = id ? getQuest(id) : null;
  if (!q || tiredHit(q)) return mains;
  const ordinary = (x) => !/^(p|gs|d|cb|ch|chs|rh|pl):/.test(x) && x !== "nophone";
  const same = mains.findIndex((x) => ordinary(x) && getQuest(x)?.stat === q.stat);
  let last = -1;
  mains.forEach((x, k) => { if (ordinary(x)) last = k; });
  const at = same >= 0 ? same : last;
  if (at < 0) return mains;
  return mains.map((x, k) => (k === at ? id : x));
}

// Did today move the first priority forward? A done quest or a logged session of its skill.
export function topMoved(player, day, getQuest) {
  const top = prioList(player)[0];
  if (!top?.skill) return null; // no skill linked: we can't tell
  const done = [...(day?.mains ?? []), ...(day?.guild ?? []), ...(day?.side ? [day.side] : [])].filter((x) => x.done).map((x) => getQuest(x.id)?.skill);
  const did = (day?.did ?? []).map((d) => d.skill);
  return [...done, ...did].includes(top.skill);
}
