// The day review (game/dayReview.js): claimed once a day. The grade is worked out again here from what's saved,
// so it can't be more than the day was; it stays on the day (day.review) for the rest of the day.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, getQuest } from "./day";
import { boardKey } from "../game/penalty";
import { canReview, dayReview } from "../game/dayReview";
import { levelFromXp } from "../game/economy";

export async function claimReview(uid) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : null;
    if (!day) throw new Error("no-day");
    if (day.review) throw new Error("already");
    if (!canReview(player, day)) throw new Error("early");
    const r = dayReview(player, day, { getQuest: (id) => getQuest(id, player) });
    const xp = (player.xp ?? 0) + r.xp;
    const f = player.feats ?? {};
    tx.set(ref, {
      day: asReplace(player.day, { ...day, review: { score: r.score, grade: r.grade, coins: r.coins, xp: r.xp, at: Date.now() } }),
      coins: (player.coins ?? 0) + r.coins,
      xp, level: levelFromXp(xp).level,
      feats: { ...f, reviews: (f.reviews ?? 0) + 1, ...(r.grade === "S" ? { sDays: (f.sDays ?? 0) + 1 } : {}) },
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return r;
  });
}
