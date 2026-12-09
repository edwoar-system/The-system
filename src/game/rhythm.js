// The System learns your patterns, with two general rules that work for every skill (no formula per skill):
//  1. Habit spotter: trained on 14+ of the last 21 days = a habit; 8+ = forming. Crossing into "habit" is
//     announced once (players.habitsSeen) and the skill page says so.
//  2. Your rhythm: the hour you usually start a skill (median of the last starts, skills[skill].hrs, kept 20),
//     once there are 5. The quest board puts that skill's quest at that hour when it's free (game/schedule.js).
// Pure. lib/day.js records the hours (recordTraining) and reports a new habit.
export const HABIT_WINDOW = 21;
export const HABIT_DAYS = 14;
export const FORMING_DAYS = 8;
export const HRS_KEEP = 20;
export const HRS_MIN = 5;

export function habitState(entry, today) {
  const n = (entry?.days ?? []).filter((d) => d > today - HABIT_WINDOW && d <= today).length;
  return { n, state: n >= HABIT_DAYS ? "habit" : n >= FORMING_DAYS ? "forming" : null };
}

// Start hour of a session that ends now and lasted `minutes` (wraps after midnight).
export const startHour = (now, minutes = 0) => ((now.getHours() + now.getMinutes() / 60 - minutes / 60) + 24) % 24;
export const withHour = (hrs = [], h) => (h == null ? hrs : [...hrs, Math.round(h * 4) / 4].slice(-HRS_KEEP));

// The usual start hour (median), or null. Only when the starts are close together (middle half within 3 hours).
export function usualHour(entry) {
  const hrs = [...(entry?.hrs ?? [])].sort((a, b) => a - b);
  if (hrs.length < HRS_MIN) return null;
  const q = (p) => hrs[Math.min(hrs.length - 1, Math.floor(p * hrs.length))];
  if (q(0.75) - q(0.25) > 3) return null;
  return q(0.5);
}
