import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { arrayRemove, arrayUnion, deleteField, doc, onSnapshot, runTransaction, setDoc, updateDoc, increment, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";
import { registerCustomSkills } from "../game/custom";
import { todayKey } from "../game/quests";

// Who is logged in (undefined = still checking, null = nobody).
export function useAuthUser() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

// A new player. In a transaction, because that has to ask the server first: it can never write over someone who's
// already there (Dec 30: a start without internet did exactly that, level 1 and 0 coins over a real account).
export function createPlayer(uid, name) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const have = await tx.get(ref);
    if (have.exists()) {
      if (name && !have.data().name) tx.set(ref, { name }, { merge: true });
      return;
    }
    // reveal "grow": a new player starts with a calm app that grows as they play (game/reveal.js).
    tx.set(ref, { name: name || null, coins: 0, xp: 0, level: 1, tour: "new", reveal: "grow", playDays: { n: 0, last: null }, createdAt: serverTimestamp() });
  });
}

// Live player document: players/{uid}. Created on first login if missing.
export function usePlayer(uid) {
  const [state, setState] = useState({ player: null, error: null, synced: false, offline: false });
  const last = useRef({ sig: null, synced: false });
  useEffect(() => {
    if (!uid) return;
    last.current = { sig: null, synced: false };
    const ref = doc(db, "players", uid);
    return onSnapshot(
      ref,
      { includeMetadataChanges: true },
      async (snap) => {
        if (!snap.exists()) {
          // Without internet the first answer comes from an empty cache: that says nothing about whether you exist.
          // Only the server's own "not there" makes a new player.
          if (snap.metadata.fromCache) { if (!last.current.sig) setState((s) => ({ ...s, offline: true })); return; }
          await createPlayer(uid, null).catch(() => {});
          return;
        }
        const data = snap.data();
        const synced = !snap.metadata.hasPendingWrites;
        // Every write comes back twice (pending, then saved) and cache-only changes come too: when nothing in the
        // data changed, only the saved flag moves and the same player object is kept, so the app doesn't redraw
        // everything for nothing.
        const sig = JSON.stringify(data);
        if (sig === last.current.sig) {
          if (synced !== last.current.synced) { last.current.synced = synced; setState((s) => ({ ...s, synced })); }
          return;
        }
        last.current = { sig, synced };
        registerCustomSkills(data.customSkills); // your own skills join the Guild lists before anything reads them
        setState({ player: data, error: null, synced, offline: false });
      },
      (error) => setState((s) => ({ ...s, error: error.message }))
    );
  }, [uid]);
  return state;
}

export function addCoins(uid, amount) {
  return updateDoc(doc(db, "players", uid), { coins: increment(amount), updatedAt: serverTimestamp() });
}

export function setPlayerName(uid, name) {
  return updateDoc(doc(db, "players", uid), { name, updatedAt: serverTimestamp() });
}

// First-time setup: urgent quests per day and the penalty severity, locked in together.
export function lockSetup(uid, { penaltySeverity }) {
  return updateDoc(doc(db, "players", uid), { penaltySeverity, setupLocked: true, setupLockedAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

// Profile info for fair rank norms: age, sex and bodyweight (all optional).
export function setProfile(uid, profile) {
  return updateDoc(doc(db, "players", uid), { profile, updatedAt: serverTimestamp() });
}

// Turns proof on or off for one kind of quest ("trial", "urgent", "main", "guild").
export function setProof(uid, kind, on) {
  return updateDoc(doc(db, "players", uid), { [`proof.${kind}`]: on, updatedAt: serverTimestamp() });
}

// Star or unstar a quote (starred quotes come back more often).
// Your own quotes (QuoteLibrary): players.myQuotes = [{ id, text, who }], newest first, max 100.
export function addMyQuote(uid, text, who = "") {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const list = (await tx.get(ref)).data()?.myQuotes ?? [];
    tx.update(ref, { myQuotes: [{ id: `q${Date.now().toString(36)}`, text, who }, ...list].slice(0, 100), updatedAt: serverTimestamp() });
  });
}
export function removeMyQuote(uid, id) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const list = (await tx.get(ref)).data()?.myQuotes ?? [];
    tx.update(ref, { myQuotes: list.filter((q) => q.id !== id), updatedAt: serverTimestamp() });
  });
}
// Your own poems and writing (Library → Write): players.myPoems = [{ id, title, text, at }], newest first, max 100.
export function addMyPoem(uid, title, text) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const list = (await tx.get(ref)).data()?.myPoems ?? [];
    const item = { id: `p${Date.now().toString(36)}`, title: String(title ?? "").trim().slice(0, 80), text: String(text ?? "").trim().slice(0, 4000), at: Date.now() };
    tx.update(ref, { myPoems: [item, ...list].slice(0, 100), updatedAt: serverTimestamp() });
  });
}
// Change a poem you saved (title and text; it keeps its place and date).
export function updateMyPoem(uid, id, title, text) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const list = (await tx.get(ref)).data()?.myPoems ?? [];
    tx.update(ref, { myPoems: list.map((q) => (q.id === id ? { ...q, title: String(title ?? "").trim().slice(0, 80), text: String(text ?? "").trim().slice(0, 4000), edited: Date.now() } : q)), updatedAt: serverTimestamp() });
  });
}
export function removeMyPoem(uid, id) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const list = (await tx.get(ref)).data()?.myPoems ?? [];
    tx.update(ref, { myPoems: list.filter((q) => q.id !== id), updatedAt: serverTimestamp() });
  });
}
export function toggleFavQuote(uid, id, on) {
  return updateDoc(doc(db, "players", uid), { favQuotes: on ? arrayUnion(id) : arrayRemove(id), updatedAt: serverTimestamp() });
}

// Vibration or sound on or off.
export function setFeelSetting(uid, key, on) {
  return updateDoc(doc(db, "players", uid), { [`feel.${key}`]: on, updatedAt: serverTimestamp() });
}

// What friends can see ("stats", "skills", "streak", "today", "honesty").
export function setPrivacy(uid, key, on) {
  return updateDoc(doc(db, "players", uid), { [`privacy.${key}`]: on, updatedAt: serverTimestamp() });
}

// Saves one part of the questionnaire: only the given fields change (null removes one).
export function patchProfile(uid, patch) {
  const fields = Object.fromEntries(Object.entries(patch).map(([k, v]) => [`profile.${k}`, v ?? deleteField()]));
  return updateDoc(doc(db, "players", uid), { ...fields, updatedAt: serverTimestamp() });
}

// Turns one kind of notification on or off (see game/notify.js).
// A reminder ticked off for today (it stops alerting and shows as done).
export function tickReminder(uid, player, id) {
  const today = todayKey();
  const ids = player?.reminderDone?.date === today ? player.reminderDone.ids ?? [] : [];
  return updateDoc(doc(db, "players", uid), { reminderDone: { date: today, ids: [...new Set([...ids, id])] }, updatedAt: serverTimestamp() });
}

// A skill you made yourself (game/custom.js).
export function saveCustomSkill(uid, id, data) {
  return updateDoc(doc(db, "players", uid), { [`customSkills.${id}`]: data, updatedAt: serverTimestamp() });
}

// Your morning: items, the daily challenge on/off, the check-in on/off.
export function setMorning(uid, morning) {
  return updateDoc(doc(db, "players", uid), { morning, updatedAt: serverTimestamp() });
}

// Plan a skill on fixed weekdays at a time (game/weekplan.js); null removes the plan.
export function setWeekPlan(uid, skill, plan) {
  return updateDoc(doc(db, "players", uid), { [`weekPlan.${skill}`]: plan ?? deleteField(), updatedAt: serverTimestamp() });
}

// The quick-log buttons you pinned (ids from game/quick.js).
export function setQuickPins(uid, pins) {
  return updateDoc(doc(db, "players", uid), { quickPins: pins, updatedAt: serverTimestamp() });
}

// Notification voice (game/voice.js).
export function setVoice(uid, voice) {
  return updateDoc(doc(db, "players", uid), { voice, updatedAt: serverTimestamp() });
}

// Do you have what this skill needs (game/gear.js)? true / false.
export function setGear(uid, skill, has) {
  return updateDoc(doc(db, "players", uid), { [`profile.gear.${skill}`]: has, updatedAt: serverTimestamp() });
}

// What a new player wants from The System (first quests): it also starts them easy (game/boardRules.js).
export function setAim(uid, aim) {
  return updateDoc(doc(db, "players", uid), { "profile.aim": aim, "profile.start": "easy", updatedAt: serverTimestamp() });
}

// Small quests (game/boardRules.js): every quest starts as its 2-minute version, at most 3 a day. Rebuilds
// today's open quests so it shows right away.
// How much you want (chill / steady / driven) and reading (none / small / books): game/pace.js. Rebuilds today's board.
export function setPace(uid, pace) {
  const { changeAndRebuild } = require("./board");
  return changeAndRebuild(uid, (p) => ({ profile: { ...(p.profile ?? {}), pace } }));
}
export function setRead(uid, read) {
  const { changeAndRebuild } = require("./board");
  return changeAndRebuild(uid, (p) => ({ profile: { ...(p.profile ?? {}), read } }));
}
export function setSmallQuests(uid, on) {
  const { changeAndRebuild } = require("./board"); // lazily: board → day → player would be a loop
  return changeAndRebuild(uid, (p) => ({ profile: { ...(p.profile ?? {}), small: !!on } }));
}

export function setSimple(uid, on) {
  return updateDoc(doc(db, "players", uid), { simple: !!on, updatedAt: serverTimestamp() });
}

export function setDifficulty(uid, d) {
  return updateDoc(doc(db, "players", uid), { difficulty: d, updatedAt: serverTimestamp() });
}

export function setNotify(uid, kind, on) {
  return updateDoc(doc(db, "players", uid), { [`notify.${kind}`]: on, updatedAt: serverTimestamp() });
}

// Your own reminders: { id, text, time "HH:MM", repeat "daily" | "once", date (for once) }.
export function setReminders(uid, reminders) {
  return updateDoc(doc(db, "players", uid), { reminders, updatedAt: serverTimestamp() });
}

// Your sentences for a new word (game/words.js), kept per word for the word bank.
export function saveWordSentences(uid, word, sentences) {
  return updateDoc(doc(db, "players", uid), { [`words.${word}.s`]: sentences.map((x) => String(x).trim().slice(0, 200)).filter(Boolean), [`words.${word}.at`]: Date.now(), updatedAt: serverTimestamp() });
}

// Where the weather is for (a city you searched), when location is off or not available.
export function setWeatherPlace(uid, place) {
  return updateDoc(doc(db, "players", uid), { weatherPlace: place ?? null, updatedAt: serverTimestamp() });
}

// Mark today's word as used (the word bank lists used words).
export function markWordUsed(uid, word, date) {
  return updateDoc(doc(db, "players", uid), { [`words.${word}.used`]: date, updatedAt: serverTimestamp() });
}
