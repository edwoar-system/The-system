// Reading a book aloud with the phone's own voice (Dec 31, Edward: "make an AI just read the books that don't have an
// audiobook… change the voice"). Pure rules: what the voice says, in which pieces, and which voices to offer.
// lib/aloud.js speaks; components/Aloud.js draws; Reader.js follows along and marks the sentence being read.
//   A piece = one or a few sentences of one block: { ch, p, from, to, say }: chapter, block (−1 = the chapter's title),
//   where it is in the block's plain text (blockText), and what the voice is given.
import { blockText } from "./books";

// ---- numbers and titles, the way you'd say them ----
const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
export function romanNum(s) {
  if (!/^[IVXLCDM]+$/.test(String(s ?? ""))) return null;
  let n = 0;
  for (let i = 0; i < s.length; i++) n += ROMAN[s[i]] < (ROMAN[s[i + 1]] ?? 0) ? -ROMAN[s[i]] : ROMAN[s[i]];
  return n > 0 && n < 400 ? n : null;
}
// "Part II. Apropos" → "Part 2. Apropos": a voice reads a loose "II" as letters.
const sayNumerals = (s) => String(s ?? "").replace(/\b(Part|Book|Chapter|Song|Letter|Act|Canto|Night)\s+([IVXLC]+)\b/g, (all, w, r) => `${w} ${romanNum(r) ?? r}`);
const stop = (s) => (/[.!?…:]["”’]?$/.test(s) ? s : `${s}.`);
// "XXII" with "Descent of the Matterhorn" → "Chapter 22. Descent of the Matterhorn." A new part is named first.
export function spokenTitle(ch, before = null, words = { chapter: "Chapter" }) {
  if (!ch || (ch.n && !String(ch.n).startsWith("1/"))) return null; // the rest of a long chapter just goes on
  const out = [];
  const c = (ch.c ?? []).filter((x) => x !== ch.t && !String(ch.t ?? "").startsWith(x.replace(/s$/, "")));
  if (c.length && (before?.c ?? []).join("|") !== (ch.c ?? []).join("|")) out.push(...c.filter((x, i) => before?.c?.[i] !== x));
  const n = romanNum(ch.t);
  if (n) out.push(`${words.chapter} ${n}`);
  else if (ch.t) out.push(ch.t);
  if (ch.s) out.push(ch.s);
  return out.length ? out.map((x) => stop(sayNumerals(x))).join(" ") : null;
}

// ---- pieces ----
// Not the end of a sentence: Mr. Hyde, St. Petersburg, i.e., an initial.
const ABBR = /(?:^|[\s(“‘"'—–-])(?:Mr|Mrs|Ms|Dr|St|Ste|Mme|Mlle|Messrs|Prof|Rev|Hon|Capt|Col|Gen|Lt|Sgt|Jr|Sr|Esq|No|Nos|vol|ch|pp?|viz|cf|vs|i\.e|e\.g|B\.C|A\.D|[A-Z])\.$/;
// Where the sentences of a text are: [{ from, to }], together the whole text.
export function sentences(text) {
  const out = [];
  let from = 0;
  const re = /[.!?…]+["”’'»)\]]*(?=\s)|\n/g;
  let m;
  while ((m = re.exec(text))) {
    const end = m[0] === "\n" ? m.index + 1 : m.index + m[0].length;
    if (m[0] !== "\n") {
      if (m[0] === "." && ABBR.test(text.slice(Math.max(0, end - 12), end))) continue;
      const next = text.slice(end).match(/\S/)?.[0] ?? "";
      if (/[a-zäöüß,;]/.test(next)) continue; // “Yes!” he said
    }
    out.push({ from, to: end });
    from = end;
  }
  if (from < text.length) out.push({ from, to: text.length });
  return out;
}
// A sentence longer than `max` is cut at its best pause: ; : — first, then a comma, then a space.
function cutLong(text, { from, to }, max) {
  const out = [];
  let a = from;
  while (to - a > max) {
    const part = text.slice(a, a + max);
    const at = [/.*[;:—–](?=\s|\S)/s, /.*,(?=\s)/s, /.*\s/s].map((r) => part.match(r)?.[0].length ?? 0).find((n) => n > max * 0.35) ?? max;
    out.push({ from: a, to: a + at });
    a += at;
  }
  out.push({ from: a, to });
  return out;
}
export const PIECE_MIN = 90; // short sentences go together ("Yes." "No." "Why?"), so the voice doesn't stutter
export function cutText(text, max = 400) {
  const parts = sentences(text).flatMap((s) => cutLong(text, s, max));
  const out = [];
  for (const s of parts) {
    const last = out[out.length - 1];
    if (last && last.to - last.from < PIECE_MIN && s.to - last.from <= max) last.to = s.to;
    else out.push({ ...s });
  }
  return out.filter((s) => /[\p{L}\p{N}]/u.test(text.slice(s.from, s.to)))
    .map((s) => ({ from: s.from + text.slice(s.from, s.to).search(/\S/), to: s.to })); // the mark starts at the first letter
}
// What the voice gets: plain spaces, a breath at the end of a line of verse, dashes as pauses.
export function sayText(s) {
  return String(s ?? "")
    .replace(/([^\s.,;:!?…—–-])["”’']?\n/g, "$1, ")
    .replace(/([.!?…]["”’]?)\s*[—–]\s*/g, "$1 ")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/[\u00a0\u2000-\u200b\u202f\n]+/g, " ")
    .replace(/, ([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[,;:.]\s*|,$/g, "");
}
// What isn't read: a break, our small notes under a chapter, and where a surah is from ("Makkah, 7 verses").
const silent = (b, id) => b?.br || (typeof b === "object" && b.n != null && b.a == null) || (id === "quran" && b?.m != null && b.s);
export function chapterPieces(id, i, ch, blocks, { max = 400, before = null, words = undefined, title = true } = {}) {
  const out = [];
  const head = title ? spokenTitle(ch, before, words) : null;
  if (head) out.push({ ch: i, p: -1, from: 0, to: 0, say: head });
  (blocks ?? []).forEach((b, p) => {
    if (silent(b, id)) return;
    const text = blockText(b);
    if (b?.h != null) {
      const say = romanNum(text) ? `${romanNum(text)}.` : stop(sayNumerals(text));
      // The chapter's own title again as its first line isn't said twice.
      if (!(head && stop(text) === stop(ch?.t ?? ""))) out.push({ ch: i, p, from: 0, to: text.length, say });
      return;
    }
    for (const s of cutText(text, max)) out.push({ ch: i, p, ...s, say: sayText(text.slice(s.from, s.to)) });
  });
  return out;
}
// The first piece that begins at a place or after it: { p, c } (block, characters into it) → its index, or the end of
// the list. (Not one that began on the page before: the page would turn back.)
export function pieceAt(list, { p = 0, c = 0 } = {}) {
  if (p <= 0 && !c) return 0;
  const i = list.findIndex((x) => x.p > p || (x.p === p && x.from >= c));
  return i < 0 ? list.length : i;
}

// ---- speed ----
// Words, not "1.5×": an iPhone's rate isn't a multiplier (a little more is a lot faster), a browser's is.
export const SPEEDS = ["slow", "normal", "brisk", "fast", "faster"];
export const RATE = {
  phone: { slow: 0.9, normal: 1, brisk: 1.06, fast: 1.12, faster: 1.2 },
  web: { slow: 0.85, normal: 1, brisk: 1.2, fast: 1.45, faster: 1.8 },
};
// How fast it really reads, from the last pieces: words a minute, moving a fifth of the way each time.
export function learnPace(now, words, seconds) {
  if (!(words >= 6) || !(seconds > 1.5)) return now ?? null;
  const w = (words / seconds) * 60;
  if (w < 60 || w > 700) return now ?? null;
  return Math.round(now ? now + (w - now) * 0.2 : w);
}

// ---- voices ----
const FUN = new Set(["albert", "bad news", "bahh", "bells", "boing", "bubbles", "cellos", "good news", "jester", "organ", "superstar", "trinoids", "whisper", "wobble", "zarvox",
  "fred", "junior", "kathy", "ralph", "deranged", "hysterical", "pipe organ", "princess", "bruce", "agnes", "eddy", "flo", "grandma", "grandpa", "reed", "rocko", "sandy", "shelley"]);
const ACCENT = { "en-us": "us", "en-gb": "gb", "en-au": "au", "en-ie": "ie", "en-in": "in", "en-za": "za", "en-nz": "nz", "en-ca": "ca", "de-de": "de", "de-at": "at", "de-ch": "ch" };
// The phone's list says little; the identifier says how good a voice is. q: 4 premium/natural, 3 enhanced, 2 plain,
// 1 the smallest, 0 the funny ones.
export function voiceInfo(v) {
  const id = String(v?.identifier ?? "");
  const raw = String(v?.name ?? id);
  const lang = String(v?.language ?? "").replace("_", "-").toLowerCase();
  const all = `${id} ${raw}`.toLowerCase();
  const name = raw
    .replace(/^(Microsoft|Google)\s+/i, (x) => (/google/i.test(x) ? "Google " : ""))
    .replace(/\s*\((Premium|Enhanced|Compact|Natural)\)/gi, "")
    .replace(/\s+Online\b/i, "")
    .replace(/\s+[-–]\s+(English|German|Deutsch).*$/i, "")
    .replace(/\s*\((English|German|Deutsch)[^)]*\)*$/i, "")
    .trim() || raw;
  const fun = /eloquence|speech\.synthesis\.voice/.test(id.toLowerCase()) || FUN.has(name.toLowerCase());
  const q = fun ? 0 : /premium|natural|neural/.test(all) ? 4 : /enhanced|siri|google|voice\.alex/.test(all) || v?.quality === "Enhanced" ? 3 : /super-compact|espeak/.test(all) ? 1 : 2;
  const scots = /scotland|gbsct/.test(`${lang} ${all}`);
  return { id, name, lang, accent: scots ? "scot" : ACCENT[lang.slice(0, 5)] ?? null, q, fun };
}
// The voices for a language, the best first; of the same voice in two sizes only the better one.
export function rankVoices(list, lang = "en") {
  const seen = new Set();
  return (list ?? []).map(voiceInfo)
    .filter((v) => v.id && v.lang.slice(0, 2) === lang.slice(0, 2))
    .map((v, i) => ({ ...v, i }))
    .sort((a, b) => b.q - a.q || a.i - b.i)
    .filter((v) => { const k = `${v.name}|${v.accent}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .map(({ id, name, lang: l, accent, q, fun }) => ({ id, name, lang: l, accent, q, fun }));
}
// The voice to read with: the one you chose, when the phone still has it, or the best there is.
export const pickVoice = (ranked, saved) => ranked.find((v) => v.id === saved) ?? ranked[0] ?? null;
