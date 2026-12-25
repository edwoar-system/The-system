// Your book (game/reading.js): what you're reading now, how far you are, and the ones you finished.
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { bookById } from "../game/library";
import { cleanBook } from "../game/reading";

const ref = (uid) => doc(db, "players", uid);

// Start a book: a library book by id, or any title you type. Every field is written, so nothing of the last book
// stays behind (a merge keeps old map fields otherwise).
export function startBook(uid, { bookId = null, title = null, author = null, pages = null } = {}) {
  const lib = bookById[bookId];
  const b = lib ? { title: lib.title, author: lib.author, bookId: lib.id, pages: lib.pages } : cleanBook(title, author);
  if (!b) return Promise.reject(new Error("bad-title"));
  const n = Math.round(Number(pages) || b.pages || 0);
  return setDoc(ref(uid), { reading: { title: b.title, author: b.author ?? null, bookId: b.bookId ?? null, page: 0, pages: n > 0 ? Math.min(n, 5000) : null, at: Date.now() }, updatedAt: serverTimestamp() }, { merge: true });
}

// Where you are now (a page number).
export const setPage = (uid, player, page) => {
  const pages = Number(player?.reading?.pages) || 0;
  const p = Math.max(0, Math.round(Number(page) || 0));
  return setDoc(ref(uid), { reading: { page: pages ? Math.min(p, pages) : Math.min(p, 5000) }, updatedAt: serverTimestamp() }, { merge: true });
};

// Done with it (or stopping): a finished library book goes on your list, and the slot is free for the next one.
export const finishBook = (uid, player, finished = true) => {
  const id = player?.reading?.bookId;
  const done = finished && id ? [...new Set([...(player?.booksDone ?? []), id])] : player?.booksDone ?? [];
  return setDoc(ref(uid), { reading: null, booksDone: done, updatedAt: serverTimestamp() }, { merge: true });
};
