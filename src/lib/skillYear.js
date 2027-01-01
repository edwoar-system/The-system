// A year of every skill, day by day (game/skillYear.js): kept in players/{uid}/years/{YYYY}, so the quest log is read
// once, and after that only when the app stayed shut for two weeks. Nothing is written from an offline (cached) answer.
import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { getQuest } from "./day";
import { foldYear, logFrom, minutesFromLog, startOf } from "../game/skillYear";
import { addDays } from "../game/pixels";
import { todayKey } from "../game/quests";

// What was read this session, per person and year: { stored, log }. The skill pages share it.
const seen = {};
const keyOf = (uid, year) => `${uid}/${year}`;

async function load(uid, player, year, today) {
  const ref = doc(db, "players", uid, "years", String(year));
  const snap = await getDoc(ref);
  const offline = snap.metadata.fromCache;
  const stored = snap.exists() ? snap.data() : null;
  const end = today.startsWith(String(year)) ? today : `${year}-12-31`;
  // A year that's over and was finished before needs nothing more.
  let from = stored?.upTo >= end ? null : logFrom(stored, today);
  if (from && !stored) from = `${year}-01-01`;
  let log = null;
  let whole = true;
  if (from) {
    const read = await getDocs(query(collection(db, "players", uid, "log"), where("date", ">=", from < `${year}-01-01` ? `${year}-01-01` : from), where("date", "<=", end)));
    log = minutesFromLog(read.docs.map((d) => d.data()), (id) => getQuest(id, player));
    whole = !read.metadata.fromCache;
  }
  const out = { stored, log };
  // Write it down when it's new, or a week older than today (the last two weeks are always counted from the skills).
  if (!offline && whole && (!stored || stored.upTo < (end < today ? end : addDays(today, -6)))) {
    const start = stored?.start ?? startOf(year, player.skills, log, today);
    const next = { upTo: end, skills: foldYear(year, stored, player.skills, log, today), start };
    out.stored = next;
    setDoc(ref, next).catch(() => {});
  }
  return out;
}

// { "2026": { skills: { japanese: "00…" }, doc }, … } for the years asked; null while loading. What you do today shows
// right away: the last two weeks come from the player document itself. No answer after a second (offline, a bad line):
// the days that document knows, until the answer comes.
const PATIENCE = 1200;
const EMPTY = { stored: null, log: null };
export function useSkillYears(uid, player, years) {
  const today = todayKey();
  const list = years.join(",");
  const [tick, setTick] = useState(0);
  const [late, setLate] = useState(false);
  useEffect(() => { const id = setTimeout(() => setLate(true), PATIENCE); return () => clearTimeout(id); }, []);
  useEffect(() => {
    let alive = true;
    const todo = list.split(",").filter((y) => !seen[keyOf(uid, y)] || seen[keyOf(uid, y)].failed);
    if (!uid || !player?.skills || !todo.length) return undefined;
    Promise.all(todo.map(async (y) => {
      try { seen[keyOf(uid, y)] = await load(uid, player, Number(y), today); } catch { seen[keyOf(uid, y)] = { stored: null, log: null, failed: true }; }
    })).then(() => { if (alive) setTick((n) => n + 1); });
    return () => { alive = false; };
    // Read once per visit: a new player snapshot doesn't ask for it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, list, today, !!player?.skills]);
  return useMemo(() => {
    const ys = list.split(",");
    if (!late && ys.some((y) => !seen[keyOf(uid, y)])) return null;
    return Object.fromEntries(ys.map((y) => {
      const s = seen[keyOf(uid, y)] ?? EMPTY;
      return [y, { skills: foldYear(Number(y), s.stored, player?.skills, s.log, today), doc: s.stored ?? { start: startOf(Number(y), player?.skills, s.log, today) } }];
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, list, player?.skills, today, tick, late]);
}
