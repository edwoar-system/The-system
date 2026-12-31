// Your year in squares (game/pixels.js): reads the quest log live and keeps the finished days in players.pixels,
// so only the last few days are read again. Nothing is written from an offline (cached) answer.
import { useEffect, useRef, useState } from "react";
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { addDays, countByDay, doneOn, mergeDays, toStore } from "../game/pixels";

export function useYearPixels(uid, cache, today) {
  const [days, setDays] = useState(cache?.days ?? null);
  const stored = useRef(cache);
  useEffect(() => { stored.current = cache; }, [cache]);
  const upTo = cache?.upTo ?? null;
  useEffect(() => {
    if (!uid) return undefined;
    // Read from a day before the last one written down: that covers "I did this yesterday" and undo.
    const from = upTo ? addDays(upTo, -1) : null;
    const log = collection(db, "players", uid, "log");
    return onSnapshot(from ? query(log, where("date", ">=", from)) : log, { includeMetadataChanges: true }, (snap) => {
      const next = mergeDays(stored.current?.days, countByDay(snap.docs.map((d) => d.data())), from, today);
      setDays(next);
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const write = toStore(stored.current, next, today);
      // updateDoc, so it replaces the field whole and can never create a player doc (a deleted account stays gone).
      if (write) updateDoc(doc(db, "players", uid), { pixels: write }).catch(() => {});
    }, () => setDays(stored.current?.days ?? {}));
  }, [uid, upTo, today]);
  return days;
}

// What you did on one day, in order ([{ title, at }] from the quest log; null while loading), for the tapped square.
export function useDay(uid, date, version) {
  const [state, setState] = useState({ date: null, list: null });
  useEffect(() => {
    if (!uid || !date) return undefined;
    let alive = true;
    getDocs(query(collection(db, "players", uid, "log"), where("date", "==", date)))
      .then((snap) => {
        const list = doneOn(snap.docs.map((d) => d.data())).sort((a, b) => (a.at?.seconds ?? 0) - (b.at?.seconds ?? 0));
        if (alive) setState({ date, list: list.filter((e) => e.title).map((e) => ({ title: e.title, at: e.at ?? null })) });
      })
      .catch(() => { if (alive) setState({ date, list: [] }); });
    return () => { alive = false; };
  }, [uid, date, version]);
  return state.date === date ? state.list : null;
}
