// Morning path progress and your own pasted lessons (game/philo/path.js).
// players.philoPath = { done: [lesson ids], answers: { [id]: text } }; own lessons in players/{uid}/philoOwn/{id}.
import { useEffect, useState } from "react";
import { addDoc, arrayUnion, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest } from "./day";
import { didId } from "../game/didit";
import { todayKey } from "../game/quests";

// Finishing a lesson = a philosophy session (its reading time, 5–20 min) with your answer as the note.
export async function finishPath(uid, id, answer, minutes, label) {
  const note = `${label}: ${String(answer ?? "").trim()}`.slice(0, 80);
  const min = Math.max(5, Math.min(20, Math.round(minutes ?? 5)));
  const r = await completeQuest(uid, didId("philosophy", "train", min), "did", null, { note });
  await setDoc(doc(db, "players", uid), {
    philoPath: { done: arrayUnion(id), answers: { [id]: String(answer ?? "").trim().slice(0, 1000) } },
    philoSeen: todayKey(), updatedAt: serverTimestamp(),
  }, { merge: true });
  return r;
}

export function useOwnLessons(uid) {
  const [list, setList] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(collection(db, "players", uid, "philoOwn"),
      (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.atMs ?? 0) - (b.atMs ?? 0))),
      () => setList([]));
  }, [uid]);
  return list;
}
export const saveOwnLesson = (uid, title, text) => addDoc(collection(db, "players", uid, "philoOwn"), {
  title: String(title ?? "").trim().slice(0, 120), text: String(text ?? "").slice(0, 60000), atMs: Date.now(), at: serverTimestamp(),
});
export const deleteOwnLesson = (uid, id) => deleteDoc(doc(db, "players", uid, "philoOwn", id));
