// Learn → Books and poems (game/library.js): classic books to read right here (components/Reader.js, an e-reader
// for public-domain books; Listen for their LibriVox recordings) with our own overview of each (the best parts, the
// big ideas, questions), poems to read, and writing your own. Reading in the reader, or an overview, is logged as a
// reading session (did:reading:train:<min>).
import { useEffect, useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { POEMS, WRITE, bookById, poemById } from "../game/library";
import { GROUPS, booksIn, currentBook, readLength } from "../game/reading";
import { startBook as beginBook } from "../lib/reading";
import ReadingBox, { lengthText } from "./ReadingBox";
import { GUIDES, promptFor } from "../game/poemGuides";
import PoemWriter from "./PoemWriter";
import { didId } from "../game/didit";
import { completeQuest } from "../lib/day";
import { removeMyPoem } from "../lib/player";
import { EDITIONS, hasText, kindOf, minutesFor, startWpm, textOf, timeText } from "../game/books";
import { coverUrl, isSaved, restartBook, saveForOffline } from "../lib/books";
import Reader from "./Reader";
import Listen from "./Listen";
import { doneFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { fill } from "./skillParts";

function Tabs({ tab, setTab }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {["books", "poems", "write"].map((k) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)}
          style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: tab === k ? color.frame : "rgba(159,203,255,0.24)", backgroundColor: tab === k ? "rgba(159,203,255,0.14)" : "transparent" }}>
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
  if (uri) return <Image source={{ uri }} accessible={false} style={{ width: w, height: h, backgroundColor: "rgba(159,203,255,0.08)" }} resizeMode="cover" />;
  // Small enough that the longest word fits on one line (no "Metamor-phosis").
  const pad = Math.round(w / 9);
  const longest = Math.max(...String(title).split(/\s+/).map((x) => x.length), 4);
  const size = Math.max(7, Math.min(Math.round(w / 6.5), Math.floor((w - pad * 2) / (longest * 0.62))));
  return (
    <View accessible={false} style={{ width: w, height: h, padding: pad, justifyContent: "space-between", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "#0B1220" }}>
      <Text numberOfLines={5} style={{ fontFamily: font.bodyBold, fontSize: size, lineHeight: Math.round(size * 1.25), color: "#FFFFFF" }}>{title}</Text>
      <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: Math.max(7, Math.round(w / 9)), color: color.muted }}>{author}</Text>
    </View>
  );
}

// Your progress in a book read here: 0–1, or null.
const progressOf = (player, id) => (player?.books?.[id]?.pct != null ? Number(player.books[id].pct) || 0 : null);

function BookPage({ book, user, player, onBook, onRead }) {
  const { color, font } = useTheme();
  const [logged, setLogged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listen, setListen] = useState(false);
  const [saved, setSaved] = useState(null); // on this phone: null (unknown) | true | false | "busy"
  const text = textOf(book.id);
  const pct = progressOf(player, book.id);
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
          {text ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.gold }}>{done ? t.library.finishedMark : pct != null ? fill(t.library.pctRead, { pct: Math.round(pct * 100) }) : fill(t.library.timeAt, { time: timeText(minutesFor(text.words, wpm), t.reader.time) })}</Text> : null}
        </View>
      </View>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: color.gold }}>{book.line}</Text>
      {/* The whole book, here: read it (or go on where you were), listen to it, the German original. */}
      {text ? (
        <View style={{ gap: 10 }}>
          <SysButton label={pct != null && pct < 0.995 ? fill(t.library.continueAt, { pct: Math.round(pct * 100) }) : pct != null ? t.library.readAgain : t.library.readHere} onPress={() => onRead(book.id)} />
          {editions.map((e) => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => onRead(e.id)} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.library.german}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: listen }} onPress={() => setListen((v) => !v)} style={{ minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", paddingHorizontal: 14 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, letterSpacing: 1.5, color: "#FFFFFF" }}>{`${t.library.listen} ${listen ? "▴" : "▾"}`}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.library.listenSub}</Text>
          </Pressable>
          {listen ? (
            <View style={{ padding: 14, backgroundColor: "#0E1118", borderWidth: 1, borderColor: "rgba(159,203,255,0.18)" }}>
              <Listen bookId={book.id} user={user} pal={{ text: "#E8ECF4", muted: "#93A0B4", accent: "#9FCBFF", line: "rgba(159,203,255,0.22)", bg: "#0B0F16" }} />
            </View>
          ) : null}
        </View>
      ) : null}
      <Label tone={color.hi}>{t.library.why}</Label>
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
      <Label tone={color.hi}>{t.library.story}</Label>
      {book.story.map((x, i) => <Para key={i}>{x}</Para>)}
      {book.parts?.length ? <Label tone={color.hi}>{t.library.parts}</Label> : null}
      {(book.parts ?? []).map((p, i) => (
        <Frame key={i} cut={10} contentStyle={{ padding: 14, gap: 6 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{p.t}</Text>
          <Para>{p.x}</Para>
        </Frame>
      ))}
      <Label tone={color.hi}>{t.library.ideas}</Label>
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
        {text ? null : book.find ? (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(book.find).catch(() => {})} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.library.whole}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.library.wholeSub}</Text>
          </Pressable>
        ) : (
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.library.notFree}</Text>
        )}
      </View>
      {/* This edition: who translated it, where it's from, the cover painting; keep it on the phone; start over. */}
      {text ? (
        <View style={{ gap: 6, marginTop: 4 }}>
          <Label tone={color.hi}>{t.library.edition}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{text.notice ? t.library.pgLine : fill(t.library.editionLine, { by: text.by ? fill(t.library.translatedBy, { by: text.by }) : "", src: text.src })}</Text>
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
          <Label tone={color.hi}>{t.library.next}</Label>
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

function PoemPage({ poem }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{poem.title}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.muted }}>{`${poem.author}, ${poem.year}${poem.lang ? `  ·  ${poem.lang}` : ""}`}</Text>
      </View>
      <Frame cut={12} contentStyle={{ paddingHorizontal: 16, paddingVertical: 16 }}>
        {poem.lines.map((l, i) => (l ? (
          <Text key={i} selectable style={{ fontFamily: font.body, fontSize: 16, lineHeight: 26, color: "#FFFFFF" }}>{l}</Text>
        ) : <View key={i} style={{ height: 14 }} />))}
      </Frame>
      <Label tone={color.hi}>{t.library.says}</Label>
      <Para>{poem.says}</Para>
      <Label tone={color.hi}>{t.library.keep}</Label>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: color.gold }}>{poem.keep}</Text>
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
          <Pressable accessibilityRole="button" onPress={() => setSeed((x) => x + 7)} style={{ minHeight: 48, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)" }}>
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

export default function Library({ user, player, onClose, startBook: firstBook = null, startTab = null, startWriter = null }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(startTab ?? "books");
  const [writer, setWriter] = useState(startWriter ?? null); // the poem writer: { way?, prompt?, edit? }
  const [open, setOpen] = useState(firstBook ? { book: firstBook } : null); // { book } | { poem }
  const [reading, setReading] = useState(null); // a book id open in the reader
  const [readMsg, setReadMsg] = useState(null);
  // Opened straight at a book (from a reading quest): back closes, it doesn't go to the list.
  const back = () => (open && !(firstBook && open.book === firstBook) ? setOpen(null) : onClose());
  const book = open?.book ? bookById[open.book] : null;
  const poem = open?.poem ? poemById[open.poem] : null;
  return (
    <Modal animationType="slide" visible onRequestClose={back}>
      <SwipeBack home onBack={back}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView key={open ? `${open.book ?? open.poem}` : tab} keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, maxWidth: 560, width: "100%", alignSelf: "center", gap: 12 }}>
            <Pressable accessibilityRole="button" onPress={back} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${open ? t.library.title : t.learn.title}`}</Text>
            </Pressable>
            {readMsg ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{readMsg}</Text> : null}
            {book ? <BookPage book={book} user={user} player={player} onBook={(id) => setOpen({ book: id })} onRead={setReading} /> : null}
            {poem ? <PoemPage poem={poem} /> : null}
            {!open ? (
              <>
                <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{t.library.title}</Text>
                <Para muted>{t.library.sub}</Para>
                <Tabs tab={tab} setTab={setTab} />
                {/* Your book (or three picks), then the books in three steps: start here, next step, the big ones. */}
                {tab === "books" && user && player ? <ReadingBox user={user} player={player} onOpenBook={(id) => setOpen({ book: id })} onRead={setReading} /> : null}
                {tab === "books" ? GROUPS.map((g) => (
                  <View key={g} style={{ gap: 2, marginTop: 8 }}>
                    <Label tone={color.hi}>{t.library.groups[g].t}</Label>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, marginBottom: 4 }}>{t.library.groups[g].sub}</Text>
                    {booksIn(g).map((b) => {
                      const pc = progressOf(player, b.id);
                      const here = hasText(b.id);
                      return (
                        <Pressable key={b.id} accessibilityRole="button" onPress={() => setOpen({ book: b.id })} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, flexDirection: "row", gap: 12 }}>
                          <Cover id={b.id} title={b.title} author={b.author} w={52} />
                          <View style={{ flex: 1, gap: 3 }}>
                            <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{(player?.booksDone ?? []).includes(b.id) ? `✓ ${b.title}` : b.title}</Text>
                            <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{`${b.author}  ·  ${fill(t.reading.pagesN, { n: b.pages })}  ·  ${t.reading.levels[b.level ?? "medium"]}`}</Text>
                            <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{b.line}</Text>
                            {here ? (
                              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
                                <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, color: color.accent }}>{t.library.inApp.toUpperCase()}</Text>
                                {pc != null ? <View style={{ flex: 1, maxWidth: 120, height: 3, backgroundColor: "rgba(159,203,255,0.18)" }}><View style={{ height: 3, width: `${Math.round(pc * 100)}%`, backgroundColor: color.gold }} /></View> : null}
                                {pc != null ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 11, color: color.gold }}>{`${Math.round(pc * 100)}%`}</Text> : null}
                              </View>
                            ) : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )) : null}
                {tab === "poems" ? POEMS.map((p) => (
                  <Pressable key={p.id} accessibilityRole="button" onPress={() => setOpen({ poem: p.id })} style={{ minHeight: 52, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, gap: 2 }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{p.title}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{`${p.author}, ${p.year}`}</Text>
                  </Pressable>
                )) : null}
                {tab === "write" ? <Write user={user} player={player} mine={player?.myPoems ?? []} writer={writer} setWriter={setWriter} /> : null}
              </>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
      {reading ? (
        <Reader user={user} player={player} bookId={reading} onClose={(r) => { setReading(null); setReadMsg(r?.minutes ? fill(t.library.readLogged, { min: r.minutes }) : null); }} />
      ) : null}
    </Modal>
  );
}
