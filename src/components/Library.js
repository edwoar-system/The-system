// Learn → Books and Learn → Poems, two rooms in one screen (`mode`).
// Books (game/library.js): classic books to read right here (components/Reader.js, an e-reader for public-domain
// books; Listen for their LibriVox recordings) with our own overview of each, found by search, sort and filters
// (game/bookFinder.js). Reading in the reader, or an overview, is logged as reading (did:reading:train:<min>).
// Poems (game/poems.js): each poem with a close reading: tap a line for what's in it, line numbers and rhyme
// letters, our translation under the lines, how it moves, how it's made, words, questions, and "write one like
// it" (the poem writer); reading one closely logs poems (did:poetry:train:<min>). And Write: your own poems.
import { useEffect, useMemo, useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { WRITE, bookById, poemById } from "../game/library";
import { POEMS, atText, lineNotes, poemLang, poemMinutes, realLines, rhymeOf, scanParts } from "../game/poems";
import { FILTER_GROUPS, SORTS, bookMinutes, chipCounts, findBooks } from "../game/bookFinder";
import { GROUPS, booksIn, currentBook, readLength } from "../game/reading";
import { startBook as beginBook } from "../lib/reading";
import ReadingBox, { lengthText } from "./ReadingBox";
import { GUIDES, promptFor } from "../game/poemGuides";
import PoemWriter from "./PoemWriter";
import { didId } from "../game/didit";
import { completeQuest } from "../lib/day";
import { removeMyPoem } from "../lib/player";
import { AUDIO, EDITIONS, hasText, kindOf, minutesFor, startWpm, textOf, timeText } from "../game/books";
import { coverUrl, isSaved, restartBook, saveForOffline } from "../lib/books";
import Reader from "./Reader";
import { useFonts } from "expo-font";
import { Literata_400Regular } from "@expo-google-fonts/literata/400Regular";
import { Literata_400Regular_Italic } from "@expo-google-fonts/literata/400Regular_Italic";
import Listen from "./Listen";
import { unlock } from "../lib/aloud";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { fill } from "./skillParts";

function Tabs({ tab, setTab, keys }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {keys.map((k) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)}
          style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: tab === k ? color.frame : alpha(color.accent, 0.24), backgroundColor: tab === k ? alpha(color.accent, 0.14) : "transparent" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: tab === k ? "#FFFFFF" : color.text }}>{t.library.tabs[k]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Para({ children, muted }) {
  const { color, font } = useTheme();
  return <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: muted ? color.muted : color.text }}>{children}</Text>;
}

// A book's cover: the public-domain painting of its edition, or the title set on a plain panel.
export function Cover({ id, title, author, w = 54 }) {
  const { color, font } = useTheme();
  const h = Math.round(w * 1.5);
  const uri = coverUrl(id);
  if (uri) return <Image source={{ uri }} accessible={false} style={{ width: w, height: h, backgroundColor: alpha(color.accent, 0.08) }} resizeMode="cover" />;
  // Small enough that the longest word fits on one line (no "Metamor-phosis").
  const pad = Math.round(w / 9);
  const longest = Math.max(...String(title).split(/\s+/).map((x) => x.length), 4);
  const size = Math.max(7, Math.min(Math.round(w / 6.5), Math.floor((w - pad * 2) / (longest * 0.62))));
  return (
    <View accessible={false} style={{ width: w, height: h, padding: pad, justifyContent: "space-between", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: "#0B1220" }}>
      <Text numberOfLines={5} style={{ fontFamily: font.bodyBold, fontSize: size, lineHeight: Math.round(size * 1.25), color: "#FFFFFF" }}>{title}</Text>
      <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: Math.max(7, Math.round(w / 9)), color: color.muted }}>{author}</Text>
    </View>
  );
}

// Your progress in a book read here: 0–1, or null.
const progressOf = (player, id) => (player?.books?.[id]?.pct != null ? Number(player.books[id].pct) || 0 : null);
const placeOf = (player, id) => player?.books?.[id]?.name ?? null; // a holy book: the chapter you were in, no percentage
// A library catalogue search for a book we can't give you (WorldCat lists the libraries near you that have it).
const borrowUrl = (b) => `https://search.worldcat.org/search?q=${encodeURIComponent(`${b.title} ${b.author}`)}`;

function BookPage({ book, user, player, onBook, onRead }) {
  const { color, font } = useTheme();
  const [logged, setLogged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listen, setListen] = useState(false);
  const [saved, setSaved] = useState(null); // on this phone: null (unknown) | true | false | "busy"
  const text = textOf(book.id);
  const say = book.kind === "scripture" ? { ...t.library, ...t.library.holy } : t.library; // the holy books have headings of their own
  const pct = progressOf(player, book.id);
  const place = placeOf(player, book.id);
  const done = (player?.booksDone ?? []).includes(book.id);
  const wpm = player?.readWpm?.[kindOf(book.id)] ?? startWpm(book.id);
  useEffect(() => { if (text && Platform.OS !== "web") isSaved(book.id).then(setSaved).catch(() => setSaved(false)); }, [book.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const log = async () => {
    if (busy || logged || !user) return;
    setBusy(true);
    try {
      await completeQuest(user.uid, didId("reading", "train", book.mins), "did", null, { note: fill(t.library.logNote, { title: book.title }).slice(0, 80) });
      doneFeel(); setLogged(true);
    } catch { /* the banner shows a lost connection */ } finally { setBusy(false); }
  };
  const editions = EDITIONS[book.id] ?? [];
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-end" }}>
        <Cover id={book.id} title={book.title} author={book.author} w={104} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: "#FFFFFF" }}>{book.title}</Text>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: color.muted }}>{fill(t.library.meta, { author: book.author, year: book.year, pages: book.pages, min: book.mins })}</Text>
          {text ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.gold }}>{done ? t.library.finishedMark : place ? fill(t.library.holy.lastAt, { name: place }) : pct != null ? fill(t.library.pctRead, { pct: Math.round(pct * 100) }) : fill(t.library.timeAt, { time: timeText(minutesFor(text.words, wpm), t.reader.time) })}</Text> : null}
        </View>
      </View>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: color.gold }}>{book.line}</Text>
      {/* The whole book, here: read it (or go on where you were), the German original or a plain version, listen to it. */}
      {text ? (
        <View style={{ gap: 10 }}>
          <SysButton label={place && !done ? fill(t.library.holy.continueAt, { name: place.toUpperCase() }) : pct != null && pct < 0.995 ? fill(t.library.continueAt, { pct: Math.round(pct * 100) }) : pct != null ? t.library.readAgain : t.library.readHere} onPress={() => onRead(book.id)} />
          {editions.map((e) => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => onRead(e.id)} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{e.plain ? t.library.plain : t.library.german}</Text>
              {e.plain ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.library.plainSub}</Text> : null}
            </Pressable>
          ))}
          {/* A volunteers' recording opens here; without one, the phone's voice reads it in the reader. */}
          <Pressable accessibilityRole="button" accessibilityState={AUDIO[book.id] ? { expanded: listen } : undefined} onPress={() => { if (AUDIO[book.id]) setListen((v) => !v); else { unlock(); onRead(book.id, { aloud: true }); } }}
            style={{ minHeight: 52, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3), paddingHorizontal: 14, paddingVertical: 6 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, letterSpacing: 1.5, color: "#FFFFFF" }}>{`${t.library.listen} ${AUDIO[book.id] ? (listen ? "▴" : "▾") : "›"}`}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{AUDIO[book.id] ? t.library.listenSub : t.library.listenVoice}</Text>
          </Pressable>
          {listen ? (
            <View style={{ padding: 14, gap: 10, backgroundColor: "#0E1118", borderWidth: 1, borderColor: alpha(color.accent, 0.18) }}>
              <Pressable accessibilityRole="button" onPress={() => { setListen(false); unlock(); onRead(book.id, { aloud: true }); }} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: color.accent }}>{t.library.listenOr}</Text>
              </Pressable>
              <Listen bookId={book.id} user={user} pal={{ text: "#E8ECF4", muted: "#93A0B4", accent: color.accent, line: alpha(color.accent, 0.22), bg: "#0B0F16" }} />
            </View>
          ) : null}
        </View>
      ) : !book.find ? (
        // Still under copyright (Camus): say until when, and how to read it anyway.
        <Frame kind="quiet" contentStyle={{ padding: 14, gap: 8 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 1.5, color: color.gold }}>{t.library.notHere}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{book.freeFrom ? fill(t.library.notFreeYear, { author: book.author, died: book.freeFrom - 71, last: book.freeFrom - 1, year: book.freeFrom }) : t.library.notFree}</Text>
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(borrowUrl(book)).catch(() => {})} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.library.borrow}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.library.borrowSub}</Text>
          </Pressable>
        </Frame>
      ) : (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(book.find).catch(() => {})} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.library.whole}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.library.wholeSub}</Text>
        </Pressable>
      )}
      <Label tone={color.hi}>{say.why}</Label>
      <Para>{book.why}</Para>
      {/* How long and how to read it, then make it your book (game/reading.js). */}
      <Label tone={color.hi}>{t.library.howLong}</Label>
      <Para>{`${fill(t.reading.pagesN, { n: book.pages })}, ${lengthText(readLength(book.pages))}. ${t.reading.levels[book.level ?? "medium"].replace(/^./, (c) => c.toUpperCase())}.`}</Para>
      {book.tip ? (
        <>
          <Label tone={color.hi}>{t.library.howRead}</Label>
          <Para>{book.tip}</Para>
        </>
      ) : null}
      {user && player ? (currentBook(player)?.bookId === book.id
        ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{t.library.yourBookNow}</Text>
        : <SysButton label={t.library.readingThis} onPress={() => beginBook(user.uid, { bookId: book.id }).then(() => doneFeel()).catch(() => {})} />) : null}
      <Label tone={color.hi}>{say.story}</Label>
      {book.story.map((x, i) => <Para key={i}>{x}</Para>)}
      {book.parts?.length ? <Label tone={color.hi}>{say.parts}</Label> : null}
      {(book.parts ?? []).map((p, i) => (
        <Frame key={i} cut={10} contentStyle={{ padding: 14, gap: 6 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{p.t}</Text>
          <Para>{p.x}</Para>
          {p.at && text ? (
            <Pressable accessibilityRole="button" onPress={() => onRead(book.id, { ref: p.at })} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{fill(t.library.holy.readAt, { at: p.at })}</Text>
            </Pressable>
          ) : null}
        </Frame>
      ))}
      <Label tone={color.hi}>{say.ideas}</Label>
      {book.ideas.map((x, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.accent }}>◆</Text>
          <View style={{ flex: 1 }}><Para>{x}</Para></View>
        </View>
      ))}
      <Label tone={color.hi}>{t.library.ask}</Label>
      {book.ask.map((x, i) => <Para key={i} muted>{`${i + 1}. ${x}`}</Para>)}
      <View style={{ gap: 10, marginTop: 6 }}>
        <SysButton label={logged ? t.library.logged : fill(t.library.log, { min: book.mins })} disabled={busy || logged} onPress={log} />
      </View>
      {/* This edition: who translated it, where it's from, the cover painting; keep it on the phone; start over. */}
      {text ? (
        <View style={{ gap: 6, marginTop: 4 }}>
          <Label tone={color.hi}>{t.library.edition}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.library.holy.edition[book.id] ?? (text.notice ? t.library.pgLine : fill(t.library.editionLine, { by: text.by ? fill(t.library.translatedBy, { by: text.by }) : "", src: text.src }))}</Text>
          {editions.some((e) => e.plain) ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.library.plainLine}</Text> : null}
          {text.credit ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{text.credit}</Text> : null}
          {Platform.OS !== "web" ? (
            <Pressable accessibilityRole="button" disabled={saved === true || saved === "busy"} onPress={() => { setSaved("busy"); saveForOffline(book.id).then(() => setSaved(true)).catch(() => setSaved(false)); }} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: saved === true ? color.gold : color.accent }}>{saved === true ? t.library.offlineDone : saved === "busy" ? t.library.offlineBusy : t.library.offline}</Text>
            </Pressable>
          ) : null}
          {pct != null && user ? (
            <Pressable accessibilityRole="button" onPress={() => restartBook(user.uid, book.id).catch(() => {})} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.library.startOver}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {book.next?.length ? (
        <>
          <Label tone={color.hi}>{say.next}</Label>
          {book.next.map((id) => bookById[id]).filter(Boolean).map((b) => (
            <Pressable key={b.id} accessibilityRole="button" onPress={() => onBook(b.id)} style={{ minHeight: 48, justifyContent: "center", borderTopWidth: 1, borderTopColor: color.line }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{b.title}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{b.author}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
    </View>
  );
}

// A small on/off chip (poem view switches, sort and filter chips).
function Chip({ label, count = null, on, onPress, dim = false, role = "button" }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole={role} accessibilityState={role === "radio" ? { selected: on } : { checked: on }} accessibilityLabel={count != null ? `${label}, ${count}` : label}
      onPress={() => { tapFeel(); onPress(); }}
      style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, opacity: dim && !on ? 0.45 : 1,
        borderColor: on ? color.frame : alpha(color.accent, 0.24), backgroundColor: on ? alpha(color.accent, 0.16) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>
        {label}{count != null ? <Text style={{ fontFamily: font.bodyMedium, color: color.muted }}>{`  ${count}`}</Text> : null}
      </Text>
    </Pressable>
  );
}

// A scanned line: the beats (or long syllables) bright, the rest dim, feet split by thin bars.
function Scan({ x }) {
  const { color, font } = useTheme();
  return (
    <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 24 }}>
      {scanParts(x).map((p, i) => (
        <Text key={i} style={p.bar ? { color: alpha(color.accent, 0.4) } : p.on ? { fontFamily: font.bold, color: "#FFFFFF" } : { color: color.muted }}>{`${i ? " " : ""}${p.x}`}</Text>
      ))}
    </Text>
  );
}

// What's in one line (shown right under it): the notes on it, the part it's in, its hard words.
function LineNotes({ poem, n, onClose, showTr = true }) {
  const { color, font } = useTheme();
  const x = lineNotes(poem, n);
  if (!x) return null;
  return (
    <View style={{ marginTop: 6, marginBottom: 10, padding: 12, gap: 8, backgroundColor: alpha(color.accent, 0.07), borderLeftWidth: 2, borderLeftColor: color.gold }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.5, color: color.gold }}>{fill(t.library.poem.line, { n })}</Text>
      {showTr && x.tr && poemLang(poem) !== "English" ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, fontStyle: "italic", color: color.text }}>{x.tr}</Text> : null}
      {x.look.map((l, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: "#FFFFFF" }}>{l.t}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{l.x}</Text>
        </View>
      ))}
      {x.words.length ? (
        <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>
          {x.words.map(([w, m], i) => <Text key={i}>{i ? "   " : ""}<Text style={{ fontFamily: font.bold, color: "#FFFFFF" }}>{w}</Text>{` = ${m}`}</Text>)}
        </Text>
      ) : null}
      {x.move ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{fill(t.library.poem.partOf, { at: atText(x.move.at), t: x.move.t })}</Text> : null}
      {!x.look.length && !x.words.length ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.library.poem.nothing}</Text> : null}
      <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.library.poem.closeLine}</Text>
      </Pressable>
    </View>
  );
}

// A poem and its close reading (Dec 28, Edward: "analyse poems even better").
function PoemPage({ poem, user, onWrite }) {
  const { color, font } = useTheme();
  const [sel, setSel] = useState(null); // a line number with its notes open
  const [marks, setMarks] = useState(false); // line numbers + rhyme letters
  const foreign = poemLang(poem) !== "English";
  const [english, setEnglish] = useState(false);
  const [logged, setLogged] = useState(false);
  const [busy, setBusy] = useState(false);
  const lines = realLines(poem);
  const byIndex = Object.fromEntries(lines.map((l) => [l.i, l]));
  // The poem itself in the reader's book face (Literata); the app's font until it has loaded.
  const [serif] = useFonts({ Literata_400Regular, Literata_400Regular_Italic });
  const face = serif ? "Literata_400Regular" : font.body;
  const faceI = serif ? "Literata_400Regular_Italic" : font.body;
  const latin = poemLang(poem) === "Latin";
  const min = poemMinutes(poem);
  const log = async () => {
    if (busy || logged || !user) return;
    setBusy(true);
    try {
      await completeQuest(user.uid, didId("poetry", "train", min), "did", null, { note: fill(t.library.poem.logNote, { title: poem.title }).slice(0, 80) });
      doneFeel(); setLogged(true);
    } catch { /* the banner shows a lost connection */ } finally { setBusy(false); }
  };
  const Head = ({ children }) => <Label tone={color.hi}>{children}</Label>;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{poem.title}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.muted }}>{fill(t.library.poemMeta, { author: poem.author, year: poem.year, form: [foreign ? t.library.poem.langs[poemLang(poem)] ?? poemLang(poem) : null, poem.form].filter(Boolean).join("  ·  ") })}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Chip label={poem.rhyme && /[A-Z]/.test(poem.rhyme) ? t.library.poem.marks : t.library.poem.numbers} on={marks} onPress={() => setMarks((v) => !v)} role="switch" />
        {foreign && poem.tr ? <Chip label={t.library.poem.english} on={english} onPress={() => setEnglish((v) => !v)} role="switch" /> : null}
      </View>
      <Frame cut={12} contentStyle={{ paddingHorizontal: 12, paddingVertical: 14 }}>
        {poem.lines.map((l, i) => {
          const line = byIndex[i];
          if (!line) return <View key={i} style={{ height: 14 }} />;
          const on = sel === line.n;
          const r = marks ? rhymeOf(poem, line.n) : null;
          const indent = (String(l).match(/^\s+/)?.[0].length ?? 0) * 3;
          return (
            <View key={i}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityHint={t.library.poem.tapLine}
                onPress={() => setSel(on ? null : line.n)}
                style={{ flexDirection: "row", alignItems: "flex-start", paddingVertical: 2, paddingHorizontal: 4, backgroundColor: on ? alpha(color.accent, 0.10) : "transparent" }}>
                {marks ? <Text style={{ width: 26, fontFamily: font.bodyMedium, fontSize: 11, lineHeight: 26, color: color.muted }}>{line.n}</Text> : null}
                <View style={{ flex: 1, paddingLeft: indent }}>
                  <Text style={{ fontFamily: face, fontSize: 16, lineHeight: 26, color: "#FFFFFF" }}>{String(l).trim()}</Text>
                  {poem.read?.[line.n - 1] ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.accent }}>{poem.read[line.n - 1]}</Text> : null}
                  {english && poem.tr?.[line.n - 1] ? <Text style={{ fontFamily: faceI, fontSize: 14, lineHeight: 20, fontStyle: serif ? "normal" : "italic", color: color.muted, marginBottom: 4 }}>{poem.tr[line.n - 1]}</Text> : null}
                </View>
                {r ? <Text style={{ width: 18, textAlign: "right", fontFamily: font.bold, fontSize: 12, lineHeight: 26, color: color.accent }}>{r}</Text> : null}
              </Pressable>
              {on ? <LineNotes poem={poem} n={line.n} showTr={!english} onClose={() => setSel(null)} /> : null}
            </View>
          );
        })}
      </Frame>
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{foreign ? t.library.poem.tapLineOurs : t.library.poem.tapLine}</Text>

      <Head>{t.library.poem.says}</Head>
      <Para>{poem.says}</Para>
      {poem.moves?.length ? (
        <>
          <Head>{t.library.poem.moves}</Head>
          {poem.moves.map((m, i) => (
            <Pressable key={i} accessibilityRole="button" onPress={() => setSel(Array.isArray(m.at) ? m.at[0] : m.at)} style={{ gap: 3, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: alpha(color.accent, 0.3) }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 1, color: color.accent }}>{fill(Array.isArray(m.at) && m.at[0] !== m.at[1] ? t.library.poem.atMany : t.library.poem.at, { n: atText(m.at) })}</Text>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{m.t}</Text>
              <Para>{m.x}</Para>
            </Pressable>
          ))}
        </>
      ) : null}
      {poem.how ? (
        <>
          <Head>{t.library.poem.how}</Head>
          <Para>{poem.how}</Para>
          {poem.metre ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 21, color: color.text }}>{poem.metre}</Text> : null}
          {poem.rhyme && /[A-Z]/.test(poem.rhyme) ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 19, color: color.muted }}>{fill(t.library.poem.rhyme, { r: poem.rhyme.replace(/-/g, "–") })}</Text> : null}
          {poem.scan ? (
            <Frame kind="quiet" contentStyle={{ padding: 12, gap: 6 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, color: color.muted }}>{fill(latin ? t.library.poem.scanLatin : t.library.poem.scan, { n: poem.scan.at })}</Text>
              <Scan x={poem.scan.x} />
            </Frame>
          ) : null}
        </>
      ) : null}
      {poem.look?.length ? (
        <>
          <Head>{t.library.poem.look}</Head>
          {poem.look.map((l, i) => {
            const at = Array.isArray(l.at) ? l.at : [l.at, l.at];
            const quote = lines.filter((x) => x.n >= at[0] && x.n <= at[1]).map((x) => String(x.text).trim()).join(" / ");
            return (
              <View key={i} style={{ gap: 4, paddingVertical: 4 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 1, color: color.accent }}>{`${fill(at[0] !== at[1] ? t.library.poem.atMany : t.library.poem.at, { n: atText(l.at) })}  ·  ${l.t.toUpperCase()}`}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, fontStyle: "italic", color: color.gold }}>{quote}</Text>
                <Para>{l.x}</Para>
              </View>
            );
          })}
        </>
      ) : null}
      {poem.words?.length ? (
        <>
          <Head>{t.library.poem.words}</Head>
          <View style={{ gap: 4 }}>
            {poem.words.map(([w, m], i) => (
              <Text key={i} style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}><Text style={{ fontFamily: font.bold, color: "#FFFFFF" }}>{w}</Text>{`  ${m}`}</Text>
            ))}
          </View>
        </>
      ) : null}
      {poem.when ? (<><Head>{t.library.poem.when}</Head><Para>{poem.when}</Para></>) : null}
      {poem.aloud ? (<><Head>{t.library.poem.aloud}</Head><Para>{poem.aloud}</Para></>) : null}
      <Head>{t.library.poem.keep}</Head>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: color.gold }}>{poem.keep}</Text>
      {poem.ask?.length ? (<><Head>{t.library.poem.ask}</Head>{poem.ask.map((x, i) => <Para key={i} muted>{`${i + 1}. ${x}`}</Para>)}</>) : null}
      {poem.try ? (
        <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
          <Label tone={color.gold}>{t.library.poem.try}</Label>
          <Para>{poem.try}</Para>
          {user ? <SysButton label={t.library.poem.writeIt} onPress={() => onWrite(poem.try)} /> : null}
        </Frame>
      ) : null}
      {user ? <SysButton label={logged ? t.library.poem.logged : fill(t.library.poem.log, { min })} disabled={busy || logged} onPress={log} /> : null}
      {foreign ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.library.poem.ours}</Text> : null}
    </View>
  );
}

// The poems, with a language row.
function PoemList({ onOpen }) {
  const { color, font } = useTheme();
  const [lang, setLang] = useState("all");
  const langs = [...new Set(POEMS.map(poemLang))];
  const list = POEMS.filter((p) => lang === "all" || poemLang(p) === lang);
  return (
    <View style={{ gap: 4 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 6 }}>
        <Chip label={t.library.poem.all} count={POEMS.length} on={lang === "all"} onPress={() => setLang("all")} role="radio" />
        {langs.map((l) => <Chip key={l} label={t.library.poem.langs[l] ?? l} count={POEMS.filter((p) => poemLang(p) === l).length} on={lang === l} onPress={() => setLang(l)} role="radio" />)}
      </ScrollView>
      {list.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" onPress={() => onOpen(p.id)} style={{ minHeight: 56, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, gap: 3 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{p.title}</Text>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{fill(t.library.poem.rowMeta, { author: p.author, year: p.year, form: p.form ?? "", n: realLines(p).length })}</Text>
          <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{p.says}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// Library → Write (Dec 26): write in the poem writer (keyboard-safe, a coach that helps, saving counts as a
// session), your poems right under it, then guided ways and short exercises.
function Write({ user, player, mine, writer, setWriter }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null); // an exercise id
  const [poem, setPoem] = useState(null); // a poem id, shown in full
  const [all, setAll] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Date.now() / 1000));
  const prompt = promptFor(seed);
  const list = all ? mine : mine.slice(0, 3);
  return (
    <View style={{ gap: 12 }}>
      <Para muted>{t.library.writeSub}</Para>
      <SysButton label={t.poemWriter.start} onPress={() => setWriter({})} />
      {/* A random prompt, written with the steps for any prompt. */}
      <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
        <Label tone={color.gold}>{t.poemGuide.randomTitle}</Label>
        <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 24, color: "#FFFFFF" }}>{prompt}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SysButton label={t.poemGuide.withSteps} onPress={() => setWriter({ way: prompt.startsWith("A twist") && prompt.includes("person") ? "twist" : prompt.includes("Christmas tree") ? "lights" : "free", prompt })} style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" onPress={() => setSeed((x) => x + 7)} style={{ minHeight: 48, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.poemGuide.anotherPrompt}</Text>
          </Pressable>
        </View>
      </Frame>

      {/* Your poems: right here, newest first. Tap one to read it whole, change it or delete it. */}
      <Label tone={color.hi}>{fill(t.poemWriter.yours, { n: mine.length })}</Label>
      {!mine.length ? <Para muted>{t.poemWriter.noneYet}</Para> : null}
      {list.map((p) => {
        const on = poem === p.id;
        const first = String(p.text ?? "").split("\n").find((l) => l.trim()) ?? "";
        return (
          <View key={p.id} style={{ gap: 6, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: color.gold }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setPoem(on ? null : p.id)} style={{ minHeight: 44, justifyContent: "center", gap: 2 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{p.title || t.library.untitled}</Text>
              {!on ? <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{first}</Text> : null}
            </Pressable>
            {on ? (
              <>
                <Text selectable style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: color.text }}>{p.text}</Text>
                <View style={{ flexDirection: "row", gap: 16 }}>
                  <Pressable accessibilityRole="button" onPress={() => setWriter({ edit: p })} style={{ minHeight: 40, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.poemWriter.edit}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={t.library.remove} onPress={() => { removeMyPoem(user.uid, p.id).catch(() => {}); setPoem(null); }} style={{ minHeight: 40, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.library.remove}</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        );
      })}
      {mine.length > 3 ? (
        <Pressable accessibilityRole="button" onPress={() => setAll((x) => !x)} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{all ? t.poemWriter.fewer : fill(t.poemWriter.all, { n: mine.length })}</Text>
        </Pressable>
      ) : null}

      <Label tone={color.hi}>{t.poemGuide.guidedTitle}</Label>
      {GUIDES.filter((g) => g.id !== "free").map((g) => (
        <Pressable key={g.id} accessibilityRole="button" onPress={() => setWriter({ way: g.id })} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, gap: 4 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{`${g.t} ›`}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{g.idea}</Text>
        </Pressable>
      ))}
      <Label tone={color.hi}>{t.poemGuide.shortTitle}</Label>
      {WRITE.map((w) => (
        <Pressable key={w.id} accessibilityRole="button" accessibilityState={{ expanded: open === w.id }} onPress={() => setOpen(open === w.id ? null : w.id)}
          style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, gap: 6 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{w.t}</Text>
          {open === w.id ? (
            <>
              <Para>{w.x}</Para>
              <Pressable accessibilityRole="button" onPress={() => setWriter({ prompt: w.x })} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.poemWriter.writeIt}</Text>
              </Pressable>
            </>
          ) : null}
        </Pressable>
      ))}
      {writer ? <PoemWriter user={user} player={player} way={writer.way ?? null} prompt={writer.prompt ?? null} edit={writer.edit ?? null} onClose={() => setWriter(null)} onSeePoems={() => setWriter(null)} /> : null}
    </View>
  );
}

// One book in a list: cover, title, writer, time at your speed, level, the hook, and your progress.
function BookRow({ b, player, onOpen }) {
  const { color, font } = useTheme();
  const place = placeOf(player, b.id);
  const pc = place ? null : progressOf(player, b.id);
  const here = hasText(b.id);
  const time = timeText(bookMinutes(b, player), t.reader.time);
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen(b.id)} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, flexDirection: "row", gap: 12 }}>
      <Cover id={b.id} title={b.title} author={b.author} w={52} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{(player?.booksDone ?? []).includes(b.id) ? `✓ ${b.title}` : b.title}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{`${b.author}  ·  ${fill(here ? t.library.rowTime : t.library.rowAbout, { time })}  ·  ${t.reading.levels[b.level ?? "medium"]}`}</Text>
        <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{b.line}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, color: here ? color.accent : color.muted }}>{(here ? t.library.inApp : t.library.overviewOnly).toUpperCase()}</Text>
          {here && pc != null ? <View style={{ flex: 1, maxWidth: 120, height: 3, backgroundColor: alpha(color.accent, 0.18) }}><View style={{ height: 3, width: `${Math.round(pc * 100)}%`, backgroundColor: color.gold }} /></View> : null}
          {here && (pc != null || place) ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 11, color: color.gold }}>{place ?? `${Math.round(pc * 100)}%`}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

// Books: search, sort and filters (game/bookFinder.js). With nothing chosen: the three steps, as before.
function BookList({ player, onOpen, top = null }) {
  const { color, font } = useTheme();
  const f = t.library.find;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("suggested");
  const [filters, setFilters] = useState([]);
  const [panel, setPanel] = useState(false);
  const words = { kinds: f.kinds, froms: f.froms };
  const found = useMemo(() => findBooks(player, { q, sort, filters }, words), [player, q, sort, filters]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => (panel ? chipCounts(player, { q, filters }, words) : {}), [panel, player, q, filters]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (x) => setFilters((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]));
  const nameOf = (x) => f.lengths[x] ?? f.kinds[x] ?? f.froms[x] ?? f.here[x] ?? f.states[x] ?? x;
  const plain = sort === "suggested" && !q.trim() && !filters.length;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <TextInput value={q} onChangeText={setQ} returnKeyType="search" autoCorrect={false} placeholder={f.search} placeholderTextColor={color.muted} accessibilityLabel={f.search}
          style={{ flex: 1, minHeight: 48, paddingHorizontal: 14, borderWidth: 1, borderColor: alpha(color.accent, 0.35), backgroundColor: alpha(color.panelBottom, 0.8), color: "#FFFFFF", fontFamily: font.body, fontSize: 15 }} />
        {q ? (
          <Pressable accessibilityRole="button" accessibilityLabel={f.clearSearch} onPress={() => setQ("")} style={{ minHeight: 48, minWidth: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.muted }}>✕</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {SORTS.map((k) => <Chip key={k} label={f.sorts[k]} on={sort === k} onPress={() => setSort(k)} role="radio" />)}
      </ScrollView>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: panel }} onPress={() => setPanel((v) => !v)}
          style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: filters.length ? color.frame : alpha(color.accent, 0.24) }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: filters.length ? "#FFFFFF" : color.accent }}>{`${filters.length ? fill(f.filtersOn, { n: filters.length }) : f.filters} ${panel ? "▴" : "▾"}`}</Text>
        </Pressable>
        {!panel ? filters.map((x) => (
          <Pressable key={x} accessibilityRole="button" accessibilityLabel={fill(f.remove, { name: nameOf(x) })} onPress={() => toggle(x)}
            style={{ minHeight: 40, paddingHorizontal: 10, justifyContent: "center", backgroundColor: alpha(color.accent, 0.16) }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: "#FFFFFF" }}>{`${nameOf(x)}  ✕`}</Text>
          </Pressable>
        )) : null}
      </View>
      {panel ? (
        <Frame kind="quiet" contentStyle={{ padding: 12, gap: 10 }}>
          {Object.entries(FILTER_GROUPS).map(([g, list]) => (
            <View key={g} style={{ gap: 6 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.5, color: color.muted }}>{f.groups[g]}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {list.map((x) => <Chip key={x} label={nameOf(x)} count={counts[x] ?? 0} on={filters.includes(x)} dim={!counts[x]} onPress={() => toggle(x)} role="switch" />)}
              </View>
            </View>
          ))}
          {filters.length ? (
            <Pressable accessibilityRole="button" onPress={() => setFilters([])} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{f.clear}</Text>
            </Pressable>
          ) : null}
        </Frame>
      ) : null}
      {plain ? top : null}
      {!plain ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{found.length === 1 ? f.countOne : fill(f.count, { n: found.length })}</Text> : null}
      {!plain && !found.length ? <Para muted>{f.none}</Para> : null}
      {plain ? GROUPS.map((g) => (
        <View key={g} style={{ gap: 2, marginTop: 8 }}>
          <Label tone={color.hi}>{t.library.groups[g].t}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, marginBottom: 4 }}>{t.library.groups[g].sub}</Text>
          {booksIn(g).map((b) => <BookRow key={b.id} b={b} player={player} onOpen={onOpen} />)}
        </View>
      )) : found.map((b) => <BookRow key={b.id} b={b} player={player} onOpen={onOpen} />)}
    </View>
  );
}

// mode "books" (Learn → Books, a reading quest's book) or "poems" (Learn → Poems: Read and Write).
// listBack: opened straight at a book or poem from a search, back goes to the list (else it closes).
export default function Library({ user, player, onClose, mode = "books", startBook: firstBook = null, startPoem = null, listBack = false, startTab = null, startWriter = null }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const poems = mode === "poems";
  const [tab, setTab] = useState(startTab ?? (poems ? "poems" : "books"));
  const [writer, setWriter] = useState(startWriter ?? null); // the poem writer: { way?, prompt?, edit? }
  const [open, setOpen] = useState(firstBook ? { book: firstBook } : startPoem ? { poem: startPoem } : null); // { book } | { poem }
  const [reading, setReading] = useState(null); // open in the reader: { id, start?, aloud? } (start: a place by name, { ref: "Psalm 23" })
  const read = (id, { ref = null, aloud = false } = {}) => setReading({ id, start: ref ? { ref } : null, aloud });
  const [readMsg, setReadMsg] = useState(null);
  // Opened straight at a book (from a reading quest): back closes, it doesn't go to the list.
  const first = !listBack && ((firstBook && open?.book === firstBook) || (startPoem && open?.poem === startPoem));
  const back = () => (open && !first ? setOpen(null) : onClose());
  const book = open?.book ? bookById[open.book] : null;
  const poem = open?.poem ? poemById[open.poem] : null;
  const title = poems ? t.library.poemsTitle : t.library.title;
  return (
    <Modal animationType="slide" visible onRequestClose={back}>
      <SwipeBack home onBack={back}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView key={open ? `${open.book ?? open.poem}` : tab} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, maxWidth: 560, width: "100%", alignSelf: "center", gap: 12 }}>
            <Pressable accessibilityRole="button" onPress={back} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${open && !first ? title : t.learn.title}`}</Text>
            </Pressable>
            {readMsg ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{readMsg}</Text> : null}
            {book ? <BookPage book={book} user={user} player={player} onBook={(id) => setOpen({ book: id })} onRead={read} /> : null}
            {poem ? <PoemPage poem={poem} user={user} onWrite={(prompt) => setWriter({ prompt })} /> : null}
            {!open ? (
              <>
                <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{title}</Text>
                <Para muted>{poems ? t.library.poemsSub : t.library.sub}</Para>
                {poems ? <Tabs tab={tab} setTab={setTab} keys={["poems", "write"]} /> : null}
                {/* Search, sort and filters first; with none of them on, your book (or three picks) and the three steps. */}
                {!poems ? <BookList player={player} onOpen={(id) => setOpen({ book: id })}
                  top={user && player ? <ReadingBox user={user} player={player} onOpenBook={(id) => setOpen({ book: id })} onRead={read} /> : null} /> : null}
                {poems && tab === "poems" ? <PoemList onOpen={(id) => setOpen({ poem: id })} /> : null}
                {poems && tab === "write" ? <Write user={user} player={player} mine={player?.myPoems ?? []} writer={writer} setWriter={setWriter} /> : null}
              </>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
      {/* The writer opened from a poem ("write one like it"); the Write tab draws its own. */}
      {writer && (open || tab !== "write") ? <PoemWriter user={user} player={player} way={writer.way ?? null} prompt={writer.prompt ?? null} edit={writer.edit ?? null} onClose={() => setWriter(null)} onSeePoems={() => { setWriter(null); setOpen(null); setTab("write"); }} /> : null}
      {reading ? (
        <Reader user={user} player={player} bookId={reading.id} start={reading.start} aloud={reading.aloud} onClose={(r) => { setReading(null); setReadMsg(r?.minutes ? fill(t.library.readLogged, { min: r.minutes }) : null); }} />
      ) : null}
    </Modal>
  );
}
