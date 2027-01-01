// The questions about your year (game/lookBack.js): one document per year, players/{uid}/years/look{YYYY} =
// { year, answers: { moment: "…" } }. Every answer is saved on its own, so stopping halfway loses nothing.
import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";

const ref = (uid, year) => doc(db, "players", uid, "years", `look${year}`);

export const saveLook = (uid, year, id, text) => setDoc(ref(uid, year), { year, answers: { [id]: String(text ?? "").trim().slice(0, 1500) }, at: serverTimestamp() }, { merge: true });

// { answers, before } (before = what you hoped for this year, a year ago), or null while loading or when it can't be read.
export function useLook(uid, year) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!uid || !year) return undefined;
    let alive = true;
    Promise.all([getDoc(ref(uid, year)), getDoc(ref(uid, year - 1))]).then(([a, b]) => {
      if (alive) setState({ year, answers: a.data()?.answers ?? {}, before: b.data()?.answers?.wish ?? "" });
    }).catch(() => {});
    return () => { alive = false; };
  }, [uid, year]);
  const put = (id, text) => setState((s) => (s ? { ...s, answers: { ...s.answers, [id]: text } } : s));
  return { look: state?.year === year ? state : null, put };
}
