// Where something you did lands. A whole quest goes through completeQuest (lib/day.js). Everything smaller comes through
// here: a quick set, a card review, a habit you tap, a quest with friends, a duel, push-ups for an app, your morning, your
// steps. So all of it reaches the same places: the skill, your muscles, the active day, this week with friends, the days you
// played, and your diary (one line per kind a day). Before Jan 1 2027 most of these stopped halfway.
import { deleteDoc, deleteField, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { recordActivity, areaOf, AREA_SKILLS } from "../game/activity";
import { levelFromXp } from "../game/economy";
import { weekLogUp } from "../game/friendWeek";
import { earnExById } from "../game/allowance";
import { exerciseSkill } from "../game/activities";
import { exerciseById } from "../game/gym";
import { repsWork } from "../game/routines";
import { skillById } from "../game/guild";
import { ladderById } from "../game/ladders";
import { questLoad, tireAt } from "../game/muscles";
import { todayKey } from "../game/quests";
import { playDayUp } from "../game/reveal";
import { OWN_SESSION, dayNum, habitRank, isHabit, ownSession, recordTraining } from "../game/skills";
import { trainMuscles, untrainMuscles } from "./muscles";
import { t } from "../i18n";

// Small habits: they count for their skill, but a glass of water isn't a day of training.
const QUIET = new Set(["water", "sleep", "light", "posture"]);
const round = (n) => Math.round(n * 100) / 100;

// Minutes of a skill you already have today.
export const minutesToday = (player, skill) => player?.skills?.[skill]?.recent?.[dayNum()] ?? 0;

// The fields to write for `minutes` of `skill` today (merge them in), with what the body report needs. load: what sets put
// on your muscles (game/gym.js setsLoad); none = worked out from the minutes. xp goes to the skill's stat.
export function landed(player, { skill, minutes, load = null, xp = 0, stat = null, now = Date.now() }) {
  const def = skillById[skill];
  const total = (player.xp ?? 0) + xp;
  const paid = xp ? { xp: total, level: levelFromXp(total).level, statXp: { [stat ?? def?.stat ?? "WIL"]: (player.statXp?.[stat ?? def?.stat ?? "WIL"] ?? 0) + xp } } : {};
  const levelUp = xp && levelFromXp(total).level > levelFromXp(player.xp ?? 0).level ? levelFromXp(total).level : null;
  const ladder = ladderById[skill];
  if (!def || !ladder || !(minutes > 0)) return { fields: paid, trained: null, levelUp };
  const date = todayKey();
  const today = dayNum(date);
  const old = player.skills?.[skill];
  let entry = recordTraining(old, minutes, today, null, ownSession(old, minutes, today));
  entry.minutes = round(entry.minutes);
  entry.recent[today] = round(entry.recent[today]);
  if (isHabit(ladder)) entry = { ...entry, rank: habitRank({ ...entry, rank: old?.rank ?? 0 }, ladder, today) };
  // Merge writes keep old map keys: the days that dropped out of the last two weeks go.
  const recent = { ...entry.recent };
  Object.keys(old?.recent ?? {}).forEach((d) => { if (!(d in recent)) recent[d] = deleteField(); });
  const q = { skill, minutes, ...(load ? { load } : {}) };
  const trained = trainMuscles(player, questLoad(q), today, { now, full: tireAt(q) });
  return {
    fields: {
      skills: { [skill]: { ...entry, recent } },
      lastDoneBySkill: { [skill]: date },
      ...(trained?.fields ?? {}),
      ...(QUIET.has(skill) ? {} : { ...(recordActivity(player, skill, date) ?? {}), weekLog: weekLogUp(player, date, { minutes }), ...(playDayUp(player, date) ?? {}) }),
      ...paid,
    },
    trained: trained?.report ?? null,
    levelUp,
  };
}

// The same, taken back (a mis-tap): the minutes, the session, the training day when nothing else was done for it, the
// muscles, the active day and the EXP.
export function takenBack(player, { skill, minutes, load = null, xp = 0 }) {
  const e = player.skills?.[skill];
  const stat = skillById[skill]?.stat ?? "WIL";
  const total = Math.max(0, (player.xp ?? 0) - xp);
  const paid = xp ? { xp: total, level: levelFromXp(total).level, statXp: { [stat]: Math.max(0, (player.statXp?.[stat] ?? 0) - xp) } } : {};
  if (!e) return paid;
  const date = todayKey();
  const today = dayNum(date);
  const left = Math.max(0, round((e.recent?.[today] ?? 0) - minutes));
  let entry = {
    ...e,
    minutes: Math.max(0, round((e.minutes ?? 0) - minutes)),
    sessions: Math.max(0, (e.sessions ?? 0) - (minutes >= OWN_SESSION || !left ? 1 : 0)),
    days: left ? e.days ?? [] : (e.days ?? []).filter((d) => d !== today),
    recent: { ...(e.recent ?? {}), [today]: left || deleteField() },
  };
  if (isHabit(ladderById[skill])) entry = { ...entry, rank: habitRank({ ...entry, rank: e.rank ?? 0 }, ladderById[skill], today) };
  const q = { skill, minutes, ...(load ? { load } : {}) };
  // The active day goes when nothing else of that area was done today.
  const area = QUIET.has(skill) ? null : areaOf(skill);
  const others = area && AREA_SKILLS[area].some((s) => (s === skill ? left : player.skills?.[s]?.recent?.[today]) > 0);
  const days = player.actWeek?.days?.[area] ?? [];
  return {
    skills: { [skill]: entry },
    ...(left ? {} : { lastDoneBySkill: { [skill]: entry.days.length ? dateOf(entry.days[entry.days.length - 1]) : deleteField() } }),
    ...(untrainMuscles(player, questLoad(q), { full: tireAt(q) }) ?? {}),
    ...(area && !others && days.includes(date) ? { actWeek: { days: { [area]: days.filter((d) => d !== date) } } } : {}),
    ...(player.weekLog && !QUIET.has(skill) ? { weekLog: { min: Math.max(0, Math.round((player.weekLog.min ?? 0) - minutes)) } } : {}),
    ...paid,
  };
}
const dateOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);

// ---- The diary line ----
// Small things don't each get a line in the quest log: one per kind a day, which grows as you go ("3 sets of push-ups").
// kind: "q" quick taps, "l" Learn, "h" a habit you tapped, "m" your morning, "d" a duel, "e" exercise that opened an app.
export const smallRef = (uid, kind, skill, date = todayKey()) => doc(db, "players", uid, "log", `${date}-${kind}-${skill}`);
// What to write after another `minutes`. was: the line so far (or null), titleOf(times, minutes, amount) its words
// (amount: reps added up, when it counts something).
export function smallLine(was, { skill, minutes, xp = 0, amount = 0, titleOf, date = todayKey() }) {
  const n = (was?.n ?? 0) + 1;
  const min = round((was?.minutes ?? 0) + minutes);
  const sum = (was?.sum ?? 0) + amount;
  return { questId: `small:${skill}`, slot: "small", skill, stat: skillById[skill]?.stat ?? null, n, minutes: min, ...(sum ? { sum } : {}), title: titleOf(n, Math.max(1, Math.round(min)), sum), coins: 0, xp: (was?.xp ?? 0) + xp, date, at: serverTimestamp() };
}
// One taken back: the line it leaves, or null when it's gone.
export function smallLess(was, { minutes, xp = 0, titleOf }) {
  const n = (was?.n ?? 0) - 1;
  if (n <= 0) return null;
  const min = Math.max(0, round((was.minutes ?? 0) - minutes));
  return { ...was, n, minutes: min, title: titleOf(n, Math.max(1, Math.round(min))), xp: Math.max(0, (was.xp ?? 0) - xp) };
}
// A quest your small things finished has its own line in the log: theirs go.
export function dropSmall(uid, skill, date) {
  for (const kind of ["q", "l", "h"]) deleteDoc(smallRef(uid, kind, skill, date)).catch(() => {});
}

// On its own, outside another write (a duel turn, push-ups for an app): one transaction, with a line in the diary.
export function trainNow(uid, { skill, minutes, load = null, xp = 0, kind, amount = 0, titleOf }) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const was = (await tx.get(smallRef(uid, kind, skill))).data() ?? null;
    const put = landed(player, { skill, minutes, load, xp });
    tx.set(ref, { ...put.fields, lastQuestAt: Date.now(), updatedAt: serverTimestamp() }, { merge: true });
    tx.set(smallRef(uid, kind, skill), smallLine(was, { skill, minutes, xp, amount, titleOf }));
    return put;
  });
}

// Push-ups (or squats, a plank…) done to open an app: paid in minutes of that app, so no coins, but your body did them.
export function trainEarned(uid, earnId, reps) {
  const ex = earnExById[earnId]?.ex;
  if (!exerciseById[ex] || !(reps > 0)) return Promise.resolve(null);
  return trainNow(uid, { skill: exerciseSkill(exerciseById[ex]), ...repsWork(ex, reps), kind: "e", amount: reps,
    titleOf: (n, m, sum) => t.diaryLine.earn.split("{what}").join(String(t.gate.earnEx[earnId] ?? "").split("{n}").join(String(sum))) });
}
