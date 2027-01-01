// Gym split and gym sessions in Firestore.
import { doc, runTransaction, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest, snapshot } from "./day";
import { dayMuscles, exerciseById, setsLoad } from "../game/gym";
import { MAX_WORKOUTS, WEEKLY_COINS, WEEKLY_XP, afterSession, mondayOf, weeklyChallenge } from "../game/gymPlus";
import { todayKey } from "../game/quests";
import { levelFromXp } from "../game/economy";

// Saves the whole split (template, days, gym days, log mode). The position in the cycle is kept.
export function saveSplit(uid, gym) {
  return updateDoc(doc(db, "players", uid), { gym, updatedAt: serverTimestamp() });
}
export function clearSplit(uid) {
  return updateDoc(doc(db, "players", uid), { gym: null, updatedAt: serverTimestamp() });
}

// A set's weight: the best (heaviest) set of an exercise this session.
const topSet = (sets) => sets.reduce((b, s) => (!b || (s.w ?? 0) > (b.w ?? 0) || ((s.w ?? 0) === (b.w ?? 0) && s.r > b.r) ? s : b), null);

// Finishes a session: completes the gym quest with the muscles of the sets you actually did, then saves
// the sets as "last time" (to pre-fill next time), your bests and the details in the quest log.
// session: { questId, slot, exercises: [{ id, sets: [{ w, r }] }] } (only finished sets). A workout of your own
// (no quest) is logged as "I did something": gym, train, its minutes.
export async function finishGym(uid, player, session) {
  const done = session.exercises.filter((e) => e.sets.length);
  const list = done.map((e) => ({ id: e.id, sets: e.sets.length }));
  const muscles = dayMuscles(list);
  // About 2.5 minutes per finished set (warm-up included), at least 10.
  const minutes = Math.max(10, Math.round(done.reduce((n, e) => n + e.sets.length, 0) * 2.5));
  const questId = session.questId ?? `did:gym:train:${minutes}`;
  const r = await completeQuest(uid, questId, session.questId ? session.slot : "did", null, { gym: { muscles, load: setsLoad(list), minutes } });
  // A day of your split trained outside its quest ("Train Push now" on a rest day): the split moves on, as if
  // it had been the quest.
  const days = player.gym?.days?.length ?? 0;
  const next = !session.questId && session.splitDay != null && days ? { gym: { next: (session.splitDay + 1) % days } } : {};
  const prs = await saveGymSets(uid, player, done, next);
  if (r.logId) {
    setDoc(doc(db, "players", uid, "log", r.logId), { gym: done.map((e) => ({ id: e.id, sets: e.sets })) }, { merge: true }).catch(() => {});
  }
  return { ...r, prs };
}

// Saves sets with weights as "last time" (to pre-fill next time), your bests, the history per exercise
// (progression), this week's totals and trained weeks. From a gym session and from "I did something" with
// weights. done: [{ id, sets: [{ w, r }] }]. Returns the new personal records.
export async function saveGymSets(uid, player, done, extra = {}, session = true) {
  const last = {};
  const best = {};
  const prs = [];
  done.forEach((e) => {
    last[e.id] = e.sets.map((s) => ({ w: s.w ?? 0, r: s.r ?? 0 }));
    const top = topSet(e.sets);
    const old = player.gymBest?.[e.id];
    if (top && (!old || (top.w ?? 0) > (old.w ?? 0) || ((top.w ?? 0) === (old.w ?? 0) && top.r > old.r))) {
      best[e.id] = { w: top.w ?? 0, r: top.r };
      if (old) prs.push({ id: e.id, name: exerciseById[e.id]?.name ?? e.id, w: top.w ?? 0, r: top.r });
    }
  });
  // History per exercise (progression), this week's totals (weekly challenge) and trained weeks (deloads).
  const more = afterSession(player, done, todayKey(), prs.length, session);
  const write = { gymLast: last, ...(Object.keys(best).length ? { gymBest: best } : {}), ...more, ...extra };
  // Undoing the session takes these back too (lib/day.js undoLastQuest): its weights, records and the week's totals used
  // to stay behind, and doing it again counted it twice.
  await setDoc(doc(db, "players", uid), { ...write, undo: { before: snapshot(player, write) }, updatedAt: serverTimestamp() }, { merge: true });
  return prs;
}

// Your own workouts (game/gymPlus.js): saved as a whole list.
export function saveWorkouts(uid, workouts) {
  return updateDoc(doc(db, "players", uid), { workouts: (workouts ?? []).slice(0, MAX_WORKOUTS), updatedAt: serverTimestamp() });
}
// A lighter week: from today's Monday, sessions start at about 60% of the weight and 2 sets.
export function startDeload(uid) {
  return updateDoc(doc(db, "players", uid), { "gym.deloadAt": mondayOf(todayKey()), updatedAt: serverTimestamp() });
}
export function setRest(uid, seconds) {
  return updateDoc(doc(db, "players", uid), { "gym.rest": seconds, updatedAt: serverTimestamp() });
}
// The weekly challenge's reward, once, when it's done.
export function claimWeekly(uid) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref)).data() ?? {};
    const c = weeklyChallenge(p, todayKey());
    if (!c.done || c.claimed) throw new Error("not-ready");
    const xp = (p.xp ?? 0) + WEEKLY_XP;
    tx.set(ref, { coins: (p.coins ?? 0) + WEEKLY_COINS, xp, level: levelFromXp(xp).level, gym: { ...(p.gym ?? {}), weekly: { key: c.key, claimed: true } }, updatedAt: serverTimestamp() }, { merge: true });
    return { coins: WEEKLY_COINS, xp: WEEKLY_XP };
  });
}
