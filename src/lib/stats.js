// Anonymous weekly counts (game/adapt.js level 2), only when the player turned it on: per skill, quests on the
// board and quests done, added to stats/w-<Monday> for everyone together. No uid, no text, no Screen Time.
import { useEffect, useState } from "react";
import { deleteField, doc, getDoc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";

const CAP = 50; // per skill per week, so one player can't tip the numbers

export async function sendWeek(uid, week) {
  if (!week?.key || !week.s) return;
  const ref = doc(db, "stats", `w-${week.key}`);
  await runTransaction(db, async (tx) => {
    const cur = (await tx.get(ref)).data() ?? { n: 0, s: {} };
    const s = { ...(cur.s ?? {}) };
    for (const [skill, [o, d]] of Object.entries(week.s)) {
      const x = s[skill] ?? { o: 0, d: 0, p: 0 };
      const oo = Math.min(CAP, Math.max(0, o | 0));
      s[skill] = { o: x.o + oo, d: x.d + Math.min(oo, Math.max(0, d | 0)), p: x.p + 1 };
    }
    tx.set(ref, { n: (cur.n ?? 0) + 1, s });
  });
  // Sent: the week is cleared from the player (it was only kept to be sent).
  await setDoc(doc(db, "players", uid), { statsWeek: deleteField(), statsSent: week.key, updatedAt: serverTimestamp() }, { merge: true });
}

export const setShareStats = (uid, on) => setDoc(doc(db, "players", uid), { shareStats: !!on, ...(on ? {} : { statsWeek: deleteField() }), updatedAt: serverTimestamp() }, { merge: true });

// Everyone's counts for a week (read once).
export function useCrowd(weekKey) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!weekKey) return undefined;
    let alive = true;
    getDoc(doc(db, "stats", `w-${weekKey}`)).then((s) => { if (alive) setData(s.data() ?? null); }).catch(() => {});
    return () => { alive = false; };
  }, [weekKey]);
  return data;
}
