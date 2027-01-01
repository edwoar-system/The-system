// Competition mode in Firestore: duels/{id}, readable and writable only by its two players (see firestore.rules).
// Rules of the game are in game/duel.js; every write runs them inside a transaction, after settling missed turns.
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, query, runTransaction, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { authorized, lockNow } from "./blocking";
import { levelFromXp } from "../game/economy";
import { DUEL_EXERCISES, acceptDuel, choiceOf, duelMax, giveUp, newDuel, playTurn, settle, withMax } from "../game/duel";
import { repsWork } from "../game/routines";
import { trainNow } from "./train";
import { t } from "../i18n";

export const WIN_COINS = 15;
export const WIN_XP = 40;
export const PLAY_XP = 10;
const duelRef = (id) => doc(db, "duels", id);
const playerRef = (uid) => doc(db, "players", uid);

// Changed fields only (Firestore can't take undefined).
const clean = (o) => JSON.parse(JSON.stringify(o));

// The challenge only says who, how fast and how many pulls: the friend picks what it is when they accept.
export async function createDuel(me, myName, friend, { answerH, pulls }) {
  const ref = doc(collection(db, "duels"));
  const d = newDuel({ a: me, b: friend.uid, names: { [me]: myName ?? "Player", [friend.uid]: friend.name ?? "Player" }, answerH, pulls });
  await setDoc(ref, { ...clean(d), at: serverTimestamp() });
  return ref.id;
}

function change(id, fn) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(duelRef(id));
    if (!snap.exists()) throw new Error("gone");
    const before = snap.data();
    const next = fn(settle(before, Date.now()), before);
    tx.set(duelRef(id), clean(next));
    return next;
  });
}

// choice: what the invited friend picked (pushup | squat | pullup | lockin); ignored for older duels that have one.
export function acceptInvite(me, id, player, choice = null) {
  return change(id, (d) => {
    const c = d.kind ? { kind: d.kind, ex: d.ex } : choiceOf(choice);
    const max = c?.kind === "reps" ? duelMax(player, c.ex) : null;
    return acceptDuel(d, me, max, Date.now(), choice);
  });
}

export const declineInvite = (me, id) => change(id, (d) => {
  if (d.status !== "invited" || d.b !== me) throw new Error("not-invited");
  return { ...d, status: "declined" };
});

export const cancelDuel = (id) => deleteDoc(duelRef(id));

// A reps turn (from the camera): total reps in the attempt, and the sets.
// The challenger's max of a picked duel is taken now, at their first turn.
// The reps are training like any other: they count for the skill and your muscles, with a line in your diary.
const DUEL_EX = { pushup: "pushup", squat: "bwSquat", pullup: "pullup" };
export async function repsTurn(me, id, reps, sets, player) {
  const d = await change(id, (x) => playTurn(withMax(x, me, duelMax(player, x.ex)), me, reps, Date.now(), sets));
  const ex = DUEL_EX[d.ex];
  if (ex && reps > 0) trainNow(me, { skill: DUEL_EXERCISES[d.ex].skill, ...repsWork(ex, reps), xp: 0, kind: "d", amount: reps, titleOf: (n, m, sum) => `${t.diaryLine.duel}: ${sum} ${t.duel.words[d.ex]}` }).catch(() => {});
  return d;
}

// A lock-in turn: the phone locks everything for that long (no way out), and the minutes count right away.
export async function lockInTurn(me, player, id, minutes) {
  if (!authorized() || !player?.blocking?.on) throw new Error("no-blocking");
  const d0 = await change(id, (d) => d); // settle first; fails if it isn't your turn below
  if (d0.turn !== me || d0.status !== "active") throw new Error("not-your-turn");
  await lockNow(me, player, { until: Date.now() + minutes * 60000, apps: "all", strength: "none" });
  return change(id, (d) => playTurn(d, me, minutes, Date.now()));
}

export const giveUpTurn = (me, id) => change(id, (d) => giveUp(d, me, Date.now()));

// Run when a duel is opened: missed answers and the end date are applied, so both sides see the same state.
export const settleDuel = (id) => change(id, (d, before) => (JSON.stringify(d) === JSON.stringify(before) ? before : d));

// When a duel is over, each player takes their own reward once (EXP for playing, coins + EXP for the winner).
export function claimDuel(me, id) {
  return runTransaction(db, async (tx) => {
    const d = (await tx.get(duelRef(id))).data();
    const p = (await tx.get(playerRef(me))).data() ?? {};
    if (!d || d.status !== "done" || d.claimed?.[me] || !d.players?.includes(me)) return null;
    const won = d.winner === me;
    const xpAdd = PLAY_XP + (won ? WIN_XP : 0);
    const xp = (p.xp ?? 0) + xpAdd;
    const feats = { ...(p.feats ?? {}), duels: (p.feats?.duels ?? 0) + 1, ...(won ? { duelsWon: (p.feats?.duelsWon ?? 0) + 1 } : {}) };
    tx.set(duelRef(id), { ...clean(d), claimed: { ...(d.claimed ?? {}), [me]: true } });
    tx.set(playerRef(me), { coins: (p.coins ?? 0) + (won ? WIN_COINS : 0), xp, level: levelFromXp(xp).level, feats, updatedAt: serverTimestamp() }, { merge: true });
    return { won, coins: won ? WIN_COINS : 0, xp: xpAdd };
  });
}

// Your best single set seen by the camera only goes up: players.camMax[ex] = { n, at }.
export function saveCamMax(uid, player, ex, n) {
  if (!n || n <= (player?.camMax?.[ex]?.n ?? 0)) return Promise.resolve(false);
  return setDoc(playerRef(uid), { camMax: { [ex]: { n, at: Date.now() } }, updatedAt: serverTimestamp() }, { merge: true }).then(() => true);
}

// All your duels, newest first.
export function useDuels(uid) {
  const [duels, setDuels] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, "duels"), where("players", "array-contains", uid)),
      (snap) => { setDuels(snap.docs.map((x) => ({ id: x.id, ...x.data() })).sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))); setError(false); },
      () => { setDuels([]); setError(true); });
  }, [uid]);
  return { duels, error };
}
