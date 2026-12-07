// Today's goals (day.goals): things you'd be glad to get to today, not chores. Set in the morning check-in
// or any time on the quest board; tick one when it happens (a small EXP thank-you for the first few).
// They don't roll over: tomorrow starts fresh. To-dos (lib/todos.js) are the things you have to do.
import { boardKey } from "../game/penalty";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, newDay } from "./day";
import { BONUS } from "../game/bonusPay";

export const GOALS_MAX = 8;
export const GOAL_XP = 5;
export const GOAL_XP_PER_DAY = 3;
const ref = (uid) => doc(db, "players", uid);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function change(uid, fn) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const day = p.day?.date === boardKey(p) ? p.day : newDay(p, uid);
    const { goals, extra, result } = fn(p, day.goals ?? []);
    tx.set(ref(uid), { day: asReplace(p.day, { ...day, goals }), ...(extra ?? {}), updatedAt: serverTimestamp() }, { merge: true });
    return result ?? null;
  });
}

export const cleanGoals = (texts) => (texts ?? []).map((s) => String(s ?? "").trim().slice(0, 80)).filter(Boolean).slice(0, GOALS_MAX).map((text) => ({ id: newId(), text, done: false }));

export const addGoal = (uid, text) => change(uid, (p, goals) => {
  const g = cleanGoals([text]);
  return { goals: [...goals, ...g].slice(0, GOALS_MAX) };
});

// Ticking one: EXP and a coin for the first few a day, and a few coins more when every goal of the day (2 or more)
// is reached (game/bonusPay.js). Unticking doesn't take them back, and ticking again doesn't pay twice.
export const toggleGoal = (uid, id) => change(uid, (p, goals) => {
  const g = goals.find((x) => x.id === id);
  if (!g) return { goals };
  const done = !g.done;
  const paidToday = goals.filter((x) => x.paid).length;
  const pay = done && !g.paid && paidToday < GOAL_XP_PER_DAY;
  const next = goals.map((x) => (x.id === id ? { ...x, done, doneAt: done ? Date.now() : null, paid: x.paid || pay } : x));
  // All of them (and the all-goals coins not paid yet today): marked on the goal list itself.
  const all = done && next.length >= 2 && next.every((x) => x.done) && !goals.some((x) => x.allPaid);
  const coins = (pay ? BONUS.goal : 0) + (all ? BONUS.goalsAll : 0);
  return {
    goals: all ? next.map((x, k) => (k === 0 ? { ...x, allPaid: true } : x)) : next,
    extra: pay || coins ? { ...(pay ? { xp: (p.xp ?? 0) + GOAL_XP } : {}), ...(coins ? { coins: (p.coins ?? 0) + coins } : {}) } : null,
    result: { done, xp: pay ? GOAL_XP : 0, coins, all },
  };
});

export const removeGoal = (uid, id) => change(uid, (p, goals) => ({ goals: goals.filter((x) => x.id !== id) }));
