// Observers: your friends watching you, known only by their title (like a Constellation's modifier).
//   public/{uid}/events/{id} -> { kind: "watch" | "sponsor" | "react", from, title, amount?, emotion?, atMs, seen }
// Opening a friend's profile leaves a "watch" (once a day): it arrives as "A certain observer is watching you"
// (watching doesn't reveal the title; several at once become "A few observers…"). Sponsoring sends some of your
// own coins, and a reaction (once a day per friend) sends an emotion: both show your title.
// The name only shows when the receiver taps it in Friends.
import { useEffect, useRef, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query, limit, runTransaction, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { showSystem } from "./popup";
import { todayKey } from "../game/quests";
import { t } from "../i18n";

export const SPONSOR_AMOUNTS = [5, 20, 50];
export const REACTIONS = ["impressed", "proud", "laughing", "curious", "worried", "bored"];
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const events = (uid) => collection(db, "public", uid, "events");

// You opened a friend's profile: they get "an observer is watching you" (at most once a day per friend).
export function watchFriend(me, myTitle, friendUid) {
  return setDoc(doc(events(friendUid), `w-${me}-${todayKey()}`), { kind: "watch", from: me, title: myTitle ?? null, atMs: Date.now(), seen: false, at: serverTimestamp() });
}

// A reaction to a friend (once a day each): they see "The observer 「Iron Will」 is impressed by you."
export async function reactFriend(me, myTitle, friendUid, emotion) {
  if (!REACTIONS.includes(emotion)) throw new Error("bad-emotion");
  try {
    await setDoc(doc(events(friendUid), `r-${me}-${todayKey()}`), { kind: "react", emotion, from: me, title: myTitle ?? null, atMs: Date.now(), seen: false, at: serverTimestamp() });
  } catch (e) {
    // The rules only let you create it: a second one the same day is refused.
    throw new Error(e?.code === "permission-denied" ? "already" : "failed");
  }
}

// Send some of your coins to a friend. They see your title, not your name.
export async function sponsorFriend(me, myTitle, friendUid, amount) {
  if (!SPONSOR_AMOUNTS.includes(amount)) throw new Error("bad-amount");
  const meRef = doc(db, "players", me);
  const evRef = doc(events(friendUid));
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(meRef)).data() ?? {};
    if ((p.coins ?? 0) < amount) throw new Error("no-coins");
    tx.set(evRef, { kind: "sponsor", from: me, title: myTitle ?? null, amount, atMs: Date.now(), seen: false, at: serverTimestamp() });
    tx.set(meRef, { coins: (p.coins ?? 0) - amount, coinsSponsored: (p.coinsSponsored ?? 0) + amount, updatedAt: serverTimestamp() }, { merge: true });
  });
}

// A title as a modifier: "The Awakened" reads as 「Awakened」 ("The observer 「The Awakened」" doubled up).
export const observerName = (title) => (title ? fill(t.observers.named, { title: String(title).replace(/^the\s+/i, "") }) : t.observers.nameless);
// A small stable pick, so one event always reads the same.
const pick = (list, key) => { let h = 0; for (const c of String(key ?? "")) h = (h * 31 + c.charCodeAt(0)) | 0; return list[Math.abs(h) % list.length]; };
// One event as a System line. Watching never shows the title.
export function eventLine(e) {
  if (e.kind === "sponsor") return fill(t.observers.sponsored, { who: observerName(e.title), n: e.amount });
  if (e.kind === "react") return fill(t.observers.reacts[e.emotion] ?? t.observers.reacts.curious, { who: observerName(e.title) });
  return fill(pick(t.observers.watching, e.id ?? e.atMs), { who: t.observers.nameless });
}
// New events for the System message: watches grouped into one line ("A few observers are watching you").
export function eventLines(list) {
  const watches = list.filter((e) => e.kind !== "sponsor" && e.kind !== "react");
  const rest = list.filter((e) => e.kind === "sponsor" || e.kind === "react").map(eventLine);
  const w = watches.length === 0 ? [] : watches.length === 1 ? [eventLine(watches[0])]
    : watches.length <= 3 ? [t.observers.fewWatching] : [fill(t.observers.manyWatching, { n: watches.length })];
  return [...rest, ...w];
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
    return onSnapshot(query(events(uid), orderBy("atMs", "desc"), limit(20)), (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setList([]));
  }, [uid]);
  return list;
}
