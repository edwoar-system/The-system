// Ask your friends (asks/{id}): a short note like "I want to start running, any tips?" that your friends
// can answer. Only you and the friends you had when you asked can read it; friends can only add their own answer.
// Rule: firestore.rules `asks`.
import { useEffect, useState } from "react";
import { arrayUnion, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { ASK_DAYS, ASK_MAX, cleanAsk } from "../game/asks";

export async function postAsk(me, myName, friends, text) {
  const body = cleanAsk(text);
  if (!body) throw new Error("empty");
  const to = friends.map((f) => f.uid).filter(Boolean).slice(0, 50);
  if (!to.length) throw new Error("no-friends");
  const ref = doc(collection(db, "asks"));
  await setDoc(ref, { uid: me, name: myName ?? "Player", text: body, to, open: true, answers: [], atMs: Date.now(), at: serverTimestamp() });
  return ref.id;
}
export const answerAsk = (id, me, myName, text) => {
  const body = cleanAsk(text, ASK_MAX);
  if (!body) return Promise.reject(new Error("empty"));
  return updateDoc(doc(db, "asks", id), { answers: arrayUnion({ uid: me, name: myName ?? "Player", text: body, atMs: Date.now() }) });
};
export const closeAsk = (id) => updateDoc(doc(db, "asks", id), { open: false });
export const deleteAsk = (id) => deleteDoc(doc(db, "asks", id));

// Yours and your friends' asks from the last two weeks, newest first.
export function useAsks(uid) {
  const [mine, setMine] = useState(null);
  const [theirs, setTheirs] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!uid) return undefined;
    const since = Date.now() - ASK_DAYS * 86400000;
    const keep = (snap) => snap.docs.map((x) => ({ id: x.id, ...x.data() })).filter((a) => (a.atMs ?? 0) >= since).sort((a, b) => (b.atMs ?? 0) - (a.atMs ?? 0));
    const a = onSnapshot(query(collection(db, "asks"), where("uid", "==", uid)), (s) => { setMine(keep(s)); setError(false); }, () => { setMine([]); setError(true); });
    const b = onSnapshot(query(collection(db, "asks"), where("to", "array-contains", uid)), (s) => setTheirs(keep(s)), () => { setTheirs([]); setError(true); });
    return () => { a(); b(); };
  }, [uid]);
  return { mine, theirs, error };
}
