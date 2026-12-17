// Away mode in Firestore (rules in game/away.js): a travel day, a holiday, a night out. Setting one that starts
// today rebuilds today's open quests (done ones stay), like sick mode.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, newDay } from "./day";
import { keepStreak } from "../game/sick";
import { lifeDay, startAway, startNightOut } from "../game/away";
import { todayKey } from "../game/quests";

const ref = (uid) => doc(db, "players", uid);

// Today's board again with the new state; done quests stay.
function rebuild(player, next, uid) {
  const today = todayKey();
  const p2 = { ...player, ...next };
  const day = player.day?.date === today ? player.day : null;
  if (!day) return {};
  const fresh = newDay(p2, uid);
  const done = day.mains.filter((m) => m.done);
  const doneIds = new Set(done.map((m) => m.id));
  const mains = [...done, ...fresh.mains.filter((m) => !doneIds.has(m.id))];
  const { side, ...rest } = day;
  return { day: asReplace(player.day, { ...rest, mains, guild: fresh.guild, programs: fresh.programs, rules: fresh.rules ?? [], ...(fresh.side ? { side: side ?? fresh.side } : {}) }) };
}

function save(uid, make) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref(uid))).data() ?? {};
    const today = todayKey();
    const next = make(player, today);
    const p2 = { ...player, ...next };
    const keep = lifeDay(p2, today) ? keepStreak(player, today) ?? {} : {};
    tx.set(ref(uid), { ...next, ...keep, ...rebuild(player, next, uid), updatedAt: serverTimestamp() }, { merge: true });
  });
}

// kind "travel" | "holiday", when "today" | "tomorrow", days (a holiday's length).
export const setAway = (uid, kind, when, days) => save(uid, (_, today) => startAway(kind, when, days, today));
export const endAway = (uid) => save(uid, () => ({ away: null }));
// when "tonight" | "last"
export const setNightOut = (uid, when) => save(uid, (_, today) => startNightOut(when, today));
export const endNightOut = (uid) => save(uid, () => ({ nightOut: null }));
