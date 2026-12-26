// Days in a row (game/inarow.js) in Firestore: players.rows. Finishing pays once.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { addRow, extendRow, restartRow, rowReward, rowState, stopRow, tickRow, untickRow, winRow } from "../game/inarow";
import { todayKey } from "../game/quests";
import { levelFromXp } from "../game/economy";

const ref = (uid) => doc(db, "players", uid);
function change(uid, fn) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const out = fn(p);
    if (out) tx.set(ref(uid), { ...out, updatedAt: serverTimestamp() }, { merge: true });
    return out;
  });
}
export const startRow = (uid, item) => change(uid, (p) => ({ rows: addRow(p.rows, item, todayKey()) }));
export const tickRowToday = (uid, id) => change(uid, (p) => ({ rows: tickRow(p.rows, id, todayKey()) }));
export const untickRowToday = (uid, id) => change(uid, (p) => ({ rows: untickRow(p.rows, id, todayKey()) }));
export const restartRowToday = (uid, id) => change(uid, (p) => ({ rows: restartRow(p.rows, id, todayKey(), p) }));
export const stopRowNow = (uid, id) => change(uid, (p) => ({ rows: stopRow(p.rows, id) }));
export const keepGoing = (uid, id) => change(uid, (p) => ({ rows: extendRow(p.rows, id) }));
// The row is done: coins and EXP once, a feat for titles.
export function claimRow(uid, id) {
  return change(uid, (p) => {
    const row = (p.rows ?? []).find((r) => r.id === id);
    if (!row || row.status !== "on" || !rowState(row, todayKey(), p).won) return null;
    const { coins, xp } = rowReward(row.days);
    const total = (p.xp ?? 0) + xp;
    return {
      rows: winRow(p.rows, id, todayKey()),
      coins: (p.coins ?? 0) + coins, xp: total, level: levelFromXp(total).level,
      feats: { ...(p.feats ?? {}), rows: (p.feats?.rows ?? 0) + 1, rowDays: Math.max(p.feats?.rowDays ?? 0, row.days) },
    };
  });
}
