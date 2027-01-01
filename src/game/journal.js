// The evening journal: what you did (filled in from today's log), what went well, what could go better and
// the one thing for tomorrow. That one thing greets you the next morning. Pure rules; lib/journal.js writes.
//
// One document per day keeps everything you wrote down about it: players/{uid}/journal/{date} = {
//   date, well, better, tomorrow, done: [titles],      the evening journal
//   morning: { quality, hours, feel, note },            the morning check-in (from Dec 31, 2026)
//   glasses, drinks,                                    what you drank, written when the next day starts
// } Each part is merged in, so a day can have any of them. Your year (components/YearPixels.js, DaySheet.js) reads it.
import { todayKey } from "./quests";

export const JOURNAL_COINS = 5;
export const JOURNAL_MIN = 5; // what it counts as for the Journal skill
export const JOURNAL_FROM_HOUR = 18; // the card shows from here (earlier if your evening routine has started)

export const journaledToday = (day) => !!day?.journal;
// The three lines, and whether there is anything in them.
export const LINES = ["well", "better", "tomorrow"];
export const wrote = (entry) => LINES.some((k) => String(entry?.[k] ?? "").trim());
// The morning part worth showing: a check-in with something in it.
export const morningOf = (entry) => {
  const m = entry?.morning;
  return m && (m.note || m.feel != null || m.quality != null) ? m : null;
};
// The days of a year with something you wrote yourself: the journal, a morning note, an answer, a poem.
export function writtenDays(entries, thoughts, poems) {
  const out = new Set();
  Object.values(entries ?? {}).forEach((e) => { if (e?.date && (wrote(e) || String(e.morning?.note ?? "").trim())) out.add(e.date); });
  Object.keys(thoughts ?? {}).forEach((d) => { if (thoughts[d]?.length) out.add(d); });
  (poems ?? []).forEach((p) => { if (p?.at) out.add(todayKey(new Date(p.at))); });
  return out;
}

// Yesterday's "one thing for tomorrow", shown today.
export function tomorrowNote(player, now = new Date()) {
  const j = player?.journalLast;
  if (!j?.tomorrow) return null;
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return j.date === todayKey(y) ? j.tomorrow : null;
}
