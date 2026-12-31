// What to read (game/reading.js): your book and how far you are, or, without one, three picks with why and how long.
// In a reading quest's window and at the top of Learn → Books and poems.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { bookProgress, currentBook, PAGES_PER_SESSION, readLength, readPicks } from "../game/reading";
import { SCHOOL_NAMES } from "../game/quotes";
import { finishBook, setPage, startBook } from "../lib/reading";
import { hasText, kindOf, minutesFor, startWpm, textOf, timeText } from "../game/books";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Label, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
export const lengthText = (len) => (len.weeks ? fill(t.reading.weeks, { n: len.weeks }) : fill(t.reading.days, { n: len.days }));

export default function ReadingBox({ user, player, onOpenBook, onRead = null, picks = 3 }) {
  const { color, font } = useTheme();
  const book = currentBook(player);
  const [page, setPageText] = useState("");
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const run = async (fn, done) => {
    if (busy) return;
    setBusy(true); setMsg(null);
    try { await fn(); if (done) { doneFeel(); setMsg(done); } else tapFeel(); } catch { setMsg(t.reading.failed); } finally { setBusy(false); }
  };
  const small = { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted };
  const link = { fontFamily: font.bodyBold, fontSize: 13, color: color.accent };
  const input = { minHeight: 44, paddingHorizontal: 10, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) };

  if (book) {
    const pr = bookProgress(book);
    // A book you can read in the app: how far you are and the time left at your speed, and one button back in.
    const text = book.bookId ? textOf(book.bookId) : null;
    const read = text ? () => (onRead ? onRead(book.bookId) : onOpenBook?.(book.bookId)) : null;
    const pct = book.pct ?? 0;
    const wpm = player?.readWpm?.[kindOf(book.bookId)] ?? startWpm(book.bookId);
    return (
      <View style={{ gap: 8, padding: 12, borderLeftWidth: 2, borderLeftColor: color.gold, backgroundColor: alpha(color.gold, 0.05) }}>
        <Label tone={color.gold}>{t.reading.yourBook}</Label>
        <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 23, color: "#FFFFFF" }}>{book.title}</Text>
        {book.author ? <Text style={small}>{book.author}</Text> : null}
        {text ? (
          <View style={{ gap: 8 }}>
            {book.name ? <Text style={small}>{fill(t.library.holy.lastAt, { name: book.name })}</Text> : (
              <>
                <View style={{ height: 3, backgroundColor: alpha(color.gold, 0.15) }}><View style={{ height: 3, width: `${Math.round(pct * 100)}%`, backgroundColor: color.gold }} /></View>
                <Text style={small}>{`${fill(t.library.pctRead, { pct: Math.round(pct * 100) })}  ·  ${fill(t.reading.left, { len: timeText(minutesFor(text.words * (1 - pct), wpm), t.reader.time) })}`}</Text>
              </>
            )}
            {read ? <SysButton label={book.name ? fill(t.library.holy.continueAt, { name: book.name.toUpperCase() }) : pct > 0 ? fill(t.library.continueAt, { pct: Math.round(pct * 100) }) : t.library.readHere} onPress={read} /> : null}
          </View>
        ) : pr ? (
          <View style={{ gap: 5 }}>
            <View style={{ height: 3, backgroundColor: alpha(color.gold, 0.15) }}><View style={{ height: 3, width: `${pr.ratio * 100}%`, backgroundColor: color.gold }} /></View>
            <Text style={small}>{`${fill(t.reading.pageOf, { page: book.page, pages: book.pages })}  ·  ${fill(t.reading.left, { len: lengthText(pr) })}`}</Text>
          </View>
        ) : book.page ? <Text style={small}>{fill(t.reading.pageOnly, { page: book.page })}</Text> : null}
        {text ? null : (<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TextInput value={page} onChangeText={(x) => setPageText(x.replace(/[^0-9]/g, "").slice(0, 4))} placeholder={t.reading.pageNow} placeholderTextColor={color.muted}
            keyboardType="number-pad" returnKeyType="done" accessibilityLabel={t.reading.pageNow} style={[input, { width: 110 }]}
            onSubmitEditing={() => page && run(() => setPage(user.uid, player, page)).then(() => setPageText(""))} />
          <Pressable accessibilityRole="button" disabled={busy || !page} onPress={() => run(() => setPage(user.uid, player, page)).then(() => setPageText(""))}
            style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: color.frame, opacity: page ? 1 : 0.4 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: "#FFFFFF" }}>{t.reading.savePage}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(() => setPage(user.uid, player, book.page + PAGES_PER_SESSION))}
            style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center" }}>
            <Text style={link}>{fill(t.reading.plusSession, { n: PAGES_PER_SESSION })}</Text>
          </Pressable>
        </View>)}
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18 }}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(() => finishBook(user.uid, player, true), fill(t.reading.doneMsg, { title: book.title }))} style={{ minHeight: 40, justifyContent: "center" }}>
            <Text style={link}>{t.reading.finished}</Text>
          </Pressable>
          {book.bookId && onOpenBook ? (
            <Pressable accessibilityRole="button" onPress={() => onOpenBook(book.bookId)} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={link}>{t.reading.overview}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(() => finishBook(user.uid, player, false))} style={{ minHeight: 40, justifyContent: "center" }}>
            <Text style={{ ...link, color: color.muted }}>{t.reading.change}</Text>
          </Pressable>
        </View>
        {msg ? <Text style={{ ...small, color: color.gold }}>{msg}</Text> : null}
      </View>
    );
  }

  const list = readPicks(player, picks);
  return (
    <View style={{ gap: 10, padding: 12, borderLeftWidth: 2, borderLeftColor: color.accent, backgroundColor: alpha(color.accent, 0.04) }}>
      <Label tone={color.hi}>{t.reading.whatToRead}</Label>
      <Text style={small}>{t.reading.pickSub}</Text>
      {list.map(({ book: b, why, school }) => (
        <View key={b.id} style={{ gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.line }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{b.title}<Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{`  ${b.author}`}</Text></Text>
          <Text style={{ ...small, color: color.text }}>{`${fill(t.reading.pagesN, { n: b.pages })} · ${lengthText(readLength(b.pages))} · ${t.reading.levels[b.level ?? "medium"]}`}</Text>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: color.gold }}>{why === "school" ? fill(t.reading.why.school, { school: SCHOOL_NAMES[school] ?? school }) : t.reading.why[why]}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{b.line}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", columnGap: 18, flexWrap: "wrap" }}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(() => startBook(user.uid, { bookId: b.id }), fill(t.reading.started, { title: b.title }))} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={link}>{t.reading.readThis}</Text>
            </Pressable>
            {hasText(b.id) && (onRead || onOpenBook) ? (
              <Pressable accessibilityRole="button" onPress={() => (onRead ? onRead(b.id) : onOpenBook(b.id))} style={{ minHeight: 40, justifyContent: "center" }}>
                <Text style={link}>{`${t.library.inApp} ›`}</Text>
              </Pressable>
            ) : null}
            {onOpenBook ? (
              <Pressable accessibilityRole="button" onPress={() => onOpenBook(b.id)} style={{ minHeight: 40, justifyContent: "center" }}>
                <Text style={{ ...link, color: color.muted }}>{t.reading.whatIsIt}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ))}
      <View style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.line }}>
        <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.muted }}>{t.reading.own}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput value={own} onChangeText={(x) => setOwn(x.slice(0, 80))} placeholder={t.reading.ownPh} placeholderTextColor={color.muted} accessibilityLabel={t.reading.ownPh}
            returnKeyType="done" onSubmitEditing={() => own.trim().length >= 2 && run(() => startBook(user.uid, { title: own }), fill(t.reading.started, { title: own.trim() })).then(() => setOwn(""))}
            style={[input, { flex: 1 }]} />
          <SysButton label={t.reading.ownStart} disabled={busy || own.trim().length < 2} style={{ minHeight: 44, minWidth: 84 }}
            onPress={() => run(() => startBook(user.uid, { title: own }), fill(t.reading.started, { title: own.trim() })).then(() => setOwn(""))} />
        </View>
      </View>
      {msg ? <Text style={{ ...small, color: color.gold }}>{msg}</Text> : null}
    </View>
  );
}
