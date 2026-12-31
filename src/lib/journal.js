// Saves the evening journal: one entry per day in players/{uid}/journal/{date}, the coins once a day. Any other day can
// be written or changed afterwards from your year (no coins). useYearNotes reads a whole year back at once.
import { useCallback, useEffect, useState } from "react";
import { collection, doc, getDocs, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, currentDay } from "./day";
import { JOURNAL_COINS } from "../game/journal";

const clean = (s) => String(s ?? "").trim().slice(0, 500);

export async function saveJournal(uid, { well, better, tomorrow, done }) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = currentDay(player, uid);
    const first = !day.journal;
    const entry = { date: day.date, well: clean(well), better: clean(better), tomorrow: clean(tomorrow), done: (done ?? []).slice(0, 40), at: serverTimestamp() };
    tx.set(doc(db, "players", uid, "journal", day.date), entry, { merge: true }); // the morning's part stays
    tx.set(ref, {
      day: asReplace(player.day, { ...day, journal: true }),
      journalLast: { date: day.date, tomorrow: entry.tomorrow },
      ...(first ? { coins: (player.coins ?? 0) + JOURNAL_COINS, feats: { journals: (player.feats?.journals ?? 0) + 1 } } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return { coins: first ? JOURNAL_COINS : 0 };
  });
}

// Writes or changes the lines of any day (from your year). The one thing for tomorrow still greets you when it was
// yesterday's.
export async function editJournal(uid, date, { well, better, tomorrow }) {
  const ref = doc(db, "players", uid);
  const lines = { well: clean(well), better: clean(better), tomorrow: clean(tomorrow) };
  await runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    tx.set(doc(db, "players", uid, "journal", date), { date, ...lines, editedAt: serverTimestamp() }, { merge: true });
    if (player.journalLast?.date === date) tx.set(ref, { journalLast: { date, tomorrow: lines.tomorrow }, updatedAt: serverTimestamp() }, { merge: true });
  });
  return lines;
}

// Everything you wrote in a year: { entries: { date: entry }, thoughts: { date: [answer] } }, or null while loading.
// Read once per visit; `patch(date, fields)` puts a change you just saved in without reading it all again.
export function useYearNotes(uid, year) {
  const [state, setState] = useState({ year: null, entries: {}, thoughts: {} });
  useEffect(() => {
    if (!uid) return undefined;
    let live = true;
    const inYear = (name) => getDocs(query(collection(db, "players", uid, name), where("date", ">=", `${year}-01-01`), where("date", "<=", `${year}-12-31`)))
      .then((snap) => snap.docs.map((d) => ({ key: d.id, ...d.data() }))).catch(() => []);
    Promise.all([inYear("journal"), inYear("thoughts")]).then(([js, th]) => {
      if (!live) return;
      const thoughts = {};
      th.sort((a, b) => (a.atMs ?? 0) - (b.atMs ?? 0)).forEach((x) => { (thoughts[x.date] ??= []).push(x); });
      setState({ year, entries: Object.fromEntries(js.map((e) => [e.date, e])), thoughts });
    });
    return () => { live = false; };
  }, [uid, year]);
  const patch = useCallback((date, fields) => setState((s) => ({ ...s, entries: { ...s.entries, [date]: { ...(s.entries[date] ?? { date }), ...fields } } })), []);
  return { notes: state.year === year ? state : null, patch };
}
