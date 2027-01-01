// Writing muscle training to the player: the day it was done (the body shows the last seven, game/muscles.js bodyWeek)
// and each muscle's fatigue. players.muscleLoad (per calendar week, what the body used before) is still written next to
// it, so an older copy of the app on your phone keeps working. Merge writes keep old map keys, so what's too old, and the
// keys from the old 14-group weeks, are deleted.
import { deleteField } from "firebase/firestore";
import { BODY_KEEP, WEEK_TARGET, addFatigue, addLoad, bodyWeek, coverage, dayLoad, fatigueNow, takeFatigue, takeLoad, weekLoad } from "../game/muscles";
import { dayNum, weekNum } from "../game/skills";

// A map to write over `old`: keys that are gone are deleted.
const over = (old, next) => { const out = { ...next }; Object.keys(old ?? {}).forEach((k) => { if (!(k in next)) out[k] = deleteField(); }); return out; };

function loadWrite(player, day, dayNow, week) {
  const muscleDays = { [day]: over(player.muscleDays?.[day], dayNow) };
  Object.keys(player.muscleDays ?? {}).forEach((k) => { if (Number(k) <= dayNum() - BODY_KEEP) muscleDays[k] = deleteField(); });
  const wk = weekNum(day);
  const muscleLoad = { [wk]: over(player.muscleLoad?.[wk], week) };
  Object.keys(player.muscleLoad ?? {}).forEach((k) => { if (Number(k) < weekNum(dayNum()) - 1) muscleLoad[k] = deleteField(); });
  return { muscleDays, muscleLoad };
}

// load on a day (a day number; today unless you log it for yesterday). ago: hours since you did it, full: the load that
// tires a muscle in one go (game/muscles.js tireAt). Returns the fields to write and a summary for the body report, or null.
export function trainMuscles(player, load, day = dayNum(), { now = Date.now(), ago = 0, full = WEEK_TARGET } = {}) {
  if (!load || !Object.keys(load).length) return null;
  const today = dayNum();
  const dayNow = addLoad(dayLoad(player, day), load);
  const before = bodyWeek(player, today).load;
  const after = bodyWeek({ ...player, muscleDays: { ...(player.muscleDays ?? {}), [day]: dayNow } }, today).load;
  const fatigue = addFatigue(player.fatigue, load, now, { ago, full });
  return {
    fields: { ...loadWrite(player, day, dayNow, addLoad(weekLoad(player.muscleLoad, weekNum(day)).load, load)), fatigue: over(player.fatigue, fatigue) },
    report: { hit: load, load: after, before: coverage(before), after: coverage(after), fatigue: fatigueNow(fatigue, now) },
  };
}

// Took it back (a mis-tap, a quest undone): the load comes off that day and out of the fatigue.
export function untrainMuscles(player, load, { day = dayNum(), now = Date.now(), full = WEEK_TARGET } = {}) {
  if (!load || !Object.keys(load).length) return null;
  return {
    ...loadWrite(player, day, takeLoad(dayLoad(player, day), load), takeLoad(weekLoad(player.muscleLoad, weekNum(day)).load, load)),
    fatigue: over(player.fatigue, takeFatigue(player.fatigue, load, now, full)),
  };
}
