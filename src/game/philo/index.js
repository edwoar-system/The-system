// All philosophy schools and lessons you can read in the app (Learn → Philosophy). Content lives in one
// file per school, in the text format of parse.js. Lessons are counted by position for progress, so only
// ever add new lessons at the end of a school.
import { parseDeep, parseSchools } from "./parse";
import stoicism from "./stoicism";
import taoism from "./taoism";
import absurdism from "./absurdism";
import buddhism from "./buddhism";
import greeks from "./greeks";
import east from "./east";
import thinking from "./thinking";
import pragmatism from "./pragmatism";
import cynicism from "./cynicism";
import transcendentalism from "./transcendentalism";
import deep from "./deep";

const parsed = parseDeep(deep, parseSchools([stoicism, taoism, absurdism, buddhism, greeks, east, thinking, pragmatism, cynicism, transcendentalism].join("\n")));
// The first four keep their old place; the rest follow in a reading order that makes sense.
const ORDER = ["stoicism", "socrates", "aristotle", "epicurus", "cynicism", "taoism", "confucius", "buddhism", "japan", "transcendentalism", "pragmatism", "absurdism", "thinking"];
export const SCHOOLS = ORDER.map((id) => parsed.find((s) => s.id === id)).filter(Boolean);
export const schoolById = Object.fromEntries(SCHOOLS.map((s) => [s.id, s]));
export const LESSON_COUNT = SCHOOLS.reduce((n, s) => n + s.lessons.length, 0);

// Life situations → the lessons that help, for yourself or a friend.
export const SITUATIONS = [
  { id: "heartbreak", refs: [["buddhism", 7], ["japan", 3], ["stoicism", 0], ["absurdism", 6]] },
  { id: "procrastination", refs: [["stoicism", 5], ["stoicism", 6], ["stoicism", 3], ["aristotle", 1], ["taoism", 9]] },
  { id: "anger", refs: [["stoicism", 2], ["buddhism", 0], ["stoicism", 1], ["confucius", 2]] },
  { id: "worry", refs: [["stoicism", 10], ["stoicism", 0], ["epicurus", 4], ["buddhism", 3]] },
  { id: "comparing", refs: [["taoism", 3], ["confucius", 2], ["epicurus", 2], ["japan", 0]] },
  { id: "lost", refs: [["absurdism", 2], ["japan", 4], ["absurdism", 0], ["absurdism", 7]] },
  { id: "decision", refs: [["thinking", 3], ["aristotle", 2], ["absurdism", 3], ["thinking", 0]] },
  { id: "failure", refs: [["stoicism", 8], ["absurdism", 1], ["taoism", 5], ["japan", 2]] },
  { id: "stress", refs: [["stoicism", 4], ["buddhism", 3], ["taoism", 8], ["stoicism", 9]] },
  { id: "friend", refs: [["thinking", 5], ["confucius", 1], ["aristotle", 3], ["thinking", 1]] },
];

export { PROBLEMS, problemById } from "./problems";

// Every thinker of every school, for the philosopher of the morning.
export const THINKERS = SCHOOLS.flatMap((s) => s.thinkers ?? []);

// Today's thinker: one a day, in a fixed shuffled order, from your picked schools if you picked any.
// The daily-quote schools you pick in Tune (game/quotes.js) → philosophy schools.
const FROM_QUOTES = { greek: ["socrates", "aristotle", "epicurus"], warrior: ["japan"], confucian: ["confucius"] };
export const philoSchoolsOf = (picked = []) => [...new Set((picked ?? []).flatMap((s) => FROM_QUOTES[s] ?? [s]))];

export function thinkerOfDay(dateKey, picked = []) {
  const schools = philoSchoolsOf(picked);
  const pool = schools.length ? THINKERS.filter((x) => schools.includes(x.school)) : THINKERS;
  const list = pool.length ? pool : THINKERS;
  const day = Math.floor(new Date(`${dateKey}T12:00:00`).getTime() / 86400000);
  const i = ((day * 7919) % list.length + list.length) % list.length;
  const x = list[i];
  const s = schoolById[x.school];
  return { ...x, schoolName: s.name, question: s.ask?.length ? s.ask[day % s.ask.length] : null };
}
