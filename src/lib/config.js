// Firestore `config/app` (rules for what's in it: game/config.js): one listener for the whole app, started by the
// Shell once someone is logged in. Quests read the boost synchronously (`boostNow`), screens use the hooks.
import { useEffect, useState } from "react";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { activeBoost, seenWith } from "../game/config";
import { todayKey } from "../game/quests";

let cfg = null;
let unsub = null;
const subs = new Set();
const tell = () => subs.forEach((f) => f(cfg));

export function startConfig() {
  if (unsub) return;
  try {
    unsub = onSnapshot(doc(db, "config", "app"),
      (s) => { cfg = s.exists() ? s.data() : null; tell(); },
      // No rule yet, or logged out: nothing set. Can start again later.
      () => { cfg = null; unsub = null; tell(); });
  } catch { unsub = null; }
}

export const configNow = () => cfg;
export const boostNow = (date = todayKey()) => activeBoost(cfg, date);

export function useAppConfig() {
  const [c, setC] = useState(cfg);
  useEffect(() => {
    startConfig();
    subs.add(setC);
    setC(cfg);
    return () => { subs.delete(setC); };
  }, []);
  return c;
}

export function useBoost(date) {
  const c = useAppConfig();
  return activeBoost(c, date ?? todayKey());
}

export const markNoticeSeen = (uid, seen, id) => updateDoc(doc(db, "players", uid), { noticesSeen: seenWith(seen, id) });
