// Observer lines, the way Omniscient Reader's Viewpoint writes its constellations' messages: square brackets, the
// observer called by its modifier in quotes ("[The constellation 'Maritime War God' nods his head.]"), and a
// lively verb that changes from message to message. Friends are observers: they're known by the title they wear.
// Watching doesn't show the title; instead it can say something about who it is, like ORV's
// "[The constellation who likes to change sex is giggling.]": "A certain observer who climbs walls is watching you."
// That hint comes from the watcher's own card (their strongest skill if they show skills, else their strongest
// attribute if they show those, else nothing). Pure: lib/observers.js sends and receives the events.
import { privacySettings } from "./social";
import { skillById } from "./guild";
import { skillView } from "./skills";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
// A small stable pick, so one event always reads the same.
export const pick = (list, key) => {
  if (!Array.isArray(list)) return list;
  let h = 0;
  for (const c of String(key ?? "")) h = (h * 31 + c.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
};

// The hint about you that goes with your events: "s:<skill>" or "t:<STAT>" (or null).
export function observerHint(player) {
  const p = privacySettings(player);
  if (p.skills && player?.skills) {
    let best = null;
    let bestScore = 0;
    for (const [id, e] of Object.entries(player.skills)) {
      if (!skillById[id] || !e) continue;
      // Highest rank wins; between equal ranks, the one trained most.
      const score = (skillView(id, e).rank ?? 0) * 1000 + Math.min(999, Number(e.sessions ?? 0));
      if (score > bestScore) { best = id; bestScore = score; }
    }
    if (best) return `s:${best}`;
  }
  if (p.stats && player?.statXp) {
    let best = null;
    let max = 0;
    for (const [k, v] of Object.entries(player.statXp)) if (Number(v) > max) { best = k; max = Number(v); }
    if (best) return `t:${best}`;
  }
  return null;
}
// The words for a hint: "who climbs walls", "with an unbending will".
export function hintText(hint) {
  const h = String(hint ?? "");
  if (h.startsWith("s:")) {
    const id = h.slice(2);
    const words = t.observers.hints.skills[id];
    if (words) return words;
    const stat = skillById[id]?.stat;
    return t.observers.hints.stats[stat] ?? null;
  }
  if (h.startsWith("t:")) return t.observers.hints.stats[h.slice(2)] ?? null;
  return null;
}

// Who it's from: "The observer 'Boss Slayer'" (a leading "The" dropped, so "The Awakened" reads 'Awakened'),
// or without a title "An observer who climbs walls", or just "A certain observer".
export function observerName(title, hint) {
  if (title) return fill(t.observers.named, { title: String(title).replace(/^the\s+/i, "") });
  const h = hintText(hint);
  return h ? fill(t.observers.hinted, { hint: h }) : t.observers.nameless;
}

// One event as a System line (the System popup and the list add the square brackets).
export function eventLine(e) {
  const key = e.id ?? e.atMs ?? "";
  if (e.kind === "sponsor") return fill(pick(t.observers.sponsored, key), { who: observerName(e.title, e.hint), n: e.amount });
  if (e.kind === "react") return fill(pick(t.observers.reacts[e.emotion] ?? t.observers.reacts.curious, key), { who: observerName(e.title, e.hint) });
  // Watching never shows the title; a hint about who it is, if there is one.
  const h = hintText(e.hint);
  return fill(pick(t.observers.watching, key), { who: h ? fill(t.observers.certain, { hint: h }) : t.observers.nameless });
}
// New events for the System message: watches grouped into one line ("A few observers are watching you").
export function eventLines(list) {
  const watches = list.filter((e) => e.kind !== "sponsor" && e.kind !== "react");
  const rest = list.filter((e) => e.kind === "sponsor" || e.kind === "react").map(eventLine);
  const w = watches.length === 0 ? [] : watches.length === 1 ? [eventLine(watches[0])]
    : watches.length <= 3 ? [t.observers.fewWatching] : [fill(t.observers.manyWatching, { n: watches.length })];
  return [...rest, ...w];
}
