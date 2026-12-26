// This week with friends (Dec 26): an opt-in board on Friends of who showed up this week. It's about effort, not
// EXP: days you did something come first, then days you cleared every main quest, then minutes. Nothing is shared
// unless you turn on "Your week" under What friends see (game/social.js publicCard → card.week).
//   players.weekLog = { key: Monday, shown: [dates with a quest done], cleared: [dates every main was done], min }
// Kept by completeQuest (lib/day.js), so undo takes it back like everything else.
import { mondayOf } from "./gymPlus";

const addDate = (list, date) => ((list ?? []).includes(date) ? list ?? [] : [...(list ?? []), date].slice(-7));

// After a quest on `date`: this week's log (a new Monday starts a new one).
export function weekLogUp(player, date, { cleared = false, minutes = 0 } = {}) {
  const key = mondayOf(date);
  const cur = player?.weekLog?.key === key ? player.weekLog : { key, shown: [], cleared: [], min: 0 };
  return {
    key,
    shown: addDate(cur.shown, date),
    cleared: cleared ? addDate(cur.cleared, date) : cur.cleared ?? [],
    min: Math.min(99999, Math.round((Number(cur.min) || 0) + Math.max(0, Number(minutes) || 0))),
  };
}

// Mon..Sun as "1101000": which days you showed up.
function mask(dates, monday) {
  const start = Date.parse(`${monday}T12:00:00`);
  const out = ["0", "0", "0", "0", "0", "0", "0"];
  for (const d of dates ?? []) {
    const i = Math.round((Date.parse(`${d}T12:00:00`) - start) / 86400000);
    if (i >= 0 && i < 7) out[i] = "1";
  }
  return out.join("");
}

// What your public card carries (only the numbers, never what you did).
export function weekCard(player, today) {
  const key = mondayOf(today);
  const w = player?.weekLog?.key === key ? player.weekLog : null;
  return { key, d: mask(w?.shown, key), days: w?.shown?.length ?? 0, cleared: w?.cleared?.length ?? 0, min: w?.min ?? 0 };
}

// The board: you and the friends who share it, this week only, most days first.
// people = [{ uid, name, tint, week }] (week = their card.week). Older weeks count as nothing yet.
export function weekBoard(people, today) {
  const key = mondayOf(today);
  return (people ?? [])
    .filter((x) => x && x.week)
    .map((x) => {
      const w = x.week.key === key ? x.week : { key, d: "0000000", days: 0, cleared: 0, min: 0 };
      return { ...x, days: w.days ?? 0, cleared: w.cleared ?? 0, min: w.min ?? 0, d: String(w.d ?? "0000000").padEnd(7, "0").slice(0, 7) };
    })
    .sort((a, b) => b.days - a.days || b.cleared - a.cleared || b.min - a.min || String(a.name).localeCompare(String(b.name)));
}

// "2 h 10 min" / "45 min"
export function minText(min) {
  const m = Math.max(0, Math.round(min ?? 0));
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}

// Which day of the week today is (0 = Monday), to dim the days still to come.
export const weekdayIndex = (today) => (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
