// Skill actions that write to the player document: putting a rank trial on the quest board and taking it off.
// The trial parts themselves are finished as quests (completeQuest with slot "trial"), whether it's on the board or
// not; what you've done stays done (game/skills.js).
import { deleteField, doc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace } from "./day";
import { ladderById } from "../game/ladders";
import { keptParts, skillView, trialAllowed } from "../game/skills";
import { betterResult } from "../game/trials";

// On the board for rank r: the next rank, a higher one (placement) or, when rusty, your own rank again.
export async function startTrial(uid, skillId, r) {
  const ladder = ladderById[skillId];
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    if (!ladder || !trialAllowed(skillView(skillId, player.skills?.[skillId]), r)) throw new Error("bad-trial");
    const old = player.trials?.[skillId];
    tx.set(ref, { trials: { [skillId]: asReplace(old, { rank: r, started: old?.started ?? null, done: keptParts(old, r), board: true }) }, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// Off the board. The parts you've done are kept; with nothing done there's nothing to keep.
export async function stopTrial(uid, skillId) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const old = (await tx.get(ref)).data()?.trials?.[skillId];
    if (!old) return;
    tx.set(ref, { trials: { [skillId]: Object.keys(old.done ?? {}).length ? { board: false } : deleteField() }, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// A test result that wasn't enough for the rank is still your best when it beats the last one (players.maxes).
export function saveBest(uid, player, skillId, need, value) {
  const old = Number(player?.maxes?.[skillId]) || null;
  const better = betterResult(need, old, value);
  if (better === old) return Promise.resolve();
  return setDoc(doc(db, "players", uid), { maxes: { [skillId]: better }, updatedAt: serverTimestamp() }, { merge: true });
}
