// Grows with you (Dec 2026): a new player starts with a calm app (the Now card, the main quests, the + QUEST
// button, level and coins) and the rest appears day by day as they play, each thing once with a short "NEW"
// card that says what it is (Got it / Not for me). Nothing is asked up front.
//
// players.reveal   "grow" (new players, set when the doc is made) | "all" (absent = everything, so players from
//                  before this keep the app they know)
// players.playDays { n, last }: days with at least one quest done (counted in completeQuest)
// players.shows    { [feature]: true | false }: your own choice per feature, beats the day it comes
// players.seenNew  [feature ids]: NEW cards already shown
//
// Each feature: the play day it appears on, where it lives (for the Settings list).
export const FEATURES = [
  { id: "bodyreport", day: 2, where: "quests", quiet: true }, // the muscles report after a workout quest
  { id: "side", day: 2, where: "quests" },     // the side quest
  { id: "todos", day: 2, where: "quests" },    // your to-do list
  { id: "goals", day: 3, where: "quests" },    // today's goals
  { id: "routine", day: 3, where: "quests" },  // the morning routine on the board (Start the day)
  { id: "checkin", day: 3, announce: 2, where: "quests" }, // the morning check-in (said the day before: it pops up in the morning)
  { id: "urgent", day: 3, where: "quests" },   // + QUEST → an urgent quest
  { id: "questcheck", day: 4, where: "quests", quiet: true }, // "how did it go / did you cheat" after a quest
  { id: "evening", day: 4, where: "quests" },  // the evening journal and the end-of-day checklist
  { id: "review", day: 4, where: "quests" },   // the day review (a grade for the day)
  { id: "weather", day: 4, where: "quests" },  // where you are + the weather line
  { id: "week", day: 5, where: "quests" },     // active days this week + plans this week
  { id: "agenda", day: 5, where: "quests" },   // your agenda inside the main quests
  { id: "nudges", day: 5, where: "quests" },   // the commute tap and "come back to it" asks
  { id: "bestself", day: 6, where: "quests" }, // "what would the best version of you do now?"
  { id: "taper", day: 6, where: "skills" },    // slowly stop (social media, gaming, sweets…)
  { id: "thought", day: 6, where: "quests" },  // the question of the day on the board (Learn › Question of the day)
  { id: "moretime", day: 7, where: "quests" }, // buy more time for the main quests
  { id: "more", day: 7, where: "quests" },     // + QUEST → spread it out, something's different
  { id: "penalty", day: 7, where: "status" },  // set up your system: the Penalty Zone (still off unless you pick it)
  { id: "programs", day: 8, where: "quests" }, // programs, challenges and rank trials (Skills and the board)
];
export const featureById = Object.fromEntries(FEATURES.map((f) => [f.id, f]));
export const REVEAL_MODES = ["grow", "all"];

export const revealMode = (player) => (player?.reveal === "grow" ? "grow" : "all");

// Which day of playing today is: days you played before, plus today (if today isn't counted yet).
export function playDay(player, today) {
  const p = player?.playDays ?? {};
  const n = Math.max(0, Number(p.n) || 0);
  return p.last === today ? Math.max(1, n) : n + 1;
}

// Is this feature on for this player today?
export function shows(player, id, today) {
  const own = player?.shows?.[id];
  if (own === true || own === false) return own;
  if (revealMode(player) === "all") return true;
  const f = featureById[id];
  if (!f) return true;
  return playDay(player, today) >= f.day;
}

// The next NEW card: a feature that came by its day (or is announced the day before, `announce`) and hasn't
// been shown yet. Only in "grow"; one at a time, in the order above.
export function nextNew(player, today) {
  if (revealMode(player) !== "grow") return null;
  const seen = new Set(player?.seenNew ?? []);
  const day = playDay(player, today);
  return FEATURES.find((f) => !f.quiet && (f.announce ?? f.day) <= day && !seen.has(f.id) && player?.shows?.[f.id] !== false) ?? null;
}

// What playing one more day adds (for completeQuest): counts each day once.
export function playDayUp(player, today) {
  const p = player?.playDays ?? {};
  if (p.last === today) return null;
  return { playDays: { n: (Number(p.n) || 0) + 1, last: today } };
}

// What comes next (Settings): the features still to come, with the day they come.
export const comingUp = (player, today) => (revealMode(player) === "grow"
  ? FEATURES.filter((f) => !shows(player, f.id, today)).map((f) => ({ ...f, inDays: Math.max(0, f.day - playDay(player, today)) }))
  : []);
