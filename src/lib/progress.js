// Seeing yourself grow (game/progress.js): the weekly snapshot, and the switches.
// The first time, "where you were a month ago" is rebuilt from the quest log (EXP per attribute), so Past you and
// Then and now work right away instead of after a month.
import { useEffect, useRef } from "react";
import { collection, doc, getDocs, query, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { dayNum } from "../game/skills";
import { todayKey } from "../game/quests";
import { snapDue, snapFromLog, snapOf, withSnap } from "../game/progress";

const keyOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

export async function snapIfDue(uid, player) {
  const date = todayKey();
  if (!uid || !player || !snapDue(player, date)) return false;
  let snaps = player.snaps ?? [];
  if (!snaps.length) {
    // Rebuild a month ago (or the day before your first training day, if that's later).
    const first = Math.min(...Object.values(player.skills ?? {}).flatMap((e) => e?.days ?? []), Infinity);
    const from = keyOf(Math.max(dayNum(date) - 30, Number.isFinite(first) ? first - 1 : dayNum(date)));
    if (from < date) {
      try {
        const log = (await getDocs(query(collection(db, "players", uid, "log"), where("date", ">", from)))).docs.map((d) => d.data());
        snaps = withSnap(snaps, snapFromLog(player, log, from));
      } catch {
        // No log access: the first snapshot is just today's.
      }
    }
  }
  snaps = withSnap(snaps, snapOf(player, date));
  await setDoc(doc(db, "players", uid), { snaps }, { merge: true });
  return true;
}

// Shell: once a day, when a week has passed since the last snapshot.
export function useProgressSnap(uid, player) {
  const live = useRef(player);
  live.current = player;
  const tried = useRef(null);
  const date = todayKey();
  const due = !!player && snapDue(player, date);
  useEffect(() => {
    if (!uid || !due || tried.current === date) return;
    tried.current = date;
    snapIfDue(uid, live.current).catch(() => { tried.current = null; });
  }, [uid, due, date]);
}

// Switches: { ghost, thenNow, fx, collection: "shadow" | "stars" | "trophies" | "off" }.
export const setProgress = (uid, patch) => setDoc(doc(db, "players", uid), { progress: patch }, { merge: true });
