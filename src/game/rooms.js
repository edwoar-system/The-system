// Only what you use is big. A screen with many rooms (Learn's shelves) shows the ones you opened lately as big
// cards and the rest as small buttons under "More": everything stays one tap away, but a new player isn't buried.
// used = { id: last opened (ms) }, kept on the phone (lib/rooms.js). Pure.
import { LANGUAGE_SKILLS } from "./languages";

export const ROOM_DAYS = 21; // opened within this many days = yours
export const MIN_BIG = 2; // a new player still gets a couple of big ones (the defaults)

export function splitRooms(ids, used = {}, now = Date.now(), defaults = []) {
  const fresh = (id) => used[id] > 0 && now - used[id] < ROOM_DAYS * 86400000;
  const big = ids.filter(fresh);
  // A starting room you put away (used -1, long-press) stays under More.
  for (const id of defaults) if (big.length < MIN_BIG && ids.includes(id) && !big.includes(id) && !(used[id] < 0)) big.push(id);
  const order = (id) => ids.indexOf(id);
  big.sort((a, b) => order(a) - order(b));
  return { big, small: ids.filter((id) => !big.includes(id)) };
}

// Learn's starting rooms from what you told the System: languages, philosophy, training, else courses.
const LANG_SKILLS = LANGUAGE_SKILLS;
export function learnDefaults(skills = []) {
  const has = (list) => skills.some((s) => list.includes(s));
  const out = [];
  if (has(LANG_SKILLS)) out.push("languages");
  if (has(["philosophy", "stoic"])) out.push("philosophy");
  if (has(["reading"])) out.push("library");
  if (has(["poetry", "writing"])) out.push("poems");
  if (has(["gym", "pushups", "pullups", "core", "stretch", "planche", "handstand", "frontlever"])) out.push("workouts");
  if (has(["philosophy", "stoic", "journal", "meditation"])) out.push("thoughts");
  out.push("courses", "philosophy", "word");
  return [...new Set(out)];
}
