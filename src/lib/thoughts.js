// Question of the day (game/questions.js): answers live in players/{uid}/thoughts/{date}_{questionId}.
// The first answer of a day counts as a philosophy session (it finishes an open philosophy quest, else it's
// logged as "I did something"); more answers that day are only kept.
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "./firebase";
import { completeQuest, getQuest } from "./day";
import { didId } from "../game/didit";
import { boardKey } from "../game/penalty";
import { doneWith, stepsOf, thinkMinutes } from "../game/questions";

export const thoughtId = (date, qid) => `${date}_${qid}`;
const clean = (s) => String(s ?? "").trim().slice(0, 1500);

// An open philosophy quest on today's board (main or extra): answering finishes it.
export function openPhiloQuest(player) {
  const day = player?.day;
  if (!day || day.date !== boardKey(player)) return null;
  const isPhilo = (id) => getQuest(id, player)?.skill === "philosophy";
  const m = (day.mains ?? []).find((x) => !x.done && isPhilo(x.id));
  if (m) return { id: m.id, slot: "main" };
  const g = (day.guild ?? []).find((x) => !x.done && isPhilo(x.id));
  return g ? { id: g.id, slot: "guild" } : null;
}

// Saves the answer and returns { minutes, counted, coins, xp, quest, allClear… } (counted = the session was logged).
export async function saveThought(uid, player, q, answers, date) {
  const steps = stepsOf(q);
  const kept = Object.fromEntries(steps.map((s) => [s.id, clean(answers?.[s.id])]));
  const minutes = thinkMinutes(kept);
  const ref = doc(db, "players", uid);
  const first = await runTransaction(db, async (tx) => {
    const p = (await tx.get(ref)).data() ?? {};
    const today = p.thoughtDay?.date === date ? p.thoughtDay : { date, n: 0 };
    tx.set(doc(db, "players", uid, "thoughts", thoughtId(date, q.id)), {
      id: q.id, kind: q.kind, name: q.name ?? null, q: q.kind === "open" ? q.q : null, answers: kept, date, minutes, atMs: Date.now(), at: serverTimestamp(),
    });
    tx.set(ref, {
      thoughtsDone: doneWith(p.thoughtsDone, q.id, date),
      thoughtDay: { date, n: today.n + 1, ids: [...(today.ids ?? []), q.id].slice(-10) },
      feats: { thoughts: (p.feats?.thoughts ?? 0) + 1 },
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return today.n === 0;
  });
  if (!first) return { minutes, counted: false };
  // The day's first answer counts: the open philosophy quest it finishes, else a philosophy session.
  const quest = openPhiloQuest(player);
  try {
    const note = (q.kind === "open" ? q.q : q.name).slice(0, 80);
    const r = quest ? await completeQuest(uid, quest.id, quest.slot, null, { quick: true })
      : await completeQuest(uid, didId("philosophy", "train", minutes), "did", null, { note });
    return { minutes, counted: true, quest: !!quest, coins: (r?.coins ?? 0) + (r?.bonus ?? 0), xp: r?.xp ?? 0, r };
  } catch {
    return { minutes, counted: false };
  }
}

// What you wrote the last time this question came up (thoughtsDone keeps the date), or null.
export async function lastThought(uid, player, qid, notOn) {
  const date = player?.thoughtsDone?.[qid];
  if (!date || date === notOn) return null;
  try {
    const s = await getDoc(doc(db, "players", uid, "thoughts", thoughtId(date, qid)));
    return s.exists() ? { key: s.id, ...s.data() } : null;
  } catch { return null; }
}

export const removeThought = (uid, key) => deleteDoc(doc(db, "players", uid, "thoughts", key));

// Your thoughts, newest first (the last 60). `bump` reloads.
export function useThoughts(uid, bump = 0) {
  const [list, setList] = useState(null);
  useEffect(() => {
    let live = true;
    if (!uid) return undefined;
    getDocs(query(collection(db, "players", uid, "thoughts"), orderBy("atMs", "desc"), limit(60)))
      .then((snap) => { if (live) setList(snap.docs.map((d) => ({ key: d.id, ...d.data() }))); })
      .catch(() => { if (live) setList([]); });
    return () => { live = false; };
  }, [uid, bump]);
  return list;
}

// For Copy for Claude: the last few answers (only when you tick "with my notes").
export async function recentThoughts(uid, n = 3) {
  try {
    const snap = await getDocs(query(collection(db, "players", uid, "thoughts"), orderBy("atMs", "desc"), limit(n)));
    return snap.docs.map((d) => d.data());
  } catch { return []; }
}
