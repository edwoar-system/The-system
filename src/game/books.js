// The reader (Learn → Books and poems → a book → Read it here): pure rules. Which books have their whole text in the
// app (game/bookTexts.js, generated with the files), where the files are, reading speed, progress and time left, and
// the reader's settings. lib/books.js loads and saves; components/Reader.js draws.
//
// What reads well, and why the reader looks the way it does (Dec 27, Edward: "research what reads well, like an
// e-reader"):
// - Pages, not one long scroll: readers who page build a better picture of the whole text and go back more
//   strategically (Haverkamp et al. 2023), and scrolling hurts people with a smaller working memory (Sanchez & Wiley
//   2009). Scrolling stays an option.
// - Lines of about 45–75 characters are the comfortable range (Dyson; Bringhurst's 66): a phone in portrait gives the
//   short end of it; on a wide screen the column stops at ~34 em.
// - Line height 1.5 by default (WCAG 1.4.12's spacing), 1.35–1.7 to choose; left-aligned (no hyphenation here, so
//   justified text would leave holes), first lines indented, no gaps between paragraphs, like a printed book.
// - Literata, the typeface made for Google Play Books (OFL), loaded only when the reader opens.
// - Light pages read faster and more accurately in daylight (the "positive polarity advantage", Piepenbrock et al.
//   2013), dark ones are kinder at night: auto = sepia by day, night after 20:00.
// - Time left learns your own speed; it starts from 260 words a minute for fiction, 238 for non-fiction (Brysbaert
//   2019, 190 studies).
import { BOOK_TEXTS } from "./bookTexts";

export const SITE = "https://edwoar-system.github.io/The-system";
export const WPM = { fiction: 260, nonfiction: 238 };
const NONFICTION = new Set(["meditations", "enchiridion", "shortness", "taoteching", "socrates", "zarathustra", "walden", "selfreliance", "confession", "bookoftea", "alps", "prophet", "symposium", "bushido", "consolation", "bible", "quran"]);

export const hasText = (id) => !!BOOK_TEXTS[id];
export const textOf = (id) => (BOOK_TEXTS[id] ? { id, ...BOOK_TEXTS[id] } : null);
export const kindOf = (id) => (NONFICTION.has(id) ? "nonfiction" : "fiction");
// Other editions of a book: id → [{ id, lang | plain }]. The German original of Die Verwandlung is a book of its own
// (its own place and progress). `plain` = the same chapters in plainer words (the Tao Te Ching next to Legge): one
// progress for the two, and the reader's menu switches between them at the chapter you're in.
export const EDITIONS = {
  metamorphosis: [{ id: "metamorphosis-de", lang: "de" }],
  taoteching: [{ id: "taoteching-plain", plain: true }],
};
// The library book an edition belongs to, and the plain version of a book (null when it has none). An edition in
// another language has no plain version of its own.
export const baseOf = (id) => Object.keys(EDITIONS).find((b) => EDITIONS[b].some((e) => e.id === id)) ?? id;
export function plainOf(id) {
  const base = baseOf(id);
  const plain = EDITIONS[base]?.find((e) => e.plain)?.id ?? null;
  return plain && hasText(plain) && (id === base || id === plain) ? plain : null;
}

// Where the files are: the website's own folder on the web (so the test site reads its own copies), the live site
// in the app.
export function bookUrl(file, base = null) {
  return `${base ?? SITE}/books/${file}`;
}

// ---- speed ----
export function startWpm(id) {
  return WPM[kindOf(id)];
}
// One page read: words on it and the seconds it took. Pages read much faster than 2.5× or slower than a third of
// your speed (skipping, or put down) don't count. The speed moves a tenth of the way each page.
export function learnWpm(wpm, words, seconds) {
  const cur = Number(wpm) || 250;
  if (!(words > 20) || !(seconds > 3)) return cur;
  const now = (words / seconds) * 60;
  if (now > cur * 2.5 || now < cur / 3) return cur;
  return Math.round(Math.max(80, Math.min(900, cur + (now - cur) * 0.1)));
}
export const minutesFor = (words, wpm) => Math.max(0, Math.round((Number(words) || 0) / (Number(wpm) || 250)));
// "3 h 20 min", "12 min", "under a minute"
export function timeText(min, t) {
  if (min < 1) return t.lessMin;
  if (min < 60) return t.min.replace("{n}", String(min));
  const h = Math.floor(min / 60);
  const m = Math.round((min - h * 60) / 5) * 5;
  return (m ? t.hMin.replace("{m}", String(m)) : t.h).replace("{h}", String(h));
}

// ---- progress ----
// Words before chapter i, from the index.
export function wordsBefore(index, i) {
  let w = 0;
  for (let k = 0; k < Math.min(i, index?.ch?.length ?? 0); k++) w += index.ch[k].w || 0;
  return w;
}
// How far through the book (0–1) at chapter i, `frac` of the way through it.
export function bookPct(index, i, frac) {
  const total = index?.words || 1;
  const w = wordsBefore(index, i) + (index?.ch?.[i]?.w || 0) * Math.max(0, Math.min(1, frac));
  return Math.max(0, Math.min(1, w / total));
}
export function wordsLeft(index, i, frac) {
  return Math.max(0, (index?.words || 0) - bookPct(index, i, frac) * (index?.words || 0));
}
// A chapter's name for lists: "I. Into the Primitive", "Economy · part 2 of 6".
export function chapterName(ch, t) {
  if (!ch) return "";
  const base = ch.s ? (ch.t ? `${ch.t}. ${ch.s}` : ch.s) : ch.t || t.untitled;
  if (!ch.n) return base;
  const [a, b] = String(ch.n).split("/");
  return `${base} · ${t.partOf.replace("{a}", a).replace("{b}", b)}`;
}
// The part (Part I, Book II…) above a chapter, when it changes: for the contents list.
export function groupLabel(ch) {
  return ch?.c?.length ? ch.c.join(" › ") : null;
}

// ---- the text ----
// A paragraph string → runs: [{ t, i, b }] (only <i> and <b> exist in the files), and in the Bible [{ v: "12" }] = the
// number of the verse that starts there (<v>12</v>).
export function runs(s) {
  const out = [];
  let i = false;
  let b = false;
  for (const part of String(s ?? "").split(/(<v>\d+<\/v>|<\/?[ib]>)/)) {
    if (part.startsWith("<v>")) out.push({ v: part.slice(3, -4) });
    else if (part === "<i>") i = true;
    else if (part === "</i>") i = false;
    else if (part === "<b>") b = true;
    else if (part === "</b>") b = false;
    else if (part) out.push({ t: part, i, b });
  }
  return out;
}
// The runs with the characters from–to marked ({ on: true }): the sentence that is being read aloud.
export function markRuns(list, from, to) {
  const out = [];
  let at = 0;
  for (const r of list) {
    if (r.v) { out.push(r); continue; }
    const a = at;
    at += r.t.length;
    const x = Math.max(a, from);
    const y = Math.min(at, to);
    if (x >= y) { out.push(r); continue; }
    if (x > a) out.push({ ...r, t: r.t.slice(0, x - a) });
    out.push({ ...r, t: r.t.slice(x - a, y - a), on: true });
    if (y < at) out.push({ ...r, t: r.t.slice(y - a) });
  }
  return out;
}
export const plain = (s) => String(s ?? "").replace(/<v>\d+<\/v>/g, "").replace(/<\/?[ib]>/g, "");
// A verse number as small raised figures (Literata has them): 12 → ¹².
export const raised = (n) => [...String(n)].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)] ?? "").join("");
// What a block says, as plain text (reading aloud, saving a quote): a paragraph, a verse, a quote, lines of a poem.
export function blockText(b) {
  if (typeof b === "string") return plain(b);
  if (b?.v) return b.v.map((l) => plain(l).trim()).join("\n");
  return plain(b?.h ?? b?.q ?? b?.a ?? b?.m ?? b?.n ?? "");
}
// Words in a block (for words per page).
export function blockWords(b) {
  if (typeof b === "string") return plain(b).split(/\s+/).filter(Boolean).length;
  return blockText(b).split(/\s+/).filter(Boolean).length;
}

// ---- the holy books ----
// Where a block is, the way you'd look it up: "Genesis 1:3", "Genesis 1:3–5", "Quran 2:255". null in other books.
export function verseRef(id, ch, blocks, p) {
  const b = blocks?.[p];
  if (b == null || !ch) return null;
  if (id === "quran") return b.a != null ? `Quran ${String(ch.t).replace(/\D+/g, "")}:${b.n}` : null;
  if (id !== "bible") return null;
  const nums = (x) => [...(typeof x === "string" ? x : (x?.v ?? []).join(" ")).matchAll(/<v>(\d+)<\/v>/g)].map((m) => Number(m[1]));
  let list = nums(b);
  // A paragraph that starts in the middle of a verse belongs to the one before it.
  const starts = /^\s*<v>/.test(typeof b === "string" ? b : b?.v?.[0] ?? "");
  if (!starts) for (let i = p - 1; i >= 0; i--) { const before = nums(blocks[i]); if (before.length) { list = [before[before.length - 1], ...list]; break; } }
  if (!list.length) return null;
  const name = /\d+$/.test(ch.t) ? `${ch.t}:` : `${ch.t} `;
  return `${name}${list[0]}${list.length > 1 ? `–${list[list.length - 1]}` : ""}`;
}
// "Genesis 1", "Surah 2:255" → where to open: { ch, p }. blocksOf(i) gives a chapter's blocks (lib/books.js loads them).
export async function findPlace(index, ref, blocksOf) {
  const [, title, verse] = String(ref ?? "").match(/^(.*?)(?::(\d+))?$/) ?? [];
  const at = index?.ch?.findIndex((c) => c.t === title) ?? -1;
  if (at < 0) return null;
  if (!verse) return { ch: at, p: 0 };
  // A long surah comes in parts with the same title.
  for (let i = at; i < index.ch.length && index.ch[i].t === title; i++) {
    const p = (await blocksOf(i)).findIndex((b) => (b?.a != null ? String(b.n) === verse : (typeof b === "string" ? b : (b?.v ?? []).join(" ")).includes(`<v>${verse}</v>`)));
    if (p >= 0) return { ch: i, p };
  }
  return { ch: at, p: 0 };
}
// The book of the Bible chapter i is in (index.books), or -1.
export const bookAt = (index, i) => (index?.books ?? []).findIndex((b) => i >= b.at && i < b.at + b.n);

// ---- the same chapter in two versions ----
// The Tao Te Ching's numbered chapters are headings inside Part I and Part II, the same ones in both versions.
// Which numbered chapter block p is in (0 = the first; what comes before the first heading counts as the first).
export function numberAt(blocks, p) {
  let n = -1;
  for (let i = 0; i < (blocks?.length ?? 0) && i <= p; i++) if (blocks[i]?.h != null) n++;
  return Math.max(0, n);
}
// Its heading's block. For the first one the very start, so an introduction shows too.
export function numberStart(blocks, n) {
  if (!(n > 0)) return 0;
  let k = -1;
  for (let i = 0; i < (blocks?.length ?? 0); i++) if (blocks[i]?.h != null && ++k === n) return i;
  return 0;
}
// The numbered chapter you're looking at: `offs` = where each block starts, `y` the top of what's on screen, `view`
// its height, `line` = a line's height. A heading in the top third (or just off the top) is the one you're at; else
// the chapter the top line is in.
export function numberInView(blocks, offs, y, view, line = 26) {
  let at = 0;
  for (let i = 0; i < (blocks?.length ?? 0); i++) {
    const top = offs[i] ?? Infinity;
    if (top <= y + 2) at = i;
    if (blocks[i]?.h != null && top >= y - line && top <= y + view / 3) return numberAt(blocks, i);
  }
  return numberAt(blocks, at);
}

// ---- settings ----
export const SIZES = [15, 17, 19, 21, 23, 26];
export const SPACINGS = [1.35, 1.5, 1.7];
export const THEMES = ["auto", "night", "sepia", "paper"];
export const DEFAULTS = { size: 19, lh: 1.5, theme: "auto", font: "serif", mode: "page" };
export function cleanSettings(s) {
  const x = { ...DEFAULTS, ...(s ?? {}) };
  return {
    size: SIZES.includes(x.size) ? x.size : DEFAULTS.size,
    lh: SPACINGS.includes(x.lh) ? x.lh : DEFAULTS.lh,
    theme: THEMES.includes(x.theme) ? x.theme : DEFAULTS.theme,
    font: x.font === "sans" ? "sans" : "serif",
    mode: x.mode === "scroll" ? "scroll" : "page",
  };
}
// Colours: night is dark grey with warm off-white (not pure white on black, which glows), sepia and paper are light.
export const PALETTES = {
  night: { bg: "#111214", text: "#D9D3C7", muted: "#8C877E", line: "rgba(217,211,199,0.14)", accent: "#D2B077", mark: "rgba(210,176,119,0.26)", bar: "#1A1B1E", dark: true },
  sepia: { bg: "#F4EBD8", text: "#3B2E22", muted: "#86735E", line: "rgba(59,46,34,0.14)", accent: "#9A5B2A", mark: "rgba(206,140,60,0.3)", bar: "#EADFC8", dark: false },
  paper: { bg: "#FBF9F4", text: "#1D1B19", muted: "#77716A", line: "rgba(29,27,25,0.12)", accent: "#8A4F1E", mark: "rgba(214,160,70,0.3)", bar: "#F0EDE6", dark: false },
};
export function paletteFor(theme, hour) {
  if (theme === "auto") return PALETTES[hour >= 7 && hour < 20 ? "sepia" : "night"];
  return PALETTES[theme] ?? PALETTES.night;
}

// ---- active reading time ----
// Time counts between turns, at most 3 minutes per page (a page takes one or two), so a reader left open doesn't
// count. Sessions under 2 minutes aren't logged.
export const MAX_PAGE_SEC = 180;
export const MIN_LOG_MIN = 2;
export function addActive(active, lastAt, now) {
  if (!lastAt) return active;
  return active + Math.min(MAX_PAGE_SEC, Math.max(0, (now - lastAt) / 1000));
}

// ---- listening (LibriVox recordings on archive.org) ----
// A search per book: the title and the author's name in LibriVox's own collection. The most downloaded match wins.
export const AUDIO = {
  meditations: { title: "meditations", creator: "aurelius" },
  enchiridion: { title: "enchiridion", creator: "epictetus" },
  shortness: { title: "shortness of life", creator: "seneca" },
  taoteching: { title: "tao te ching", creator: "lao" },
  socrates: { title: "apology", creator: "plato" },
  zarathustra: { title: "zarathustra", creator: "nietzsche" },
  walden: { title: "walden", creator: "thoreau" },
  selfreliance: { title: "self-reliance", creator: "emerson" },
  confession: { title: "confession", creator: "tolstoy" },
  ivan: { title: "ivan ilyich", creator: "tolstoy" },
  bookoftea: { title: "book of tea", creator: "okakura" },
  callwild: { title: "call of the wild", creator: "london" },
  jekyll: { title: "jekyll", creator: "stevenson" },
  dorian: { title: "dorian gray", creator: "wilde" },
  frankenstein: { title: "frankenstein", creator: "shelley" },
  montecristo: { title: "monte cristo", creator: "dumas" },
  alps: { title: "scrambles amongst the alps", creator: "whymper" },
  bartleby: { title: "bartleby", creator: "melville" },
  underground: { title: "notes from underground", creator: "dostoyevsky" },
  crime: { title: "crime and punishment", creator: "dostoyevsky" },
  karamazov: { title: "brothers karamazov", creator: "dostoyevsky" },
  metamorphosis: { title: "metamorphosis", creator: "kafka" },
  trial: { title: "trial", creator: "kafka" },
  whitenights: { title: "white nights", creator: "dostoyevsky" },
  // Dec 28. The Chekhov and Poe selections are ours, so no single recording matches them.
  ridiculous: { title: "ridiculous man", creator: "dostoyevsky" },
  howmuchland: { title: "how much land", creator: "tolstoy" },
  prophet: { title: "prophet", creator: "gibran" },
  symposium: { title: "symposium", creator: "plato" },
  candide: { title: "candide", creator: "voltaire" },
  darkness: { title: "heart of darkness", creator: "conrad" },
  timemachine: { title: "time machine", creator: "wells" },
  bushido: { title: "bushido", creator: "nitobe" },
  gatsby: { title: "great gatsby", creator: "fitzgerald" },
  wallpaper: { title: "yellow wallpaper", creator: "gilman" },
  consolation: { title: "consolation of philosophy", creator: "boethius" },
  ethanfrome: { title: "ethan frome", creator: "wharton" },
};
const q = (s) => String(s).replace(/[^a-z0-9 -]/gi, " ").trim().split(/\s+/).join(" AND ");
export function audioSearchUrl(id) {
  const a = AUDIO[id];
  if (!a) return null;
  const query = `collection:(librivoxaudio) AND title:(${q(a.title)}) AND creator:(${q(a.creator)})`;
  return `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=downloads&sort[]=downloads+desc&rows=8&output=json`;
}
// From archive.org's metadata of a LibriVox item: its chapters, in order (the 64 kbit/s MP3s).
export function audioTracks(meta) {
  const files = Array.isArray(meta?.files) ? meta.files : [];
  const id = meta?.metadata?.identifier;
  const mp3 = files.filter((f) => /\.mp3$/i.test(f?.name ?? "") && (/64kb/i.test(f.name) || /64Kbps/i.test(f.format ?? "")));
  const list = (mp3.length ? mp3 : files.filter((f) => /\.mp3$/i.test(f?.name ?? "") && !/_?(spoken|sample)/i.test(f.name)));
  return list
    .map((f) => ({ file: f.name, title: String(f.title ?? f.name).replace(/_64kb|\.mp3$/gi, "").trim(), track: Number(String(f.track ?? "").split("/")[0]) || null, secs: lengthSecs(f.length) }))
    .sort((a, b) => (a.track && b.track ? a.track - b.track : a.file.localeCompare(b.file, "en", { numeric: true })))
    .map((x) => ({ ...x, url: id ? `https://archive.org/download/${id}/${encodeURIComponent(x.file)}` : null }));
}
// "1043.17" or "17:23" or "1:02:03" → seconds.
export function lengthSecs(v) {
  if (v == null) return null;
  const s = String(v);
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const p = s.split(":").map(Number);
  if (p.some((x) => !Number.isFinite(x))) return null;
  return p.reduce((acc, x) => acc * 60 + x, 0);
}
// The best LibriVox item from a search answer: most downloads, a title that has the book's words.
export function pickAudio(id, answer) {
  const docs = answer?.response?.docs ?? [];
  const a = AUDIO[id];
  if (!a) return null;
  const words = a.title.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const ok = docs.filter((d) => {
    const t = String(Array.isArray(d.title) ? d.title[0] : d.title ?? "").toLowerCase();
    return words.every((w) => t.includes(w));
  });
  const best = (ok.length ? ok : docs).slice().sort((x, y) => (y.downloads ?? 0) - (x.downloads ?? 0))[0];
  return best?.identifier ?? null;
}
