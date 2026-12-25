// Grows with you (game/reveal.js): the NEW cards, your own switches and the mode.
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { REVEAL_MODES, featureById } from "../game/reveal";

const ref = (uid) => doc(db, "players", uid);

// Got it: this NEW card was shown.
export const markSeen = (uid, player, id) =>
  setDoc(ref(uid), { seenNew: [...new Set([...(player?.seenNew ?? []), id])].slice(-60), updatedAt: serverTimestamp() }, { merge: true });

// Your own switch for one feature: on, off, or back to "when it comes" (null).
export const setShow = (uid, player, id, on) => {
  if (!featureById[id]) return Promise.resolve();
  const shows = { ...(player?.shows ?? {}) };
  if (on === null) delete shows[id]; else shows[id] = !!on;
  const seen = on === false ? [...new Set([...(player?.seenNew ?? []), id])] : player?.seenNew ?? [];
  return setDoc(ref(uid), { shows, seenNew: seen, updatedAt: serverTimestamp() }, { merge: true });
};

// Grows with you, or everything at once. Going back to "grow" starts simple again from day 1, keeping your own
// switches; things come back day by day, each with its NEW card.
export const setReveal = (uid, mode) => {
  if (!REVEAL_MODES.includes(mode)) return Promise.resolve();
  return setDoc(ref(uid), { reveal: mode, ...(mode === "grow" ? { playDays: { n: 0, last: null }, seenNew: [] } : {}), updatedAt: serverTimestamp() }, { merge: true });
};
