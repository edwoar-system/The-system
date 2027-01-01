// Apple Health steps and exercise minutes (build 1.9.0; sleep is in lib/alarms.js). Read only, on the phone.
// Only today's step count and whether you reached your goal are saved (day.steps), never the raw Health data.
// players.health = { sleep, steps, stepGoal }
import { boardKey } from "../game/penalty";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { doc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, newDay } from "./day";
import { healthAuthorize, healthDaily, healthStepsAvailable } from "./systemNative";
import { recordHealthNight } from "./alarms";
import { showSystem } from "./popup";
import { t } from "../i18n";
import { landed, minutesToday } from "./train";

export const DEFAULT_STEP_GOAL = 8000;
export const STEP_GOAL_COINS = 3;
export const STEP_GOAL_XP = 10;
const ref = (uid) => doc(db, "players", uid);

export const stepGoal = (player) => player?.health?.stepGoal ?? DEFAULT_STEP_GOAL;
export const stepsOn = (player) => healthStepsAvailable() && !!player?.health?.steps;

export async function connectHealthAll(uid) {
  const ok = await healthAuthorize();
  if (ok) {
    await setDoc(ref(uid), { health: { sleep: true, steps: healthStepsAvailable() }, updatedAt: serverTimestamp() }, { merge: true });
    await recordHealthNight(uid).catch(() => {});
  }
  return ok;
}

export const disconnectHealthAll = (uid) => setDoc(ref(uid), { health: { sleep: false, steps: false }, updatedAt: serverTimestamp() }, { merge: true });
export const saveStepGoal = (uid, n) => setDoc(ref(uid), { health: { stepGoal: Math.max(1000, Math.min(50000, Math.round(n))) }, updatedAt: serverTimestamp() }, { merge: true });

const midnight = (daysAgo = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - daysAgo); return d.getTime(); };

// One read shared by everything on screen (the steps pill and the Health page).
let cache = { at: 0, today: null, week: [], exercise: null };
const subs = new Set();
async function refresh(force = false) {
  if (!force && Date.now() - cache.at < 60000) return cache;
  const [week, ex] = await Promise.all([healthDaily("steps", midnight(6), 7), healthDaily("exercise", midnight(0), 1)]);
  const today = week.find((d) => d.day >= midnight(0))?.value ?? 0;
  cache = { at: Date.now(), today: Math.round(today), week: week.map((d) => ({ day: d.day, value: Math.round(d.value) })), exercise: Math.round(ex[0]?.value ?? 0) };
  subs.forEach((f) => f(cache));
  return cache;
}

// Steps today, the last 7 days and exercise minutes. Reads on open, when the app comes back, and every 3 minutes.
// Reaching the step goal pays once a day.
export function useSteps(uid, player) {
  const on = stepsOn(player);
  const goal = stepGoal(player);
  const claimed = player?.day?.date === boardKey(player) && !!player?.day?.steps?.goal;
  const [data, setData] = useState(on ? cache : null);
  useEffect(() => {
    if (!on) { setData(null); return undefined; }
    subs.add(setData);
    const run = () => refresh().catch(() => {});
    run();
    const timer = setInterval(run, 180000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") refresh(true).catch(() => {}); });
    return () => { subs.delete(setData); clearInterval(timer); sub.remove(); };
  }, [on]);
  useEffect(() => {
    if (uid && on && !claimed && data?.today != null && data.today >= goal) claimStepGoal(uid, data.today, goal)
      .then((r) => { if (r) showSystem({ title: t.health.goalReached, lines: [`${fmtSteps(data.today)} ${t.health.stepsWord}`, `+${r.coins} coins  +${r.xp} EXP`], tone: "buff" }); })
      .catch(() => {});
  }, [uid, on, claimed, data?.today, goal]);
  return data;
}

// Step goal reached today: coins and EXP once, and it shows in DONE TODAY.
export function claimStepGoal(uid, steps, goal) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const day = p.day?.date === boardKey(p) ? p.day : newDay(p, uid);
    if (day.steps?.goal) return null;
    // Your steps are a walk: the day counts for the Walk skill (its ladder asks for 30 minutes outside or 8,000 steps).
    const put = landed(p, { skill: "walk", minutes: Math.max(0, 30 - minutesToday(p, "walk")), xp: STEP_GOAL_XP, stat: "VIT" });
    tx.set(ref(uid), {
      ...put.fields,
      day: asReplace(p.day, { ...day, steps: { n: steps, goal, at: Date.now() } }),
      coins: (p.coins ?? 0) + STEP_GOAL_COINS,
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return { coins: STEP_GOAL_COINS, xp: STEP_GOAL_XP };
  });
}

export const fmtSteps = (n) => (n == null ? "–" : n >= 10000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString("en-US"));
