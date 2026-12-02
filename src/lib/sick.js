// Sick mode in Firestore (rules in game/sick.js). Marking sick or better also rebuilds today's open quests:
// done ones stay, the rest becomes the sick (or easier "back") board.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, newDay } from "./day";
import { endSick, keepStreak, startSick } from "../game/sick";
import { todayKey } from "../game/quests";

const ref = (uid) => doc(db, "players", uid);

function rebuild(player, next, uid) {
  const today = todayKey();
  const p2 = { ...player, ...next };
  const fresh = newDay(p2, uid);
  const day = player.day?.date === today ? player.day : null;
  if (!day) return { day: asReplace(player.day, fresh) };
  const done = day.mains.filter((m) => m.done);
  const doneIds = new Set(done.map((m) => m.id));
  const mains = [...done, ...fresh.mains.filter((m) => !doneIds.has(m.id))];
  const { side, sick, ...rest } = day;
  return { day: asReplace(player.day, { ...rest, mains, guild: fresh.guild, programs: fresh.programs, ...(fresh.side && !next.sick ? { side: side ?? fresh.side } : {}), ...(fresh.sick ? { sick: true } : {}) }) };
}

export function markSick(uid, info) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref(uid))).data() ?? {};
    const today = todayKey();
    const next = { ...startSick(player, info, today), ...(keepStreak(player, today) ?? {}) };
    tx.set(ref(uid), { ...next, ...rebuild(player, next, uid), updatedAt: serverTimestamp() }, { merge: true });
  });
}

export function markBetter(uid) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref(uid))).data() ?? {};
    const today = todayKey();
    const end = endSick(player, today);
    if (!end) return;
    const next = { ...end, ...(keepStreak(player, today) ?? {}) };
    tx.set(ref(uid), { ...next, ...rebuild(player, next, uid), updatedAt: serverTimestamp() }, { merge: true });
  });
}

// "Still sick" on the morning card: hide it for today.
export const stillSick = (uid) => runTransaction(db, async (tx) => {
  tx.set(ref(uid), { sickChecked: todayKey(), updatedAt: serverTimestamp() }, { merge: true });
});
