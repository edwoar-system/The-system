// Wind down: "I'm going to sleep" saves when you went to bed. The System stays quiet until your wake time,
// and the morning check-in starts from the real bed time. Pure rules; lib/night.js writes.
import { dayTimes } from "./profile";

export const NIGHT_HOURS = 14; // a goodnight older than this is forgotten

// When you said goodnight (ms), if that was tonight.
export function saidGoodnight(player, now = Date.now()) {
  const b = player?.night?.bed;
  return typeof b === "number" && now - b >= 0 && now - b < NIGHT_HOURS * 3600e3 ? b : null;
}

// Your wake time after that bed time: notifications wait until then.
export function quietUntil(player, now = Date.now()) {
  const bed = saidGoodnight(player, now);
  if (!bed) return null;
  const w = dayTimes(player?.profile, bed).wake; // profile times are "07:30" strings
  const d = new Date(bed);
  d.setHours(Math.floor(w), Math.round((w % 1) * 60), 0, 0);
  if (d.getTime() <= bed) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// Hours from bed to `wake` (hours of the day, e.g. 7.25), to the nearest half hour.
export function hoursSince(bed, wake) {
  const d = new Date(bed);
  const b = d.getHours() + d.getMinutes() / 60;
  return Math.round(((wake - b + 24) % 24) * 2) / 2;
}

export const clock = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
