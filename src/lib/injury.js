// Injuries in Firestore (rules in game/injury.js). Every change rebuilds today's open quests.
import { INJURY_MODES, addInjury, checkInjury, patchInjury, removeInjury } from "../game/injury";
import { todayKey } from "../game/quests";
import { changeAndRebuild } from "./board";

export const saveInjury = (uid, info) => changeAndRebuild(uid, (p) => ({ injuries: addInjury(p.injuries, info, todayKey()), ...(INJURY_MODES.includes(info.mode) ? { injuryMode: info.mode } : {}) }));
// Push on (normal board minus what hurts) or take it easy (small board, no penalty) while injured.
export const setInjuryMode = (uid, mode) => changeAndRebuild(uid, () => ({ injuryMode: INJURY_MODES.includes(mode) ? mode : "push" }));
export const answerInjury = (uid, id, answer) => changeAndRebuild(uid, (p) => ({ injuries: checkInjury(p.injuries, id, answer, todayKey()) }));
export const deleteInjury = (uid, id) => changeAndRebuild(uid, (p) => ({ injuries: removeInjury(p.injuries, id) }));
// Change what the doctor said about sport, or whether you got exercises (rebuilds today's open quests).
export const editInjury = (uid, id, patch) => changeAndRebuild(uid, (p) => ({ injuries: patchInjury(p.injuries, id, patch) }));

// "Sick or injured" opened from outside the board (a link thesystem://do/injury or /sick): the quest board listens.
const openers = new Set();
export const onOpenHurt = (fn) => { openers.add(fn); return () => openers.delete(fn); };
export const openHurt = (what = "sick") => openers.forEach((fn) => fn(what));
