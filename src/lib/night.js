// Wind down writes: saying goodnight, and taking it back.
import { deleteField, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

export const goToSleep = (uid) => setDoc(doc(db, "players", uid), { night: { bed: Date.now() }, updatedAt: serverTimestamp() }, { merge: true });
export const notSleeping = (uid) => updateDoc(doc(db, "players", uid), { night: deleteField(), updatedAt: serverTimestamp() });
