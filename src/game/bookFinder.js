// Finding a book (Dec 28, Edward: "make different ways to organize them, to sort them, so people can find them
// easier, as well as search books"). Pure: Library.js draws it.
//   Search: every word you type must be somewhere: title, author, year, what kind of book, where it's from, its
//   themes or its one-line hook ("russian short", "stoic", "japan", "love 1848").
//   Sort: suggested (the three steps: start here, next step, the big ones), shortest first, title, author, oldest,
//   newest. Filters: chips in four groups. Within a group any chip counts (Novels or Stories); between groups all
//   must (Russian and under an hour).
import { BOOKS } from "./library";
import { hasText, kindOf, minutesFor, startWpm, textOf } from "./books";

export const KINDS = ["novel", "short", "stories", "philosophy", "nonfiction", "scripture"];
export const FROMS = ["russia", "europe", "america", "asia", "ancient"];
export const LENGTHS = ["lt1h", "h1to3", "gt3h"];
export const STATES = ["unread", "reading", "done"];
export const SORTS = ["suggested", "short", "title", "author", "old", "new"];
export const FILTER_GROUPS = { length: LENGTHS, kind: KINDS, from: FROMS, here: ["inapp"], state: STATES };

// What the first 27 books are (the newer ones carry their own kind, from and themes, game/libraryMore.js).
// kind: novel | short (a novella or one story) | stories (a collection) | philosophy | nonfiction | scripture (the holy books).
const TAGS = {
  underground: { kind: "short", from: ["russia"], themes: ["freedom", "pride", "loneliness", "absurd", "existentialism"] },
  crime: { kind: "novel", from: ["russia"], themes: ["guilt", "murder", "morality", "poverty", "redemption"] },
  karamazov: { kind: "novel", from: ["russia"], themes: ["faith", "family", "morality", "murder", "god"] },
  whitenights: { kind: "short", from: ["russia"], themes: ["love", "loneliness", "dreams", "summer"] },
  stranger: { kind: "short", from: ["europe"], themes: ["absurd", "death", "honesty", "existentialism", "camus"] },
  sisyphus: { kind: "philosophy", from: ["europe"], themes: ["absurd", "meaning", "suicide", "existentialism", "camus"] },
  plague: { kind: "novel", from: ["europe"], themes: ["solidarity", "death", "absurd", "epidemic", "camus"] },
  metamorphosis: { kind: "short", from: ["europe"], themes: ["family", "alienation", "absurd", "work"] },
  trial: { kind: "novel", from: ["europe"], themes: ["guilt", "power", "absurd", "law"] },
  ivan: { kind: "short", from: ["russia"], themes: ["death", "meaning", "illness", "life"] },
  meditations: { kind: "philosophy", from: ["ancient"], themes: ["stoicism", "self-discipline", "death", "calm"] },
  enchiridion: { kind: "philosophy", from: ["ancient"], themes: ["stoicism", "control", "calm"] },
  shortness: { kind: "philosophy", from: ["ancient"], themes: ["stoicism", "time", "life"] },
  taoteching: { kind: "philosophy", from: ["asia", "ancient"], themes: ["taoism", "nature", "simplicity", "china"] },
  socrates: { kind: "philosophy", from: ["ancient"], themes: ["death", "justice", "courage", "socrates", "greek"] },
  zarathustra: { kind: "philosophy", from: ["europe"], themes: ["meaning", "overman", "god", "nietzsche"] },
  walden: { kind: "nonfiction", from: ["america"], themes: ["nature", "simplicity", "freedom", "solitude"] },
  selfreliance: { kind: "philosophy", from: ["america"], themes: ["independence", "trust yourself", "transcendentalism"] },
  confession: { kind: "philosophy", from: ["russia"], themes: ["meaning", "faith", "depression", "life"] },
  bookoftea: { kind: "nonfiction", from: ["asia"], themes: ["japan", "tea", "beauty", "simplicity", "zen"] },
  callwild: { kind: "short", from: ["america"], themes: ["nature", "survival", "adventure", "dogs", "wild"] },
  jekyll: { kind: "short", from: ["europe"], themes: ["duality", "horror", "science", "evil"] },
  dorian: { kind: "novel", from: ["europe"], themes: ["beauty", "morality", "art", "youth"] },
  frankenstein: { kind: "novel", from: ["europe"], themes: ["creation", "loneliness", "horror", "science"] },
  montecristo: { kind: "novel", from: ["europe"], themes: ["revenge", "adventure", "prison", "justice"] },
  alps: { kind: "nonfiction", from: ["europe"], themes: ["mountains", "climbing", "adventure", "matterhorn"] },
  bartleby: { kind: "short", from: ["america"], themes: ["work", "absurd", "refusal", "office"] },
};
// Names that don't sort by their last word.
const SORT_AS = { "Marcus Aurelius": "Marcus Aurelius", "Okakura Kakuzō": "Okakura" };
// What people type → what the tags say.
const SAME = {
  russian: "russia", american: "america", european: "europe", english: "europe", german: "europe", french: "europe", asian: "asia",
  japanese: "japan", chinese: "china", greek: "ancient", roman: "ancient", stoic: "stoicism", stoics: "stoicism", taoist: "taoism",
  existential: "existentialism", absurdism: "absurd", absurdist: "absurd", scary: "horror", spooky: "horror", "sci-fi": "science fiction",
  scifi: "science fiction", novella: "short", story: "stories", essays: "nonfiction", essay: "nonfiction", philosopher: "philosophy",
  religious: "religion", islamic: "islam", christian: "christianity", jewish: "judaism", hebrew: "judaism", gospels: "gospel", psalm: "psalms", surah: "islam",
};

export const tagsOf = (b) => ({ kind: b?.kind ?? TAGS[b?.id]?.kind ?? "novel", from: b?.from ?? TAGS[b?.id]?.from ?? [], themes: b?.themes ?? TAGS[b?.id]?.themes ?? [] });

// "c. 400 BC" → −400, "399 BC" → −399, 180 → 180.
export function yearNum(y) {
  const s = String(y ?? "");
  const n = Number((s.match(/\d+/) ?? ["0"])[0]);
  return /bc/i.test(s) ? -n : n;
}
// Minutes for the whole book at your speed: words for the books in the app, ~250 words a page for the rest.
export function bookMinutes(b, player = null) {
  const text = textOf(b.id);
  const wpm = player?.readWpm?.[kindOf(b.id)] ?? startWpm(b.id);
  return text ? minutesFor(text.words, wpm) : Math.round(((Number(b.pages) || 100) * 250) / wpm);
}
export const lengthOf = (min) => (min < 60 ? "lt1h" : min <= 180 ? "h1to3" : "gt3h");
// Finished, started (in the reader, or as your book), or not yet.
export function stateOf(b, player) {
  if ((player?.booksDone ?? []).includes(b.id)) return "done";
  const pct = Number(player?.books?.[b.id]?.pct) || 0;
  if ((pct > 0 && pct < 0.995) || player?.reading?.bookId === b.id) return "reading";
  return "unread";
}
const authorKey = (a) => { const s = String(a ?? ""); return (SORT_AS[s] ?? s.split(/\s+/).pop()).toLowerCase(); };
const titleKey = (t) => String(t ?? "").toLowerCase().replace(/^(the|a|an)\s+/, "");

export const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Everything a search can find a book by. words = t.library.find (kind and place names, so "novels" finds novels).
function haystack(b, words = {}) {
  const tg = tagsOf(b);
  return norm([
    b.title, b.author, String(b.year), tg.kind, words.kinds?.[tg.kind], ...tg.from, ...tg.from.map((f) => words.froms?.[f]), ...tg.themes, b.line,
  ].filter(Boolean).join(" | "));
}
export function matches(b, query, words = {}) {
  const hay = haystack(b, words);
  const toks = norm(query).split(/[^a-z0-9-]+/).filter((x) => x.length >= 2);
  return toks.every((w) => hay.includes(w) || (SAME[w] && hay.includes(SAME[w])) || (w.endsWith("s") && hay.includes(w.slice(0, -1))));
}

// Does a book pass the chips? Within a group any; between groups all.
export function passes(b, player, filters = []) {
  const on = new Set(filters);
  const tg = tagsOf(b);
  const pick = (list) => list.filter((x) => on.has(x));
  const len = pick(LENGTHS);
  if (len.length && !len.includes(lengthOf(bookMinutes(b, player)))) return false;
  const kinds = pick(KINDS);
  if (kinds.length && !kinds.includes(tg.kind)) return false;
  const froms = pick(FROMS);
  if (froms.length && !froms.some((f) => tg.from.includes(f))) return false;
  if (on.has("inapp") && !hasText(b.id)) return false;
  const states = pick(STATES);
  if (states.length && !states.includes(stateOf(b, player))) return false;
  return true;
}

const GROUP_RANK = { start: 0, next: 1, big: 2, holy: 3 };
export function sortBooks(list, sort, player = null) {
  const by = {
    suggested: (a, b) => (GROUP_RANK[a.group ?? "next"] - GROUP_RANK[b.group ?? "next"]) || a.pages - b.pages,
    short: (a, b) => bookMinutes(a, player) - bookMinutes(b, player) || titleKey(a.title).localeCompare(titleKey(b.title)),
    title: (a, b) => titleKey(a.title).localeCompare(titleKey(b.title)),
    author: (a, b) => authorKey(a.author).localeCompare(authorKey(b.author)) || yearNum(a.year) - yearNum(b.year),
    old: (a, b) => yearNum(a.year) - yearNum(b.year),
    new: (a, b) => yearNum(b.year) - yearNum(a.year),
  }[sort] ?? (() => 0);
  return [...list].sort(by);
}

// The books for a search, a sort and chips.
export function findBooks(player, { q = "", sort = "suggested", filters = [] } = {}, words = {}, books = BOOKS) {
  const hit = books.filter((b) => (!q.trim() || matches(b, q, words)) && passes(b, player, filters));
  return sortBooks(hit, sort, player);
}
// How many books each chip would leave, given the rest of what's chosen (a chip that would leave nothing is dimmed).
export function chipCounts(player, { q = "", filters = [] } = {}, words = {}, books = BOOKS) {
  const out = {};
  for (const [, list] of Object.entries(FILTER_GROUPS)) {
    for (const f of list) {
      const others = filters.filter((x) => !list.includes(x));
      out[f] = books.filter((b) => (!q.trim() || matches(b, q, words)) && passes(b, player, [...others, f])).length;
    }
  }
  return out;
}
