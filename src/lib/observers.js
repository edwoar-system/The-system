// Observers: your friends watching you, known only by their title (like a Constellation's modifier).
//   public/{uid}/events/{id} -> { kind: "watch" | "sponsor" | "react", from, title, hint?, amount?, emotion?, atMs, seen }
// Opening a friend's profile leaves a "watch" (once a day): it arrives as "A certain observer who climbs walls is
// watching you" (watching doesn't reveal the title, only a hint from the watcher's own card; several at once
// become "A few observers…"). Sponsoring sends some of your own coins, and a reaction (once a day per friend)
// sends an emotion: both show your title. The lines themselves are in game/observers.js.
// The name only shows when the receiver taps it in Friends.
import { useEffect, useRef, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query, limit, runTransaction, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { showSystem } from "./popup";
import { todayKey } from "../game/quests";
import { eventLines } from "../game/observers";
import { t } from "../i18n";

export { eventLine, eventLines, observerHint, observerName } from "../game/observers";

export const SPONSOR_AMOUNTS = [5, 20, 50];
export const REACTIONS = ["impressed", "proud", "laughing", "curious", "worried", "bored"];
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const events = (uid) => collection(db, "public", uid, "events");

// You opened a friend's profile: they get "a certain observer is watching you" (at most once a day per friend).
// `saw` = what their card showed you right then ({ streak, done, of }): their line can be about it.
export function watchFriend(me, myTitle, friendUid, hint = null, saw = null) {
  return setDoc(doc(events(friendUid), `w-${me}-${todayKey()}`), { kind: "watch", from: me, title: myTitle ?? null, hint, ...(saw ? { saw } : {}), atMs: Date.now(), seen: false, at: serverTimestamp() });
}

// A reaction to a friend (once a day each): they see "[The observer 'Iron Will' is nodding, impressed.]"
export async function reactFriend(me, myTitle, friendUid, emotion, hint = null, saw = null) {
  if (!REACTIONS.includes(emotion)) throw new Error("bad-emotion");
  try {
    await setDoc(doc(events(friendUid), `r-${me}-${todayKey()}`), { kind: "react", emotion, from: me, title: myTitle ?? null, hint, ...(saw ? { saw } : {}), atMs: Date.now(), seen: false, at: serverTimestamp() });
  } catch (e) {
    // The rules only let you create it: a second one the same day is refused.
    throw new Error(e?.code === "permission-denied" ? "already" : "failed");
  }
}

// Send some of your coins to a friend. They see your title, not your name.
export async function sponsorFriend(me, myTitle, friendUid, amount, hint = null, saw = null) {
  if (!SPONSOR_AMOUNTS.includes(amount)) throw new Error("bad-amount");
  const meRef = doc(db, "players", me);
  const evRef = doc(events(friendUid));
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(meRef)).data() ?? {};
    if ((p.coins ?? 0) < amount) throw new Error("no-coins");
    tx.set(evRef, { kind: "sponsor", from: me, title: myTitle ?? null, hint, ...(saw ? { saw } : {}), amount, atMs: Date.now(), seen: false, at: serverTimestamp() });
    tx.set(meRef, { coins: (p.coins ?? 0) - amount, coinsSponsored: (p.coinsSponsored ?? 0) + amount, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// Takes in new events once: sponsored coins go into your coins, then one System message for all of them.
export function useObserverEvents(uid) {
  const busy = useRef(false);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(events(uid), where("seen", "==", false)), async (snap) => {
      if (busy.current || snap.empty) return;
      busy.current = true;
      const got = [];
      try {
        for (const d of snap.docs) {
          const e = await runTransaction(db, async (tx) => {
            const ev = await tx.get(d.ref);
            if (!ev.exists() || ev.data().seen) return null;
            const e = ev.data();
            if (e.kind === "sponsor") {
              const meRef = doc(db, "players", uid);
              const p = (await tx.get(meRef)).data() ?? {};
              tx.set(meRef, { coins: (p.coins ?? 0) + (e.amount ?? 0), updatedAt: serverTimestamp() }, { merge: true });
            }
            tx.update(d.ref, { seen: true });
            return e;
          }).catch(() => null);
          if (e) got.push({ id: d.id, ...e });
        }
      } finally { busy.current = false; }
      const lines = eventLines(got);
      if (!lines.length) return;
      showSystem({ title: lines[0], lines: lines.slice(1, 4).concat(lines.length > 4 ? [fill(t.observers.more, { n: lines.length - 4 })] : []), tone: "buff" });
    }, () => {});
  }, [uid]);
}

// The last observers (newest first) for the list in Friends.
export function useObservers(uid) {
  const [list, setList] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(events(uid), orderBy("atMs", "desc"), limit(40)), (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setList([]));
  }, [uid]);
  return list;
}
