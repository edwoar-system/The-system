// Low battery on or off (rules in game/battery.js). Turning it on or changing it rebuilds today's open quests: what
// you already did stays, and only as many short things are added as still fit in your number for the day.
import { deleteField, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { playerRef, rebuildOpen } from "./board";
import { BATTERY_DEFAULTS, BATTERY_MIN, BATTERY_N, BATTERY_REMIND } from "../game/battery";
import { todayKey } from "../game/quests";

const keepId = (id) => id.startsWith("rh:") || id === "nophone" || id.startsWith("pl:");

// settings = { n, min, remind } to turn it on (or change it), null to turn it off.
export function setBattery(uid, settings) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const on = settings
      ? {
        since: player.lowBattery?.since ?? todayKey(),
        n: BATTERY_N.includes(settings.n) ? settings.n : BATTERY_DEFAULTS.n,
        min: BATTERY_MIN.includes(settings.min) ? settings.min : BATTERY_DEFAULTS.min,
        remind: BATTERY_REMIND.includes(settings.remind) ? settings.remind : BATTERY_DEFAULTS.remind,
      }
      : null;
    const next = on ? { lowBattery: on } : { lowBattery: deleteField() };
    const out = rebuildOpen(player, next, uid, on ? next : { lowBattery: null });
    if (on && Array.isArray(out.day?.mains)) {
      // Already did two things today and asked for three? Then one more, not three.
      const done = out.day.mains.filter((m) => m.done && !keepId(m.id)).length;
      let room = Math.max(0, on.n - done);
      out.day.mains = out.day.mains.filter((m) => m.done || keepId(m.id) || room-- > 0);
    }
    tx.set(playerRef(uid), { ...out, updatedAt: serverTimestamp() }, { merge: true });
    return on;
  });
}
