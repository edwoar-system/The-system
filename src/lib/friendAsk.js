// Ask a friend to open your apps (rules: game/friendAsk.js; Firestore rule `unlockAsks` in firestore.rules).
// The request lives in unlockAsks/{id}; its id is a long random key, so the link works as the invite.
import { useEffect, useState } from "react";
import { Timestamp, collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { auth, db } from "./firebase";
import { ASK_TTL_MIN, NAME_MAX, cleanReason, givenMinutes } from "../game/friendAsk";

// The website (the live one; the test site links to itself), so friends without the app can answer.
const SITE = process.env.EXPO_PUBLIC_STAGE === "test" ? "https://edwoar-system.github.io/The-system/test" : "https://edwoar-system.github.io/The-system";
export const askLink = (id) => `${SITE}/ok/${id}`;

// Send it: to your friends in the app (`to`) and to anyone you share the link with. Returns the id.
export async function sendUnlockAsk(uid, { name, apps, reason, minutes, photo = null, to = [] }) {
  const text = cleanReason(reason);
  if (!text) throw new Error("empty");
  const ref = doc(collection(db, "unlockAsks"));
  const now = Date.now();
  await setDoc(ref, {
    uid, name: cleanReason(name || "Player", NAME_MAX), apps: cleanReason(apps, 80), reason: text,
    minutes: Math.max(1, Math.min(60, Math.round(minutes))), to: to.filter(Boolean).slice(0, 20), link: true,
    status: "open", atMs: now, expiresMs: now + ASK_TTL_MIN * 60000, at: serverTimestamp(),
    // A week on, a Firestore TTL policy (Blaze plan) deletes the ask and its photo; the link then says it's gone.
    expireAt: Timestamp.fromMillis(now + 7 * 86400000),
    ...(photo ? { photo } : {}),
  });
  // On your own doc, so the unlock screen finds it again after you leave.
  await setDoc(doc(db, "players", uid), { blocking: { asking: { id: ref.id, atMs: now } } }, { merge: true });
  return ref.id;
}

export const cancelUnlockAsk = (uid, id) => Promise.all([
  updateDoc(doc(db, "unlockAsks", id), { status: "cancelled" }).catch(() => null),
  setDoc(doc(db, "players", uid), { blocking: { asking: null } }, { merge: true }),
]);

// A friend's answer (signed in, or anyone with the link). yes = open it for `minutes` (at most what was asked).
export function answerUnlockAsk(id, ask, { yes, text, minutes, name }) {
  const me = auth.currentUser?.uid ?? null;
  return updateDoc(doc(db, "unlockAsks", id), {
    status: yes ? "yes" : "no",
    answer: { by: me ?? "link", name: cleanReason(name, NAME_MAX) || "A friend", text: cleanReason(text), minutes: yes ? Math.max(1, givenMinutes(ask.minutes, minutes)) : 0, atMs: Date.now() },
  });
}

// One request, live (the asker waiting, or the page a friend opened).
export function useUnlockAsk(id) {
  const [ask, setAsk] = useState(undefined); // undefined = loading, null = not there / not allowed
  useEffect(() => {
    if (!id) { setAsk(null); return undefined; }
    return onSnapshot(doc(db, "unlockAsks", id), (s) => setAsk(s.exists() ? { id: s.id, ...s.data() } : null), () => setAsk(null));
  }, [id]);
  return ask;
}

// Requests your friends sent you in the app (open ones, newest first).
export function useAsksToMe(uid) {
  const [list, setList] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, "unlockAsks"), where("to", "array-contains", uid)),
      (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => a.status === "open" && (a.expiresMs ?? 0) > Date.now()).sort((a, b) => (b.atMs ?? 0) - (a.atMs ?? 0))),
      () => setList([]));
  }, [uid]);
  return list;
}
