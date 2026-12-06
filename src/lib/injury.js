// Injuries in Firestore (rules in game/injury.js). Every change rebuilds today's open quests.
import { addInjury, checkInjury, removeInjury } from "../game/injury";
import { todayKey } from "../game/quests";
import { changeAndRebuild } from "./board";

export const saveInjury = (uid, info) => changeAndRebuild(uid, (p) => ({ injuries: addInjury(p.injuries, info, todayKey()) }));
export const answerInjury = (uid, id, answer) => changeAndRebuild(uid, (p) => ({ injuries: checkInjury(p.injuries, id, answer, todayKey()) }));
export const deleteInjury = (uid, id) => changeAndRebuild(uid, (p) => ({ injuries: removeInjury(p.injuries, id) }));
