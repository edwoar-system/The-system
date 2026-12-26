// Learn → Books and poems (game/library.js): classic books as a quick overview (the best parts, the big ideas,
// questions), the whole book free when it's public domain, poems to read, and writing your own.
// Reading an overview can be logged as a reading session (did:reading:train:<min>).
import { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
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

function BookPage({ book, user, player, onBook }) {
  const { color, font } = useTheme();
  const [logged, setLogged] = useState(false);
  const [busy, setBusy] = useState(false);
  const log = async () => {
    if (busy || logged || !user) return;
    setBusy(true);
    try {
      await completeQuest(user.uid, didId("reading", "train", book.mins), "did", null, { note: fill(t.library.logNote, { title: book.title }).slice(0, 80) });
      doneFeel(); setLogged(true);
    } catch { /* the banner shows a lost connection */ } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{book.title}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.muted }}>{fill(t.library.meta, { author: book.author, year: book.year, pages: book.pages, min: book.mins })}</Text>
      </View>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: color.gold }}>{book.line}</Text>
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
      <Label tone={color.hi}>{t.library.parts}</Label>
      {book.parts.map((p, i) => (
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
        {book.find ? (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(book.find).catch(() => {})} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.library.whole}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.library.wholeSub}</Text>
          </Pressable>
        ) : (
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.library.notFree}</Text>
        )}
      </View>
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
            {book ? <BookPage book={book} user={user} player={player} onBook={(id) => setOpen({ book: id })} /> : null}
            {poem ? <PoemPage poem={poem} /> : null}
            {!open ? (
              <>
                <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{t.library.title}</Text>
                <Para muted>{t.library.sub}</Para>
                <Tabs tab={tab} setTab={setTab} />
                {/* Your book (or three picks), then the books in three steps: start here, next step, the big ones. */}
                {tab === "books" && user && player ? <ReadingBox user={user} player={player} onOpenBook={(id) => setOpen({ book: id })} /> : null}
                {tab === "books" ? GROUPS.map((g) => (
                  <View key={g} style={{ gap: 2, marginTop: 8 }}>
                    <Label tone={color.hi}>{t.library.groups[g].t}</Label>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, marginBottom: 4 }}>{t.library.groups[g].sub}</Text>
                    {booksIn(g).map((b) => (
                      <Pressable key={b.id} accessibilityRole="button" onPress={() => setOpen({ book: b.id })} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, gap: 3 }}>
                        <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{(player?.booksDone ?? []).includes(b.id) ? `✓ ${b.title}` : b.title}</Text>
                        <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{`${b.author}  ·  ${fill(t.reading.pagesN, { n: b.pages })}  ·  ${lengthText(readLength(b.pages))}  ·  ${t.reading.levels[b.level ?? "medium"]}`}</Text>
                        <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{b.line}</Text>
                      </Pressable>
                    ))}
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
    </Modal>
  );
}
