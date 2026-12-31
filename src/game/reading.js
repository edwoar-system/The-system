// What to read, and why (Dec 2026, Edward: "that you better know what to read and why"). A reading quest used to say
// only "20 min, a book, not a screen feed". Now there's your book (what you're reading, how far you are) and, when
// you have none, three picks from the library with a reason each. Pure rules; lib/reading.js writes.
//   players.reading = { title, author, bookId, page, pages, at } (null = no book now)
//   players.booksDone = [library book ids you finished]
import { BOOKS, bookById } from "./library";

export const PAGES_PER_SESSION = 12; // about 20 minutes of a novel in translation
export const TITLE_MAX = 80;

export function currentBook(player) {
  const r = player?.reading;
  if (!r || !String(r.title ?? "").trim()) return null;
  const pages = Number(r.pages) || bookById[r.bookId]?.pages || 0;
  const page = Math.max(0, Math.min(pages || Infinity, Number(r.page) || 0));
  const bookId = bookById[r.bookId] ? r.bookId : null;
  // A book read in the app: how far, from where the reader left it (players.books[id].pct).
  const pct = bookId && (player?.books?.[bookId]?.pct != null || r.pct != null) ? Number(player?.books?.[bookId]?.pct ?? r.pct) || 0 : null;
  // In a holy book you jump around: there it's the chapter you were in ("Psalm 23").
  const name = bookId ? player?.books?.[bookId]?.name ?? null : null;
  return { title: r.title, author: r.author ?? bookById[r.bookId]?.author ?? null, bookId, page, pages, pct, name, at: r.at ?? null };
}

// How long a book takes at one 20-minute session a day: days up to two weeks, then weeks.
export function readLength(pages, perDay = PAGES_PER_SESSION) {
  const days = Math.max(1, Math.ceil((Number(pages) || 0) / perDay));
  return days <= 13 ? { days } : { weeks: Math.max(2, Math.round(days / 7)) };
}
// How far you are: 0–1, and the days left at your pace.
export function bookProgress(book) {
  if (book?.pct != null && book.pages) {
    const ratio = Math.max(0, Math.min(1, book.pct));
    return { ratio, left: Math.round(book.pages * (1 - ratio)), ...readLength(book.pages * (1 - ratio)) };
  }
  if (!book?.pages) return null;
  const left = Math.max(0, book.pages - book.page);
  return { ratio: Math.min(1, book.page / book.pages), left, ...readLength(left) };
}

// The daily-quote schools you picked in Tune → the books that fit them.
const FOR_SCHOOL = {
  absurdism: ["stranger", "sisyphus", "plague", "underground", "trial", "metamorphosis", "bartleby", "zarathustra", "confession", "ridiculous", "candide"],
  stoicism: ["meditations", "enchiridion", "shortness", "ivan", "consolation"],
  greek: ["socrates", "meditations", "enchiridion", "symposium"],
  buddhism: ["bookoftea", "ivan", "meditations"],
  taoism: ["taoteching", "bookoftea"],
  cynicism: ["underground", "zarathustra", "candide"],
  pragmatism: ["plague", "selfreliance"],
  transcendentalism: ["walden", "selfreliance", "prophet"],
  warrior: ["alps", "callwild", "montecristo", "bookoftea", "bushido"],
};

// The library in its groups, in order (start → next → big, then the holy books), each group shortest first.
export const GROUPS = ["start", "next", "big", "holy"];
export const booksIn = (group) => BOOKS.filter((b) => (b.group ?? "next") === group).sort((a, b) => a.pages - b.pages);

// Three picks for you: short first-classics first, a step up once you've finished one, the big ones after two;
// books that fit the schools you like count extra. The holy books are never a pick: you choose those yourself. Each comes with why: { book, why: "school" | group, school }.
export function readPicks(player, n = 3) {
  const done = new Set(player?.booksDone ?? []);
  const cur = player?.reading?.bookId ?? null;
  const schools = player?.profile?.schools ?? [];
  const finished = done.size;
  const scored = BOOKS.filter((b) => b.group !== "holy" && !done.has(b.id) && b.id !== cur).map((b, i) => {
    const g = b.group ?? "next";
    let score = g === "start" ? 3 : g === "next" ? (finished >= 1 ? 3.2 : 1.2) : finished >= 2 ? 3 : 0;
    const school = schools.find((sc) => (FOR_SCHOOL[sc] ?? []).includes(b.id)) ?? null;
    if (school) score += 1.5;
    score -= b.pages / 2000; // among equals, the shorter one first
    return { book: b, score, school, i };
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, n)
    .map(({ book, school }) => ({ book, why: school ? "school" : book.group ?? "next", school }));
}

// A title you typed: trimmed, short enough, and matched to a library book when it is one.
export function cleanBook(title, author = null) {
  const t = String(title ?? "").replace(/\s+/g, " ").trim().slice(0, TITLE_MAX);
  if (t.length < 2) return null;
  const low = t.toLowerCase();
  const lib = BOOKS.find((b) => b.title.toLowerCase() === low || low.startsWith(b.title.toLowerCase()));
  return lib ? { title: lib.title, author: lib.author, bookId: lib.id, pages: lib.pages } : { title: t, author: author ? String(author).trim().slice(0, 60) : null, bookId: null, pages: null };
}
