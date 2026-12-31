// Books in the app (game/books.js): the files come from the website and are kept on the phone after the first read
// (AsyncStorage, keyed by the file's rev, so a rebuilt book is fetched again; the website relies on the browser's
// cache). Where you are in each book: on the phone at every page, in the player doc when you close the book
// (players.books[id] = { ch, p, f, pct, at, name? }: chapter, block, how far into it; name = "Psalm 23", only for the holy
// books, where you jump around and a percentage says nothing); your reading speed (players.readWpm = { fiction, nonfiction }); and the
// time you read, logged as a reading session (did:reading:train:<min>) that also counts for a reading quest.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { deleteField, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { completeQuest } from "./day";
import { didId } from "../game/didit";
import { baseOf, bookUrl, MIN_LOG_MIN, numberAt, numberStart, plainOf, textOf } from "../game/books";
import { bookById } from "../game/library";

const ref = (uid) => doc(db, "players", uid);
const mem = new Map();
const web = Platform.OS === "web";

// The website's own folder (/The-system or /The-system/test), so the test site reads its own copies.
function siteBase() {
  if (!web || typeof window === "undefined") return null;
  const m = window.location.pathname.match(/^(\/The-system(?:\/test)?)(?=\/|$)/);
  return m ? `${window.location.origin}${m[1]}` : null;
}

async function loadFile(id, file) {
  const rev = textOf(id)?.rev ?? "0";
  const key = `book:${rev}:${file}`;
  if (mem.has(key)) return mem.get(key);
  if (!web) {
    const hit = await AsyncStorage.getItem(key).catch(() => null);
    if (hit) {
      try {
        const d = JSON.parse(hit);
        mem.set(key, d);
        return d;
      } catch { /* fetch it again */ }
    }
  }
  const res = await fetch(bookUrl(file, siteBase()));
  if (!res.ok) throw new Error(`book-${res.status}`);
  const text = await res.text();
  const d = JSON.parse(text);
  mem.set(key, d);
  if (!web) AsyncStorage.setItem(key, text).catch(() => {});
  return d;
}
export const loadIndex = (id) => loadFile(id, `${id}.json`);
export const loadPart = (id, k) => loadFile(id, `${id}-${k}.json`);
export const coverUrl = (id) => (textOf(id)?.cover ? bookUrl(`${id}.jpg`, siteBase()) : null);

// A book and its plain version, when it has one: kept, started over and opened together.
const versions = (id) => (plainOf(id) ? [baseOf(id), plainOf(id)] : [id]);

// Is this book on the phone already (so it opens without a connection)?
export async function isSaved(id) {
  if (web || !textOf(id)) return false;
  const keys = versions(id).flatMap((e) => {
    const t = textOf(e);
    return [`book:${t.rev}:${e}.json`, ...Array.from({ length: t.parts }, (_, k) => `book:${t.rev}:${e}-${k}.json`)];
  });
  const got = await AsyncStorage.multiGet(keys).catch(() => []);
  return got.length === keys.length && got.every(([, v]) => !!v);
}
// Keep the whole book on the phone (all its parts), for reading without a connection.
export async function saveForOffline(id) {
  if (!textOf(id)) return;
  for (const e of versions(id)) {
    await loadIndex(e);
    for (let k = 0; k < textOf(e).parts; k++) await loadPart(e, k);
  }
}
// Old versions of books (a rebuilt rev) are removed.
export async function tidyBookCache() {
  if (web) return;
  const keys = (await AsyncStorage.getAllKeys().catch(() => [])).filter((k) => k.startsWith("book:"));
  const stale = keys.filter((k) => {
    const [, rev, file] = k.split(":");
    const id = String(file ?? "").replace(/(-\d+)?\.json$/, "");
    return textOf(id)?.rev !== rev;
  });
  if (stale.length) await AsyncStorage.multiRemove(stale).catch(() => {});
}

// ---- where you are ----
const posKey = (id) => `book-pos:${id}`;
export async function localPos(id) {
  try {
    const s = await AsyncStorage.getItem(posKey(id));
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
export function keepPos(id, pos) {
  return AsyncStorage.setItem(posKey(id), JSON.stringify({ ...pos, at: Date.now() })).catch(() => {});
}
// The newer of the phone's and the account's (you may have read on the website in between).
export function newerPos(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return (b.at ?? 0) > (a.at ?? 0) ? b : a;
}
// One chapter's blocks.
export async function chapterBlocks(id, i) {
  const idx = await loadIndex(id);
  const c = idx.ch[i];
  if (!c) return [];
  const part = await loadPart(id, c.k);
  return part[i - idx.ch.findIndex((x) => x.k === c.k)] ?? [];
}
// Where to open a book: { id, pos }. With a plain version next to it you go on in the version you read last; when one
// version is asked for (`only`), that one opens, at the chapter you were in.
export async function lastPlace(id, player, only = false) {
  const placeIn = async (e) => {
    const there = player?.books?.[e]; // only a progress number when just the plain version was read
    return newerPos(await localPos(e), there?.ch != null ? there : null);
  };
  const plain = plainOf(id);
  if (!plain) return { id, pos: await placeIn(id) };
  const base = baseOf(id);
  const [a, b] = [await placeIn(base), await placeIn(plain)];
  const last = (b?.at ?? 0) > (a?.at ?? 0) ? plain : base;
  const pos = last === plain ? b : a;
  if (!only || last === id || !pos) return { id: only ? id : last, pos };
  const n = numberAt(await chapterBlocks(last, pos.ch ?? 0), pos.p ?? 0);
  return { id, pos: { ch: pos.ch ?? 0, p: numberStart(await chapterBlocks(id, pos.ch ?? 0), n), f: 0 } };
}

// Closing the book: where you are, your speed, this book as "your book", and the time read as a session.
// Returns the completeQuest result when a session was logged (for the clear window), else null.
// `text` = the edition you were reading. A plain version counts for its book: the place is its own, the progress,
// "your book" and finishing it are the book's.
export async function closeBook(uid, player, { id: text, pos, pct, wpm, kind, minutes, done = false, name = null }) {
  if (!uid) return null;
  const id = plainOf(text) ? baseOf(text) : text;
  const lib = bookById[id];
  const t = textOf(id);
  const far = Math.round(pct * 1000) / 1000;
  const write = {
    books: {
      [text]: { ch: pos.ch, p: pos.p, f: pos.f ?? 0, pct: far, at: Date.now(), ...(name ? { name } : {}), ...(done ? { done: true } : {}) },
      ...(text !== id ? { [id]: { pct: far, ...(done ? { done: true } : {}) } } : {}),
    },
    ...(wpm ? { readWpm: { [kind]: wpm } } : {}),
    updatedAt: serverTimestamp(),
  };
  // Reading a while makes it your book (the reading quest and the library show it).
  if (minutes >= MIN_LOG_MIN && lib && player?.reading?.bookId !== id) {
    write.reading = { title: lib.title, author: lib.author, bookId: id, page: 0, pages: null, pct: far, inApp: true, at: Date.now() };
  } else if (player?.reading?.bookId === id) {
    write.reading = { pct: far, inApp: true };
  }
  if (done && lib) write.booksDone = [...new Set([...(player?.booksDone ?? []), id])];
  await setDoc(ref(uid), write, { merge: true });
  if (minutes < MIN_LOG_MIN) return null;
  const min = Math.min(180, Math.round(minutes));
  const title = lib?.title ?? t?.id ?? "";
  return completeQuest(uid, didId("reading", "train", min), "did", null, { note: `${title} · ${min} min`.slice(0, 80) }).catch(() => null);
}

// Start again from the beginning (the account forgets where you were in this book).
export async function restartBook(uid, id) {
  const all = versions(id);
  for (const e of all) await AsyncStorage.removeItem(posKey(e)).catch(() => {});
  if (uid) await setDoc(ref(uid), { books: Object.fromEntries(all.map((e) => [e, deleteField()])), updatedAt: serverTimestamp() }, { merge: true });
}
