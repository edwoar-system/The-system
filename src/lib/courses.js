// Course progress in Firestore: players/{uid}/courses/{courseId} = { passed: { setId: dayNum }, cards: { itemId: [box, dueDay] } }.
// Passing a set or doing a review also trains the course's skill (minutes, EXP), and passing a set finishes
// an open quest of that skill on today's board.
import { useEffect, useState } from "react";
import { deleteField, doc, getDoc, onSnapshot, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest, currentDay, getQuest } from "./day";
import { startTrial } from "./skills";
import { reviewCard } from "../game/courses";
import { dayNum, recordTraining, trialQuestId } from "../game/skills";
import { skillById } from "../game/guild";
import { levelFromXp } from "../game/economy";
import { learnCoins } from "../game/bonusPay";
import { todayKey } from "../game/quests";

const XP_PER_MINUTE = 1.2;
const progressRef = (uid, courseId) => doc(db, "players", uid, "courses", courseId);
const playerRef = (uid) => doc(db, "players", uid);

export function useCourse(uid, courseId) {
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    if (!uid || !courseId) return undefined;
    return onSnapshot(progressRef(uid, courseId), (snap) => setProgress(snap.data() ?? {}), () => setProgress({}));
  }, [uid, courseId]);
  return progress;
}

// Training time for the skill: a training day, minutes and a little EXP (like a quick log), and a few coins for
// the time and the score (game/bonusPay.js learnCoins, capped per day). score: 0–1, or null (no test).
export async function practise(uid, skill, minutes, score = null) {
  if (!skillById[skill]) return null;
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(playerRef(uid))).data() ?? {};
    const key = todayKey();
    const paidToday = player.learnPay?.date === key ? player.learnPay.coins ?? 0 : 0;
    const coins = learnCoins(minutes, score, paidToday);
    const today = dayNum(key);
    const entry = recordTraining(player.skills?.[skill], minutes, today);
    const recent = { ...entry.recent };
    Object.keys(player.skills?.[skill]?.recent ?? {}).forEach((d) => { if (!(d in recent)) recent[d] = deleteField(); });
    const xp = Math.max(1, Math.round(minutes * XP_PER_MINUTE));
    const total = (player.xp ?? 0) + xp;
    const stat = skillById[skill].stat;
    tx.set(playerRef(uid), {
      skills: { ...(player.skills ?? {}), [skill]: { ...entry, recent } },
      xp: total, level: levelFromXp(total).level,
      statXp: { ...(player.statXp ?? {}), [stat]: (player.statXp?.[stat] ?? 0) + xp },
      lastDoneBySkill: { ...(player.lastDoneBySkill ?? {}), [skill]: todayKey() },
      ...(coins ? { coins: (player.coins ?? 0) + coins, learnPay: { date: key, coins: paidToday + coins } } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return { xp, coins, open: openQuestFor(currentDay(player, uid), skill, player) };
  });
}

// An open quest of this skill on today's board (main or guild), if any: practising the course finishes it, whatever
// its tier (the quest window of a language sends you to the course anyway). Not trial parts or plans.
function openQuestFor(day, skill, player) {
  // Not trial parts, plans or Autopilot work (its minutes add up through the day check instead).
  const isOf = (id) => typeof id === "string" && !id.startsWith("t:") && !id.startsWith("pl:") && !id.startsWith("ap:") && (id === skill || id.startsWith(`g:${skill}`) || getQuest(id, player)?.skill === skill);
  const m = day?.mains?.find((x) => !x.done && isOf(x.id));
  if (m) return { id: m.id, slot: "main" };
  const g = day?.guild?.find((x) => !x.done && isOf(x.id));
  return g ? { id: g.id, slot: "guild" } : null;
}

// A set's test passed: the set is done, its cards start their reviews tomorrow.
// minutes: roughly how long the lesson took. Returns { xp, quest } (quest = the finished quest's reward, if any).
export async function passSet(uid, course, set, minutes) {
  const today = dayNum(todayKey());
  await runTransaction(db, async (tx) => {
    const p = (await tx.get(progressRef(uid, course.id))).data() ?? {};
    // Doing a passed set again keeps its cards where they are in the reviews.
    const cards = Object.fromEntries(set.items.filter((it) => !p.cards?.[it.id]).map((it) => [it.id, [0, today + 1]]));
    tx.set(progressRef(uid, course.id), { passed: { [set.id]: p.passed?.[set.id] ?? today }, cards, updatedAt: serverTimestamp() }, { merge: true });
  });
  // Passing needs a test without a mistake: a full score.
  const r = await practise(uid, course.skill, minutes, 1).catch(() => null);
  let quest = null;
  if (r?.open) {
    try { quest = await completeQuest(uid, r.open.id, r.open.slot, null, { quick: true }); } catch { /* already done */ }
  }
  return { xp: r?.xp ?? 0, coins: r?.coins ?? 0, quest };
}

// Per course: sound (read each new card aloud) and reading (romaji, pinyin…) on or off: players.courseOpts.
export function setCourseOpt(uid, courseId, key, on) {
  return setDoc(playerRef(uid), { courseOpts: { [courseId]: { [key]: !!on } }, updatedAt: serverTimestamp() }, { merge: true });
}

// An exam (course.exams: the kana test, the 100-word test) passed without a mistake: counts as practice, is
// remembered (players.exams[course][exam] = day), and ticks the rank-trial part it stands for when that trial runs.
export async function passExam(uid, course, exam, minutes) {
  const today = dayNum(todayKey());
  const r = await practise(uid, course.skill, minutes, 1).catch(() => null);
  await setDoc(playerRef(uid), { exams: { [course.id]: { [exam.id]: today } }, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  // The running trial's target rank (a D trial still holds the E kana test if that wasn't done before). No trial
  // running: start the one this test belongs to, so passing it counts right away (not when you're past that rank).
  let running = (await getDoc(playerRef(uid)).catch(() => null))?.data()?.trials?.[course.skill]?.rank;
  if (running == null) {
    try { await startTrial(uid, course.skill, exam.rank); running = exam.rank; } catch { return { xp: r?.xp ?? 0, coins: r?.coins ?? 0, trial: "past" }; }
  }
  let trial = "none";
  if (running >= exam.rank) {
    try {
      await completeQuest(uid, trialQuestId(course.skill, running, exam.trial), "trial");
      trial = "ticked";
    } catch (e) {
      trial = e?.message === "already-done" ? "ticked" : "none";
    }
  }
  return { xp: r?.xp ?? 0, coins: r?.coins ?? 0, trial };
}

// A review session: each card moves up a box when right, back to the start when wrong.
export async function saveReview(uid, course, results, minutes) {
  const today = dayNum(todayKey());
  await runTransaction(db, async (tx) => {
    const p = (await tx.get(progressRef(uid, course.id))).data() ?? {};
    const cards = {};
    Object.entries(results).forEach(([id, right]) => { cards[id] = reviewCard(p.cards?.[id], right, today); });
    tx.set(progressRef(uid, course.id), { cards, updatedAt: serverTimestamp() }, { merge: true });
  });
  const all = Object.values(results);
  const r = await practise(uid, course.skill, minutes, all.length ? all.filter(Boolean).length / all.length : null).catch(() => null);
  // A real review (5+ cards) is practice too: it finishes today's quest of the skill.
  let quest = null;
  if (r?.open && all.length >= 5) {
    try { quest = await completeQuest(uid, r.open.id, r.open.slot, null, { quick: true }); } catch { /* already done */ }
  }
  return r ? { ...r, quest } : r;
}
