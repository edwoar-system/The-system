// Rebuilding today's board after something that changes its rules (an injury, a challenge, small quests):
// done quests stay, the open ones are picked again through game/boardRules.js.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, newDay } from "./day";
import { boardKey } from "../game/penalty";

export const playerRef = (uid) => doc(db, "players", uid);

// The fields to write: `next` (the change) plus today's board rebuilt with it. `view` = how the player looks
// after the change, when `next` holds deleteField() sentinels.
export function rebuildOpen(player, next, uid, view = next) {
  const p2 = { ...player, ...view };
  const fresh = newDay(p2, uid);
  const day = player.day?.date === boardKey(player) ? player.day : null;
  if (!day) return { ...next, day: asReplace(player.day, fresh) };
  const done = day.mains.filter((m) => m.done);
  const doneIds = new Set(done.map((m) => m.id));
  const mains = [...done, ...fresh.mains.filter((m) => !doneIds.has(m.id))];
  const guildDone = (day.guild ?? []).filter((g) => g.done || !g.planned);
  const guild = [...guildDone, ...fresh.guild.filter((g) => !guildDone.some((x) => x.id === g.id))];
  const { side, rules, small, ...rest } = day;
  const keepSide = side?.done || side?.chosen ? side : fresh.side ?? null;
  return {
    ...next,
    day: asReplace(player.day, { ...rest, mains, guild, programs: fresh.programs, ...(keepSide ? { side: keepSide } : {}),
      ...(fresh.rules ? { rules: fresh.rules } : {}), ...(fresh.small || small ? { small: true } : {}) }),
  };
}

// Run a change through a transaction and rebuild the board. change(player) → the fields to set (or null).
export function changeAndRebuild(uid, change) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const out = change(player);
    if (!out) return null;
    const { view, ...next } = out;
    tx.set(playerRef(uid), { ...rebuildOpen(player, next, uid, view ?? next), updatedAt: serverTimestamp() }, { merge: true });
    return next;
  });
}
