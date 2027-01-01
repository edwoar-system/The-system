// First quests in Firestore: pays 5 coins for each cleared step; when all are cleared, today's real board is built.
import { doc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, getQuest, newDay } from "./day";
import { FIRST_COINS, firstAllCleared, firstToPay } from "../game/firstQuests";
import { dayTimes } from "../game/profile";

const ref = (uid) => doc(db, "players", uid);

// Started in the evening: only what still fits tonight. Three quests due at midnight, half an hour before bed, made for a
// first day you could only miss. Tomorrow's board is a whole one.
export function fitTonight(day, player, now = new Date()) {
  const { bed } = dayTimes(player?.profile, now.getTime());
  const left = Math.min(24, bed < 12 ? 24 : bed) - (now.getHours() + now.getMinutes() / 60);
  const n = left < 1.5 ? 1 : left < 3 ? 2 : day.mains.length;
  if (day.mains.length <= n) return day;
  const mins = (m) => getQuest(m.id, player)?.minutes ?? 0;
  const keep = [...day.mains].sort((a, b) => mins(a) - mins(b)).slice(0, n);
  return { ...Object.fromEntries(Object.entries(day).filter(([k]) => k !== "side")), mains: day.mains.filter((m) => keep.includes(m)), rules: [...(day.rules ?? []), { id: "late", n }] };
}

// Pays what's cleared and not paid yet. Returns { paid: [ids], coins, allDone } or null.
export function claimFirst(uid) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data();
    if (!p || p.firstDone) return null;
    const ids = firstToPay(p);
    if (!ids.length) return null;
    const firstPaid = { ...(p.firstPaid ?? {}), ...Object.fromEntries(ids.map((id) => [id, true])) };
    const coins = ids.length * FIRST_COINS;
    const next = { ...p, firstPaid, coins: (p.coins ?? 0) + coins, firstDone: firstAllCleared(p) };
    // All cleared: today's board is built now, from the answers.
    tx.set(ref(uid), { firstPaid, coins: next.coins, ...(next.firstDone ? { firstDone: true, day: asReplace(p.day, { ...fitTonight(newDay(next, uid), next), first: true }) } : {}), updatedAt: serverTimestamp() }, { merge: true });
    return { paid: ids, coins, allDone: next.firstDone };
  });
}

// "Not for me" on a step that allows it (busy times, maxes).
export const skipFirst = (uid, id) => setDoc(ref(uid), { firstSkip: { [id]: true }, updatedAt: serverTimestamp() }, { merge: true });
