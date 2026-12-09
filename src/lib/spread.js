// Spread it out (game/spread.js): save the plan, and finish rounds and blocks. A finished round or block is logged
// like "I did something" (did:<skill>:train:<min>, with the reps as one set), so it pays and counts in the day review.
import { doc, runTransaction } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest } from "./day";
import { didId } from "../game/didit";
import { exSaved, setsMinutes, setsMuscles } from "../game/routines";
import { finishBlock, finishRound, roundAmounts } from "../game/spread";
import { t } from "../i18n";

const ref = (uid) => doc(db, "players", uid);

export function saveSpread(uid, plan) {
  return runTransaction(db, async (tx) => {
    tx.update(ref(uid), { spread: plan });
  });
}
export const stopSpread = (uid) => runTransaction(db, async (tx) => { tx.update(ref(uid), { spread: null }); });

// Finish round i: what it asks now (what's left split over the rounds still to do), or your own numbers.
export async function doRound(uid, s, i, amounts = roundAmounts(s, i)) {
  const next = finishRound(s, i, amounts);
  await runTransaction(db, async (tx) => {
    const cur = (await tx.get(ref(uid))).data()?.spread;
    if (!cur || cur.start !== s.start || cur.rounds?.[i]?.done) return;
    tx.update(ref(uid), { spread: { ...cur, ...finishRound(cur, i, amounts) } });
  });
  // One logged session per skill (push-ups and pull-ups are two skills).
  const bySkill = {};
  for (const x of s.items) {
    const n = amounts[x.id];
    if (x.kind !== "ex" || !n) continue;
    (bySkill[x.skill] ??= {})[x.ex] = n;
  }
  for (const [skill, ex] of Object.entries(bySkill)) {
    const sets = Object.fromEntries(Object.entries(ex).map(([id, n]) => [id, { sets: 1, reps: n }]));
    const minutes = setsMinutes(sets);
    const logged = Object.fromEntries(Object.entries(sets).map(([id, v]) => [id, exSaved(v)]));
    await completeQuest(uid, didId(skill, "train", minutes), "did", null, { ex: logged, note: t.spread.roundN.split("{n}").join(String(i + 1)), gym: { muscles: setsMuscles(Object.fromEntries(Object.keys(ex).map((id) => [id, 1]))), minutes } }).catch(() => {});
  }
  return next;
}

export async function doBlock(uid, s, i) {
  const b = s.blocks[i];
  const item = s.items.find((x) => x.id === b.item);
  await runTransaction(db, async (tx) => {
    const cur = (await tx.get(ref(uid))).data()?.spread;
    if (!cur || cur.start !== s.start || cur.blocks?.[i]?.done) return;
    tx.update(ref(uid), { spread: { ...cur, ...finishBlock(cur, i) } });
  });
  if (item?.skill) await completeQuest(uid, didId(item.skill, "train", b.minutes), "did", null, { note: item.name }).catch(() => {});
}
