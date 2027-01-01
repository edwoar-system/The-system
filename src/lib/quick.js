// Quick logs in Firestore: one tap adds to today's count, the skill, the muscles and a little EXP.
// When the count reaches the goal of an open main quest, that quest is completed (full reward).
import { deleteField, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest, currentDay } from "./day";
import { QUICK_XP_PER_MINUTE, quickById, quickReps, quickTarget, quickToday } from "../game/quick";
import { todayKey } from "../game/quests";
import { skillById } from "../game/guild";
import { ladderById } from "../game/ladders";
import { dayNum, habitRank, isHabit, recordTraining, weekNum } from "../game/skills";
import { questLoad } from "../game/muscles";
import { trainMuscles } from "./muscles";
import { levelFromXp } from "../game/economy";
import { DIFF_SETS, difficultyOf } from "../game/difficulty";
import { WATER_GOAL } from "../game/effects";
import { addDrink, addTime, drinkTimes, dropTime, moveTime, otherDrinks, takeDrink } from "../game/drinks";
import { showSystem } from "./popup";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

const ref = (uid) => doc(db, "players", uid);
const minuteNow = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

// Today's counts, with yesterday's keys deleted (merge writes keep old map keys otherwise).
// drinks: today's glasses that weren't water (game/drinks.js), when they changed; times: when you drank each of them.
function countsWrite(player, counts, reps = null, drinks = null, times = null) {
  const out = { ...counts };
  const stale = player.quick?.date !== todayKey();
  if (stale) Object.keys(player.quick?.counts ?? {}).forEach((k) => { if (!(k in out)) out[k] = deleteField(); });
  const w = { date: todayKey(), counts: out };
  if (reps) {
    const r = { ...reps };
    if (stale) Object.keys(player.quick?.reps ?? {}).forEach((k) => { if (!(k in r)) r[k] = deleteField(); });
    w.reps = r;
  } else if (stale && player.quick?.reps) w.reps = deleteField();
  if (drinks) {
    const d = { ...drinks };
    Object.keys(player.quick?.drinks ?? {}).forEach((k) => { if (!(k in d)) d[k] = deleteField(); });
    w.drinks = d;
  } else if (stale && player.quick?.drinks) w.drinks = deleteField();
  if (times) {
    const at = { ...times };
    Object.keys(player.quick?.times ?? {}).forEach((k) => { if (!(k in at)) at[k] = deleteField(); });
    w.times = at;
  } else if (stale && player.quick?.times) w.times = deleteField();
  return w;
}

// reps: for a set, how many reps it had (shown in the quest's set list). drink: what the glass was, when it wasn't
// water (game/drinks.js), at: when you drank it, in minutes after midnight (none = now). quiet: no System message (the
// drinks list shows the count itself).
export async function quickLog(uid, itemId, reps = null, { drink = null, quiet = false, at = null } = {}) {
  const item = quickById[itemId];
  if (!item) throw new Error("unknown-item");
  const skill = skillById[item.skill];
  const ladder = ladderById[item.skill];

  const res = await runTransaction(db, async (tx) => {
    const player = (await tx.get(ref(uid))).data() ?? {};
    const today = dayNum(todayKey());
    const counts = { ...quickToday(player) };
    const drinks = itemId === "water" ? addDrink(counts.water, otherDrinks(player), drink ?? "water") : null;
    counts[itemId] = (counts[itemId] ?? 0) + 1;
    const repsToday = { ...quickReps(player) };
    if (reps != null) repsToday[itemId] = [...(repsToday[itemId] ?? []), reps];

    // Skill: minutes and a training day (habit skills can rank up from this too).
    let entry = recordTraining(player.skills?.[item.skill], item.minutes, today);
    if (isHabit(ladder)) entry = { ...entry, rank: habitRank({ ...entry, rank: player.skills?.[item.skill]?.rank ?? 0 }, ladder, today) };
    const recent = { ...entry.recent };
    Object.keys(player.skills?.[item.skill]?.recent ?? {}).forEach((d) => { if (!(d in recent)) recent[d] = deleteField(); });

    // Muscles for this week.
    const trained = trainMuscles(player, questLoad({ skill: item.skill, minutes: item.minutes }), weekNum(today));

    const xp = Math.max(1, Math.round(item.minutes * QUICK_XP_PER_MINUTE));
    const totalXp = (player.xp ?? 0) + xp;
    const before = levelFromXp(player.xp ?? 0).level;
    const after = levelFromXp(totalXp).level;

    tx.set(ref(uid), {
      quick: countsWrite(player, counts, reps != null ? repsToday : null, drinks?.other ?? null, drinks ? addTime(drinkTimes(player), drink ?? "water", at ?? minuteNow()) : null),
      skills: { ...(player.skills ?? {}), [item.skill]: { ...entry, recent } },
      ...(trained ? trained.fields : {}),
      xp: totalXp,
      level: after,
      statXp: { ...(player.statXp ?? {}), [skill.stat]: (player.statXp?.[skill.stat] ?? 0) + xp },
      lastDoneBySkill: { ...(player.lastDoneBySkill ?? {}), [item.skill]: todayKey() },
      lastQuestAt: Date.now(),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    const target = quickTarget(item, currentDay(player, uid), DIFF_SETS[difficultyOf(player)]);
    return { count: counts[itemId], xp, levelUp: after > before ? after : null, target };
  });

  // Goal reached: finish the main quest (full reward, minutes already counted).
  if (res.target && res.count >= res.target.goal) {
    try {
      res.completed = await completeQuest(uid, res.target.questId, "main", null, { quick: true });
      res.completedQuest = res.target.questId;
    } catch {
      // Already done in the meantime: nothing to finish.
    }
  }
  // A glass of water: the System shows your hydration bar.
  if (itemId === "water" && !quiet) {
    const goal = WATER_GOAL;
    const n = res.count;
    showSystem({
      title: n >= goal ? t.popup.hydrated : t.popup.water,
      bar: { value: Math.min(n, goal), max: goal, label: fill(t.popup.glasses, { n, goal }) },
      lines: n === goal ? [t.popup.buffHydrated] : n > goal ? [t.popup.overGoal] : [fill(t.popup.waterLeft, { n: goal - n, ml: (goal - n) * 250 })],
      tone: "buff",
    });
  }
  return res;
}

// Takes back the last tap (a mis-tap): the count and the minutes. A quest that already finished stays finished.
// drink: which kind of glass to take back (none = water first); at: that one glass, by its time.
export async function quickUndo(uid, itemId, drink = null, at = undefined) {
  const item = quickById[itemId];
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref(uid))).data() ?? {};
    const counts = { ...quickToday(player) };
    if (!counts[itemId]) return null;
    const took = itemId === "water" ? takeDrink(counts.water, otherDrinks(player), drink) : null;
    if (itemId === "water" && !took) return null;
    counts[itemId] -= 1;
    const repsToday = { ...quickReps(player) };
    if (repsToday[itemId]?.length) repsToday[itemId] = repsToday[itemId].slice(0, -1);
    const e = player.skills?.[item.skill];
    const today = dayNum(todayKey());
    const fix = e ? {
      skills: { ...(player.skills ?? {}), [item.skill]: {
        ...e,
        minutes: Math.max(0, (e.minutes ?? 0) - item.minutes),
        sessions: Math.max(0, (e.sessions ?? 0) - 1),
        recent: { ...(e.recent ?? {}), [today]: Math.max(0, (e.recent?.[today] ?? 0) - item.minutes) },
      } },
    } : {};
    tx.set(ref(uid), { quick: countsWrite(player, counts, repsToday, took?.other ?? null, took ? dropTime(drinkTimes(player), took.took, at) : null), ...fix, updatedAt: serverTimestamp() }, { merge: true });
    return counts[itemId];
  });
}

// A glass was something else ("that water was a cola"): the total stays, only the kind changes (game/drinks.js), and it
// keeps its time.
export async function changeDrink(uid, from, to, at = undefined) {
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref(uid))).data() ?? {};
    const counts = { ...quickToday(player) };
    const took = takeDrink(counts.water, otherDrinks(player), from);
    if (!took) return null;
    const next = addDrink(took.total, took.other, to);
    tx.set(ref(uid), { quick: countsWrite(player, counts, null, next.other, moveTime(drinkTimes(player), from, to, at)), updatedAt: serverTimestamp() }, { merge: true });
    return next.other;
  });
}
