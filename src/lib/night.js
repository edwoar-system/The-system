// Wind down writes: saying goodnight (also kept in that night's record), and taking it back.
import { deleteField, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { morningOf } from "../game/alarms";

export function goToSleep(uid) {
  const bed = Date.now();
  return setDoc(doc(db, "players", uid), { night: { bed }, nights: { [morningOf(bed)]: { bed } }, updatedAt: serverTimestamp() }, { merge: true });
}
export function notSleeping(uid, bed) {
  const patch = { night: deleteField(), updatedAt: serverTimestamp() };
  if (bed) patch[`nights.${morningOf(bed)}.bed`] = deleteField();
  return updateDoc(doc(db, "players", uid), patch);
}
