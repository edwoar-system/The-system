// All philosophy schools and lessons you can read in the app (Learn → Philosophy). Content lives in one
// file per school, in the text format of parse.js. Lessons are counted by position for progress, so only
// ever add new lessons at the end of a school.
import { parseSchools } from "./parse";
import stoicism from "./stoicism";
import taoism from "./taoism";
import absurdism from "./absurdism";
import buddhism from "./buddhism";
import greeks from "./greeks";
import east from "./east";
import thinking from "./thinking";

const parsed = parseSchools([stoicism, taoism, absurdism, buddhism, greeks, east, thinking].join("\n"));
// The first four keep their old place; the rest follow in a reading order that makes sense.
const ORDER = ["stoicism", "socrates", "aristotle", "epicurus", "taoism", "confucius", "buddhism", "japan", "absurdism", "thinking"];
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
