// Friends: what a friend can see of you. Your public card (public/{uid}) is built here from your
// player document, and only with what your privacy settings allow: hidden parts are left out, not just
// flagged, so they never leave your account.
import { levelFromXp, statValue } from "./economy";
import { STATS, todayKey } from "./quests";
import { LADDERS } from "./ladders";
import { skillView } from "./skills";
import { DIFF_FACTOR, MAX_PUSHUPS, RANK_FACTOR, RUN_KM, difficultyOf, nice } from "./difficulty";
import { skillById } from "./guild";
import { TROLL_TITLES, shownTitle } from "./titles";
import { interestSkills } from "./profile";
import { tintOf } from "./nameStyles";
import { weekCard } from "./friendWeek";

export const PRIVACY_KEYS = ["stats", "skills", "streak", "today", "honesty", "week"];
// "week" = the THIS WEEK board on Friends (game/friendWeek.js): off until you turn it on.
export const PRIVACY_DEFAULTS = { stats: true, skills: true, streak: true, today: true, honesty: false, week: false };
export const MAX_FRIENDS = 50;

export function privacySettings(player) {
  return { ...PRIVACY_DEFAULTS, ...(player?.privacy ?? {}) };
}

// A friend code from your uid: 6 letters and digits, no look-alikes (0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function friendCode(uid, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < uid.length; i++) { h ^= uid.charCodeAt(i); h = Math.imul(h, 16777619); }
  let out = "";
  for (let i = 0; i < 6; i++) { out += ALPHABET[(h >>> 0) % ALPHABET.length]; h = Math.imul(h ^ (h >>> 13), 2246822507); }
  return out;
}
export const cleanCode = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

// streak and today come from lib/day (passed in, so this file stays free of Firebase).
export function publicCard(player, { streak = 0, mainsDone = 0, mainsOf = 0, code = null } = {}) {
  const p = privacySettings(player);
  const card = {
    name: player?.name ?? "Player",
    code,
    level: levelFromXp(player?.xp ?? 0).level,
    active: todayKey(),
    shown: p,
    title: shownTitle(player)?.name ?? null,
    nameEffect: player?.nameEffect && player.nameEffect !== "none" ? player.nameEffect : null,
    nameColor: tintOf(player),
  };
  if (p.stats) card.stats = Object.fromEntries(STATS.map((s) => [s, statValue(player?.statXp?.[s] ?? 0)]));
  if (p.skills) {
    card.skills = LADDERS
      .map((l) => ({ id: l.id, entry: player?.skills?.[l.id] }))
      .filter((x) => x.entry)
      .map((x) => { const v = skillView(x.id, x.entry); return { id: x.id, rank: v.rank, rusty: !!v.rusty, ...(skillById[x.id]?.custom ? { name: skillById[x.id].name } : {}) }; })
      .filter((x) => x.rank > 0 || x.rusty)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 12);
  }
  // Which "needs" troll quests friends may send you (only ids, no ranks): from your picked or trained skills.
  card.trolls = trollsFor(player);
  if (p.streak) card.streak = streak;
  if (p.today) card.today = { date: todayKey(), done: mainsDone, of: mainsOf };
  if (p.honesty) {
    const h = player?.honesty ?? {};
    card.honesty = { checked: h.checked ?? 0, cheated: h.cheated ?? 0 };
  }
  if (p.week) card.week = weekCard(player, todayKey());
  return card;
}

// A short signature so the card is only written when something a friend sees changed.
export const cardSignature = (card) => JSON.stringify({ ...card, active: card.active });

// "today", "yesterday", or "n days ago" for a friend's last active day.
export function activeAgo(dateKey, today = todayKey()) {
  if (!dateKey) return null;
  const d = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${dateKey}T12:00:00Z`)) / 86400000);
  return Math.max(0, d);
}

// Troll quests: a friend pays coins to send you a challenge. The more they pay, the harder it is.
// While one is open the shop stays locked. It disappears after TROLL_DAYS (the sender gets the coins back).
// You get no coins for it (a little EXP). At most MAX_OPEN_TROLLS are open on you at once; the rest wait in line.
export const TROLL_LEVELS = { easy: 5, medium: 15, hard: 30 }; // coins the sender pays
export const MAX_OPEN_TROLLS = 3;
export const TROLL_DAYS = 3;
// Amounts fit the person who gets it: `scale` says how.
//   max:  a share of their max push-ups (from their push-up rank)
//   body: a base amount for a rank-C person, scaled by their push-up rank (general body strength)
//   run:  a share of a comfortable distance for their running rank (km)
//   time: minutes or seconds, scaled by their difficulty only
// Their difficulty setting (Easy … Extreme) multiplies it once more.
// Every one needs proof (`proof` says what). `cam`: the camera counts the reps (a photo also works);
// `note`: a short written answer (a photo also works); otherwise a photo. `place`: also a location check.
// `needs`: only sent to someone who picked or trained one of these skills (nobody gets "swim" who doesn't swim).
export const TROLLS = [
  // easy
  { id: "squats", level: "easy", skill: "pistol", ex: "bwSquat", name: "Squats", stat: "STR", minutes: 2, title: "{n} squats", scale: { by: "body", base: 20 }, hint: "sized to their level", cam: "squat", proof: "Let the camera count them, or a photo mid-set" },
  { id: "pushups", level: "easy", skill: "pushups", ex: "pushup", name: "Push-ups", stat: "STR", minutes: 2, title: "{n} push-ups", scale: { by: "max", mult: 0.5 }, hint: "half their max push-ups", cam: "pushup", proof: "Let the camera count them, or a photo mid-set" },
  { id: "plank", level: "easy", skill: "iso", ex: "plank", name: "Plank", stat: "STR", minutes: 2, title: "Plank for {n} seconds", scale: { by: "body", base: 60 }, hint: "sized to their level", proof: "A photo in the plank, a timer in view if you can" },
  { id: "jacks", level: "easy", skill: "zone2", ex: "jumpingJack", name: "Jumping jacks", stat: "AGI", minutes: 2, title: "{n} jumping jacks", scale: { by: "body", base: 40 }, hint: "sized to their level", proof: "A sweaty selfie right after" },
  { id: "water", level: "easy", stat: "VIT", minutes: 1, title: "Drink a full glass of water", proof: "A photo of the empty glass" },
  { id: "bed", level: "easy", stat: "VIT", minutes: 2, title: "Make your bed properly (yes, again)", proof: "A photo of the made bed" },
  { id: "grateful", level: "easy", skill: "gratitude", stat: "WIL", minutes: 3, title: "Write down three things you're grateful for", note: true, proof: "Write the three things here, or a photo of the paper" },
  { id: "word", level: "easy", skill: "newwords", stat: "INT", minutes: 3, title: "Learn one new word and use it today", note: true, proof: "The word, and the sentence you used it in" },
  { id: "compliment", level: "easy", skill: "compliment", stat: "CHA", minutes: 2, title: "Give someone a real compliment", note: true, proof: "Who you complimented, and what you said" },
  { id: "joke", level: "easy", stat: "CHA", minutes: 2, title: "Tell your family your worst joke", note: true, proof: "The joke, and how they took it" },
  // medium
  { id: "squats100", level: "medium", skill: "pistol", ex: "bwSquat", name: "Squats, any sets", stat: "STR", minutes: 10, title: "{n} squats, any sets", scale: { by: "body", base: 100 }, hint: "a lot, sized to their level", cam: "squat", proof: "Let the camera count them (all sets together), or a photo mid-set" },
  { id: "pushups50", level: "medium", skill: "pushups", ex: "pushup", name: "Push-ups, any sets", stat: "STR", minutes: 10, title: "{n} push-ups, any sets", scale: { by: "max", mult: 1.5 }, hint: "1.5× their max push-ups", cam: "pushup", proof: "Let the camera count them (all sets together), or a photo mid-set" },
  { id: "burpees30", level: "medium", skill: "zone2", ex: "burpee", name: "Burpees", stat: "AGI", minutes: 8, title: "{n} burpees", scale: { by: "body", base: 30 }, hint: "sized to their level", proof: "A sweaty selfie right after the last one" },
  { id: "run2", level: "medium", skill: "running", name: "A run", stat: "AGI", minutes: 15, title: "Run {n} km", scale: { by: "run", mult: 0.5 }, hint: "an easy run for their level", needs: ["running", "zone2", "sprints"], proof: "Screenshot of the run (Strava, Apple Health, your watch)" },
  { id: "wallsit", level: "medium", skill: "iso", ex: "wallSit", name: "Wall sit", stat: "STR", minutes: 6, title: "{n} min of wall sit in total", scale: { by: "body", base: 4 }, hint: "sized to their level", proof: "A photo against the wall" },
  { id: "cold1", level: "medium", skill: "coldshower", stat: "VIT", minutes: 3, title: "A full minute of cold at the end of your shower", proof: "A wet-hair selfie right after" },
  { id: "room", level: "medium", skill: "tidy", stat: "VIT", minutes: 20, title: "Clean your room until the floor and desk are clear", proof: "A photo of the clear floor and desk" },
  { id: "nophone30", level: "medium", skill: "nophone", name: "No phone", stat: "WIL", minutes: 30, title: "{n} minutes without your phone", scale: { by: "time", base: 45 }, hint: "about 45 minutes", proof: "Screenshot of Screen Time showing the quiet stretch" },
  { id: "nosugar", level: "medium", skill: "craving", stat: "WIL", minutes: 10, title: "No sugar until tomorrow", note: true, proof: "What you ate instead, or a photo of it" },
  { id: "read20", level: "medium", skill: "reading", name: "Reading", stat: "INT", minutes: 25, title: "Read {n} pages", scale: { by: "time", base: 20 }, hint: "about 20 pages", proof: "A photo of the page you stopped at" },
  { id: "call", level: "medium", skill: "reachout", stat: "CHA", minutes: 10, title: "Call someone instead of texting them", note: true, proof: "Who you called, or a screenshot of the call" },
  { id: "thanks", level: "medium", skill: "thanks", stat: "CHA", minutes: 5, title: "Thank someone who helped you this week, out loud", note: true, proof: "Who you thanked, and for what" },
  // hard: some also at a place (location)
  { id: "run5", level: "hard", skill: "running", name: "A run", stat: "AGI", minutes: 30, title: "Run {n} km", scale: { by: "run", mult: 1 }, hint: "a real run for their level", needs: ["running", "zone2", "sprints"], proof: "Screenshot of the run (Strava, Apple Health, your watch)" },
  { id: "gym45", level: "hard", skill: "gym", stat: "STR", minutes: 45, title: "Train 45 minutes at a gym", place: "gym", needs: ["gym", "kettlebell"], proof: "A photo at the gym" },
  { id: "climb", level: "hard", skill: "boulder", stat: "STR", minutes: 60, title: "An hour of climbing or bouldering", place: "climbing", needs: ["boulder", "fingers"], proof: "A photo at the wall" },
  { id: "swim", level: "hard", skill: "swim", name: "Swimming", stat: "AGI", minutes: 30, title: "Swim {n} lengths", scale: { by: "body", base: 30 }, hint: "lengths, sized to their level", place: "pool", needs: ["swim"], proof: "A photo at the pool" },
  { id: "parkpush", level: "hard", skill: "pushups", ex: "pushup", name: "Push-ups in a park", stat: "STR", minutes: 20, title: "{n} push-ups in a park", scale: { by: "max", mult: 2 }, hint: "2× their max", place: "park", proof: "A photo in the park" },
  { id: "library", level: "hard", skill: "study", stat: "INT", minutes: 60, title: "Study 60 minutes in a library", place: "library", proof: "A photo of your books or notes there" },
  { id: "steps", level: "hard", skill: "walk", name: "Steps", stat: "VIT", minutes: 90, title: "Walk {n} steps today", scale: { by: "time", base: 12000 }, hint: "about 12,000", proof: "Screenshot of your step count" },
  { id: "cleanall", level: "hard", skill: "tidy", stat: "VIT", minutes: 45, title: "Clean your whole room, closet included", proof: "A photo of the clean room" },
  { id: "cook", level: "hard", skill: "cook", stat: "VIT", minutes: 60, title: "Cook a full meal for the people you live with", needs: ["cook", "helphome", "chores"], proof: "A photo of the meal on the table" },
  { id: "letter", level: "hard", skill: "reachout", stat: "CHA", minutes: 30, title: "Write a real letter to someone you care about", proof: "A photo of the letter (you can cover the words)" },
  // Old ones, still open on some players from before proof: they can be finished without proof, but not sent anymore.
  { id: "pushups150", level: "hard", skill: "pushups", ex: "pushup", legacy: true, stat: "STR", minutes: 25, title: "150 push-ups, any sets" },
  { id: "wallsit5", level: "hard", skill: "iso", ex: "wallSit", legacy: true, stat: "STR", minutes: 10, title: "5 minutes of wall sit in total" },
  { id: "burpees100", level: "hard", skill: "zone2", ex: "burpee", legacy: true, stat: "AGI", minutes: 20, title: "100 burpees, any sets" },
  { id: "cold3", level: "hard", skill: "coldshower", legacy: true, stat: "VIT", minutes: 5, title: "Three minutes of cold at the end of your shower" },
  { id: "nophone2h", level: "hard", skill: "nophone", legacy: true, stat: "WIL", minutes: 120, title: "Two hours without your phone" },
  { id: "study60", level: "hard", skill: "study", legacy: true, stat: "INT", minutes: 60, title: "One focused hour of study, phone in another room" },
];
export const trollById = Object.fromEntries(TROLLS.map((x) => [x.id, x]));
// What a troll quest trains (skill, and ex: the exercise it is), as { skill, minutes, ex, n }; null: nothing (your worst joke).
export function trollWork(x, player) {
  if (!x?.skill) return null;
  const n = trollAmount(x, player) ?? { pushups150: 150, wallsit5: 5, burpees100: 100 }[x.id] ?? null;
  if (x.ex && n) return { skill: x.skill, ex: x.ex, n: x.ex === "wallSit" ? n * 60 : n };
  return { skill: x.skill, minutes: x.scale?.by === "run" && n ? Math.round(n * 6) : x.minutes };
}
export const trollXp = (troll) => Math.max(3, Math.min(30, Math.round((troll?.minutes ?? 2) * 1.2)));

// The amount for this person: from their rank in the skill and their difficulty setting.
export function trollAmount(x, player) {
  if (!x?.scale) return null;
  const f = DIFF_FACTOR[difficultyOf(player)];
  const rankOf = (id) => player?.skills?.[id]?.rank ?? 0;
  const { by, base, mult } = x.scale;
  if (by === "max") return nice(MAX_PUSHUPS[rankOf("pushups")] * mult * f);
  if (by === "run") return Math.max(1, Math.round(RUN_KM[rankOf("running")] * mult * f * 2) / 2);
  if (by === "body") return nice(base * RANK_FACTOR[rankOf("pushups")] * f);
  return nice(base * f);
}
// The title as the receiver sees it ("15 push-ups"), or with a hint for the sender ("Push-ups: half their max").
const fmt = (n) => (n >= 1000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : String(n));
export const trollTitleFor = (x, player) => (x?.scale ? x.title.replace("{n}", fmt(trollAmount(x, player))) : x?.title ?? "");
export const trollTitleForSender = (x) => (x?.scale ? `${x.name} (${x.hint})` : x?.title ?? "");
export const trollNeedsProof = (x) => !!x && !x.legacy;
// How it's proven: "cam" (camera count, or a photo), "note" (a written answer, or a photo) or "photo".
export const trollProofKind = (x) => (x?.cam ? "cam" : x?.note ? "note" : "photo");
export const NOTE_MIN = 8;
export const NOTE_MAX = 280;
// Enough camera reps: 90% of the amount (the camera misses one now and then).
export const camEnough = (x, player, reps) => (reps ?? 0) >= Math.ceil((trollAmount(x, player) ?? 0) * 0.9);
export function trollProofOk(x, player, proof) {
  if (!trollNeedsProof(x)) return true;
  if (proof?.photo) return true;
  const kind = trollProofKind(x);
  if (kind === "cam") return camEnough(x, player, proof?.camReps);
  if (kind === "note") return String(proof?.note ?? "").trim().length >= NOTE_MIN;
  return false;
}

// Which `needs` troll quests you can get: you picked or trained one of the skills it needs.
export function trollsFor(player) {
  const mine = new Set([...interestSkills(player?.profile), ...Object.keys(player?.skills ?? {})]);
  return TROLLS.filter((x) => x.needs && !x.legacy && x.needs.some((s) => mine.has(s))).map((x) => x.id);
}
// Can this friend get it? Cards from before this (no `trolls`) only get the ones that need nothing.
export const trollAllowed = (x, card) => !x?.needs || (card?.trolls ?? []).includes(x.id);

// Open troll quests disappear after TROLL_DAYS; the sender gets the coins back.
export const trollEndsAt = (tr) => (tr?.atMs ?? 0) + TROLL_DAYS * 86400000;
export const trollExpired = (tr, now = Date.now()) => tr?.status !== "done" && now >= trollEndsAt(tr);

// Sender titles: earned by how many of your troll quests friends finished. Each gives coins back.
export { TROLL_TITLES };
export function trollTitle(done = 0) {
  return [...TROLL_TITLES].reverse().find((x) => done >= x.at) ?? null;
}
export const nextTrollTitle = (done = 0) => TROLL_TITLES.find((x) => done < x.at) ?? null;

// Your open troll quests in order: the first MAX_OPEN_TROLLS are active, the rest wait.
export function trollQueue(list = [], now = Date.now()) {
  const open = list.filter((x) => x.status !== "done" && !trollExpired(x, now)).sort((a, b) => (a.atMs ?? 0) - (b.atMs ?? 0));
  return { active: open.slice(0, MAX_OPEN_TROLLS), waiting: open.slice(MAX_OPEN_TROLLS) };
}
