// Challenges in Firestore (rules in game/challenges.js). Starting or stopping one rebuilds today's open quests.
import { deleteField } from "firebase/firestore";
import { daysDone, rescale, startChallenge } from "../game/challenges";
import { todayKey } from "../game/quests";
import { changeAndRebuild } from "./board";
import { t } from "../i18n";

// Keep a short record of finished or stopped ones (last 10).
const logged = (p) => (p.challenge ? [...(p.challengeLog ?? []), { id: p.challenge.id, name: p.challenge.name, start: p.challenge.start, days: p.challenge.days, done: daysDone(p.challenge) }].slice(-10) : p.challengeLog ?? []);

export const beginChallenge = (uid, def) => changeAndRebuild(uid, (p) => ({ challenge: startChallenge(def, todayKey(), t.challenge), challengeLog: logged(p) }));
export const stopChallenge = (uid) => changeAndRebuild(uid, (p) => (p.challenge ? { challenge: deleteField(), challengeLog: logged(p), view: { challenge: null, challengeLog: logged(p) } } : null));
// Too easy / too hard: every amount scales from the next quest on (today's open ones too).
export const tuneChallenge = (uid, harder) => changeAndRebuild(uid, (p) => (p.challenge ? { challenge: rescale(p.challenge, harder) } : null));
