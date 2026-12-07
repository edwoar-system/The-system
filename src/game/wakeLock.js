// The phone block when you get up: no phone for the first part of the morning, for as long as you choose
// (15 min, 30 min, an hour, or your own length). Promised the night before (players.commit = { date, nophone, min })
// or chosen in the morning check-in (day.checkin.nophoneMin). It locks your apps from "Start the day" and puts the
// `nophone` main quest on the board, which finishes by itself when the lock runs out.
export const WAKE_CHOICES = [15, 30, 60];
export const WAKE_MIN = 5;
export const WAKE_MAX = 180;
export const WAKE_DEFAULT = 60;

export const cleanWake = (m) => Math.max(WAKE_MIN, Math.min(WAKE_MAX, Math.round(Number(m) || WAKE_DEFAULT)));
// The length promised last night for this morning, if any.
export const promisedWake = (player, dateKey) => (player?.commit?.date === dateKey && player.commit.nophone ? cleanWake(player.commit.min ?? WAKE_DEFAULT) : null);
// Today's length: chosen in the check-in, else promised, else an hour.
export const wakeMinutes = (player, day) => cleanWake(day?.checkin?.nophoneMin ?? promisedWake(player, day?.date) ?? WAKE_DEFAULT);

// The quest for it: the effort counts about a quarter of the phone-free time (an hour = 15 min of effort).
export function wakeQuest(base, minutes, words) {
  if (!base) return null;
  const label = minutes === 60 ? words?.hourTitle ?? "hour" : `${minutes} min`;
  return { ...base, title: String(words?.title ?? "Phone-free first {n} after waking").replace("{n}", label), minutes: Math.max(5, Math.round(minutes / 4 / 5) * 5), lockMin: minutes };
}
