// "Most important right now" (game/priorities.js): the whole list is saved at once (it's short and ordered).
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { PRIO_MAX } from "../game/priorities";

export async function savePriorities(uid, list) {
  const clean = (list ?? []).slice(0, PRIO_MAX).map((p) => ({ id: p.id, text: String(p.text).slice(0, 60), ...(p.skill ? { skill: p.skill } : {}) }));
  await setDoc(doc(db, "players", uid), { priorities: clean, updatedAt: serverTimestamp() }, { merge: true });
  return clean;
}
