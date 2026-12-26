// Days in a row (game/inarow.js) in Firestore: players.rows. Finishing pays once.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { addRow, extendRow, restartRow, rowReward, rowState, stopRow, tickRow, untickRow, winRow } from "../game/inarow";
import { todayKey } from "../game/quests";
import { levelFromXp } from "../game/economy";
import { leaveTogether } from "./together";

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
// A tick from the widget, the Lock Screen or the Action button, on the day it was tapped (applied when the app opens).
// No id = the first row not done that day.
export const tickRowOn = (uid, id, date) => change(uid, (p) => {
  const on = (p.rows ?? []).filter((r) => r.status === "on" && r.start <= date && date <= todayKey());
  const row = on.find((r) => r.id === id) ?? (!id || id === "next" ? on.find((r) => !(r.done ?? []).includes(date)) : null);
  return row ? { rows: tickRow(p.rows, row.id, date) } : null;
});
export const untickRowToday = (uid, id) => change(uid, (p) => ({ rows: untickRow(p.rows, id, todayKey()) }));
export const restartRowToday = (uid, id) => change(uid, (p) => ({ rows: restartRow(p.rows, id, todayKey(), p) }));
// Stopping a row you do together also takes you out of the shared one (lib/together.js).
export async function stopRowNow(uid, id) {
  let together = null;
  await change(uid, (p) => { together = (p.rows ?? []).find((r) => r.id === id)?.together ?? null; return { rows: stopRow(p.rows, id) }; });
  if (together) await leaveTogether(uid, together).catch(() => {});
}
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
