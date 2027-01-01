// The morning: small wins to start the day (pick your own in Settings), one optional challenge that changes
// every day, and the morning check-in (how you slept, what today is, whether you have time this morning).
import { todayKey } from "./quests";
import { dayTimes } from "./profile";

// What you can put in your morning. water: counts as glasses toward your water quest.
// skill: what it trains when you tick it (lib/day.js tickStart); train: minutes, when it takes none of your morning.
export const MORNING_ITEMS = [
  { id: "bed", minutes: 1 },
  { id: "water", minutes: 1, water: 2 },
  { id: "stretch", minutes: 5, skill: "stretch" },
  { id: "light", minutes: 2, skill: "light" },
  { id: "pushups10", minutes: 2, skill: "pushups", ex: "pushup" },
  { id: "breathe", minutes: 2, skill: "breath" },
  { id: "coldface", minutes: 1 },
  { id: "plan", minutes: 3 },
  { id: "read1", minutes: 3, skill: "reading" },
  { id: "tidy", minutes: 3, skill: "tidy" },
  // Slow and mindful ones.
  { id: "meditate5", minutes: 5, skill: "meditation" },
  { id: "tea", minutes: 5 },
  { id: "journal3", minutes: 3, skill: "journal" },
  { id: "nophone30", minutes: 0, skill: "nophone", train: 30 },
];
export const morningById = Object.fromEntries(MORNING_ITEMS.map((x) => [x.id, x]));
export const MORNING_DEFAULT = ["bed", "water", "stretch"];
export const MORNING_MAX = MORNING_ITEMS.length;
// Slow morning (on unless you turn it off): the routine is done calmly and the System plans no quests until it's
// over, with room to spare. Your best work comes right after, when your best time is the morning.
export const isSlowMorning = (player) => player?.morning?.slow !== false;
export const morningMinutes = (player) => (player?.morning?.items ?? MORNING_DEFAULT).reduce((a, id) => a + (morningById[id]?.minutes ?? 0), 0);

// The full morning routine: bed, water, stretch, daylight, exercise, breathing, top 3, a page, tidy.
// All of them in your morning and all ticked → a bonus on top.
export const FULL_MORNING = ["bed", "water", "stretch", "light", "pushups10", "breathe", "plan", "read1", "tidy"];
export const FULL_MORNING_COINS = 30;
export const FULL_MORNING_XP = 40;
// Every morning item you ticked pays, and finishing your whole routine (at least 4 items) adds a bonus.
export const MORNING_ITEM_COINS = 3;
export const MORNING_DONE_COINS = 10;
export function morningPay(player, day) {
  const items = player?.morning?.items ?? MORNING_DEFAULT;
  const ticked = items.filter((id) => day?.startTicks?.[id]).length;
  const all = items.length >= 4 && ticked === items.length;
  return ticked * MORNING_ITEM_COINS + (all ? MORNING_DONE_COINS : 0);
}
export const hasFullMorning = (player) => FULL_MORNING.every((id) => (player?.morning?.items ?? []).includes(id));
export const isFullMorning = (player, day) => hasFullMorning(player) && FULL_MORNING.every((id) => day?.startTicks?.[id]);

// The daily challenge: small, a bit outside your comfort zone, different every day.
export const CHALLENGES = ["coldEnd", "noPhoneDressed", "squats20", "grateful", "wallsit", "plank60", "screenFree", "compliment", "stairs", "learnWord", "sunWalk", "noSugar"];
export const CHALLENGE_COINS = 8;
export const CHALLENGE_XP = 12;

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export const challengeOf = (date = todayKey(), uid = "") => CHALLENGES[hash(`${uid}:${date}:challenge`) % CHALLENGES.length];

// Your morning items, as set in Settings (old players: make bed + water).
export const morningItems = (player) => {
  const list = (player?.morning?.items ?? MORNING_DEFAULT).filter((id) => morningById[id]);
  return list.length ? list : ["bed"];
};
export const challengeOn = (player) => player?.morning?.challenge !== false;

// Which items today, after the check-in: "all" (every item + challenge), "quick" (just the first one), "none".
export function morningToday(player, day) {
  const items = morningItems(player);
  const time = day?.checkin?.time ?? "all";
  if (time === "none") return { items: [], challenge: false };
  if (time === "quick") return { items: items.slice(0, 1), challenge: false };
  return { items, challenge: challengeOn(player) };
}

// Show the check-in: not done today, in the morning (before noon, or up to 5 h after you wake).
export function wantsCheckin(player, day, now = new Date()) {
  if (!day || day.checkin) return false;
  if (player?.morning?.checkin === false) return false;
  // "Still night, back to sleep": it waits until the time you set then.
  const nt = player?.morning?.notYet;
  if (nt?.date === day.date && now.getTime() < (nt.until ?? 0)) return false;
  const h = now.getHours() + now.getMinutes() / 60;
  const wake = dayTimes(player?.profile, now.getTime()).wake;
  return h >= 4 && h < Math.max(12, wake + 5);
}

// Opened well before your wake time (more than 1.5 h early, or before 5:00): ask first whether the day starts.
export function tooEarly(player, now = new Date()) {
  const h = now.getHours() + now.getMinutes() / 60;
  const wake = dayTimes(player?.profile, now.getTime()).wake;
  return h < 5 || h < wake - 1.5;
}
// When a "back to sleep" check-in comes back: half an hour before your wake time, at least 1 hour from now.
export function notYetUntil(player, now = new Date()) {
  const wake = dayTimes(player?.profile, now.getTime()).wake;
  const at = new Date(now); at.setHours(Math.floor(wake - 0.5), Math.round(((wake - 0.5) % 1) * 60), 0, 0);
  return Math.max(at.getTime(), now.getTime() + 3600000);
}

// Hours of sleep to bed time, for the sleep log: woke at `wake`, slept `hours`.
export const bedFrom = (wake, hours) => ((wake - hours) % 24 + 24) % 24;
