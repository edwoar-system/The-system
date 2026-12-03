// The morning path (Learn → Philosophy, and the morning card on Quests): long morning lessons, one thinker a day,
// each adding a question to your toolbox. Progress: players.philoPath = { done: [ids], answers: { id: text } }.
//
// Lesson format (a template string per lesson, files path1–3):
//   @id, @who, @dates, @school (an existing school id, optional), @title, @hook
//   ## heading            → a section
//   plain lines           → paragraphs (a blank line ends one)
//   > line                → a highlighted line
//   - line                → a bullet
//   ~ word | reading | meaning → a key term (original word, transliteration, meaning)
//   @tool question | rule → the toolbox entry
//   @exercise, @reflect   → today's exercise and the reflection question
import part1 from "./path1";
import part2 from "./path2";
import { COMBOS as combos, LESSONS3 } from "./path3";

export function parseMorning(text) {
  const out = { sections: [] };
  let sec = null;
  let para = [];
  const flush = () => { if (para.length && sec) sec.blocks.push({ k: "p", text: para.join(" ") }); para = []; };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("@")) {
      flush();
      const sp = line.indexOf(" ");
      const key = line.slice(1, sp < 0 ? undefined : sp);
      const val = sp < 0 ? "" : line.slice(sp + 1).trim();
      if (key === "tool") { const [q, rule] = val.split("|").map((x) => x.trim()); out.tool = { q, rule }; } else out[key] = val;
      continue;
    }
    if (line.startsWith("## ")) { flush(); sec = { h: line.slice(3), blocks: [] }; out.sections.push(sec); continue; }
    if (!sec) { sec = { h: null, blocks: [] }; out.sections.push(sec); }
    if (line.startsWith("> ")) { flush(); sec.blocks.push({ k: "quote", text: line.slice(2) }); continue; }
    if (line.startsWith("- ")) { flush(); sec.blocks.push({ k: "bullet", text: line.slice(2) }); continue; }
    if (line.startsWith("~ ")) { flush(); const [word, reading, meaning] = line.slice(2).split("|").map((x) => x.trim()); sec.blocks.push({ k: "term", word, reading, meaning }); continue; }
    para.push(line);
  }
  flush();
  return out;
}

export const PATH = [...part1, ...part2, ...LESSONS3].map(parseMorning);
export const pathById = Object.fromEntries(PATH.map((l) => [l.id, l]));
export const COMBOS = combos;
export const comboById = Object.fromEntries(COMBOS.map((c) => [c.id, c]));

// Reading time: about 200 words a minute.
export const readMinutes = (l) => Math.max(3, Math.round(l.sections.flatMap((s) => s.blocks).map((b) => `${b.text ?? ""} ${b.meaning ?? ""}`).join(" ").split(/\s+/).length / 200));

const doneOf = (player) => new Set(player?.philoPath?.done ?? []);
// The next lesson: the first one not read yet (the path loops back to the toolbox once everything is read).
export function nextLesson(player) {
  const done = doneOf(player);
  return PATH.find((l) => !done.has(l.id)) ?? null;
}
export const pathDone = (player, id) => doneOf(player).has(id);
export const pathCount = (player) => PATH.filter((l) => doneOf(player).has(l.id)).length;
// Your toolbox: the questions of the lessons you've read, in path order.
export const myTools = (player) => PATH.filter((l) => l.tool && l.id !== "toolbox" && doneOf(player).has(l.id));

// A lesson you paste in yourself (from a book, a class, another app): the first line is the title, numbered lines
// ("1. …") start sections, "Today's exercise" and "Reflection" become the exercise and the question. Every other
// non-empty line is a paragraph. Stored in players/{uid}/philoOwn/{id} as { title, text, at }.
export function parsePasted(text, fallbackTitle = "") {
  const lines = String(text ?? "").split("\n").map((x) => x.trim());
  const first = lines.findIndex((x) => x);
  const title = (lines[first] ?? fallbackTitle).replace(/^morning philosophy\s*[—–-]\s*/i, "") || fallbackTitle;
  const out = { id: null, own: true, who: title, title, sections: [] };
  let sec = { h: null, blocks: [] };
  let mode = "text";
  const ex = [];
  const re = [];
  for (const line of lines.slice(first + 1)) {
    if (!line || /^[⸻—–_\-*]{1,}$/.test(line)) continue;
    if (/^today.s exercise/i.test(line)) { mode = "exercise"; const rest = line.replace(/^today.s exercise\s*[—–:-]?\s*/i, ""); if (rest) ex.push(rest); continue; }
    if (/^reflection\b/i.test(line)) { mode = "reflect"; continue; }
    if (mode === "exercise") { ex.push(line); continue; }
    if (mode === "reflect") { re.push(line); continue; }
    if (/^\d{1,2}\.\s+\S/.test(line) && line.length < 90) {
      if (sec.blocks.length || sec.h) out.sections.push(sec);
      sec = { h: line, blocks: [] };
      continue;
    }
    if (!out.hook && !out.sections.length && !sec.h && !sec.blocks.length) { out.hook = line; continue; }
    sec.blocks.push({ k: "p", text: line });
  }
  if (sec.blocks.length || sec.h) out.sections.push(sec);
  if (ex.length) out.exercise = ex.join("\n");
  if (re.length) out.reflect = re.join("\n");
  return out;
}
