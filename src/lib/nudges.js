// The commute tap and the come-back ask (game/nudges.js).
import { doc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest } from "./day";
import { setSide } from "./week";
import { didId } from "../game/didit";
import { dayNum } from "../game/skills";
import { boardKey } from "../game/penalty";

const ref = (uid) => doc(db, "players", uid);

export async function logCommute(uid, c, note) {
  await runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    if (p.day?.date !== boardKey(p) || p.day?.commute) throw new Error("done");
    tx.update(ref(uid), { "day.commute": true, updatedAt: serverTimestamp() });
  });
  return completeQuest(uid, didId(c.skill, "train", c.minutes), "did", null, { note });
}

// answer: "yes" (today's side quest), "later" (a week), "no" (two months)
export async function answerLapse(uid, skill, answer) {
  const until = dayNum() + (answer === "no" ? 60 : 7);
  await updateDoc(ref(uid), { [`lapse.${skill}`]: until, updatedAt: serverTimestamp() });
  if (answer === "yes") await setSide(uid, `g:${skill}`);
}
