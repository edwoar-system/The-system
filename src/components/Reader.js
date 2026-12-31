// The reader: a whole book from the website, read like an e-reader (game/books.js says why it looks like this).
// Pages by default: tap the right side or swipe left for the next page, the left side or swipe right to go back,
// the middle for the menu (contents, text settings, listen). Long-press a paragraph to keep it in your quotes.
// The text sits on a grid of whole lines (every block is a multiple of the line height), so a page never cuts a
// line in half. One chapter (or part of a long one) is laid out at a time.
// Listening: a volunteers' recording (Listen.js) or the phone's own voice (Aloud.js), which reads from the page
// you're on; the sentence it's at is marked and the page turns along, until you turn pages yourself.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, AppState, Modal, PanResponder, Platform, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import { Literata_400Regular } from "@expo-google-fonts/literata/400Regular";
import { Literata_400Regular_Italic } from "@expo-google-fonts/literata/400Regular_Italic";
import { Literata_600SemiBold } from "@expo-google-fonts/literata/600SemiBold";
import { AUDIO, DEFAULTS, SIZES, SPACINGS, addActive, baseOf, blockText, bookAt, bookPct, chapterName, cleanSettings, findPlace, groupLabel, kindOf, learnWpm, markRuns, minutesFor, numberInView, numberStart, paletteFor, plain, plainOf, raised, runs, startWpm, textOf, timeText, verseRef, wordsLeft } from "../game/books";
import { bookById } from "../game/library";
import { chapterBlocks, closeBook, keepPos, lastPlace, loadIndex, loadPart } from "../lib/books";
import { addMyQuote } from "../lib/player";
import { doneFeel, tapFeel } from "../lib/haptics";
import Listen from "./Listen";
import { AloudBar, AloudPanel, BAR_H, useAloud } from "./Aloud";
import { t } from "../i18n";

const SETTINGS_KEY = "reader-settings";
const WPM_KEY = "reader-wpm";
const SERIF = { r: "Literata_400Regular", i: "Literata_400Regular_Italic", b: "Literata_600SemiBold" };
const SANS = { r: "InstrumentSans_400Regular", i: "InstrumentSans_400Regular", b: "InstrumentSans_600SemiBold" };
const fill = (s, v) => Object.entries(v ?? {}).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s ?? ""));

// One paragraph's text with its italics, the speaker's name in a dialogue and the Bible's verse numbers.
// mark: { from, to } in the plain text, the sentence being read aloud.
function Runs({ s, f, num, mark = null, tint }) {
  const list = mark ? markRuns(runs(s), mark.from, mark.to) : runs(s);
  return list.map((r, k) => (r.v ? <Text key={k} style={num}>{`${raised(r.v)}\u202F`}</Text>
    : r.i || r.b || r.on ? <Text key={k} style={[(r.i || r.b) && { fontFamily: r.b ? f.b : f.i, fontStyle: f === SANS && r.i ? "italic" : "normal" }, r.on && tint]}>{r.t}</Text> : r.t));
}
// Lines of verse are marked whole: which ones does the sentence touch?
const lineMarked = (lines, k, mark) => {
  if (!mark) return false;
  let at = 0;
  for (let i = 0; i < k; i++) at += plain(lines[i]).trim().length + 1;
  return at < mark.to && at + plain(lines[k]).trim().length > mark.from;
};

// A block of the chapter. `after` = the block before it (no indent after a heading, a break, a quote or verse).
const Block = memo(function Block({ b, prev, st, f, onLayout, mark = null }) {
  if (typeof b === "string") {
    const indent = prev != null && typeof prev === "string";
    const gap = prev != null && typeof prev !== "string" && (prev.v || prev.q != null);
    return <Text onLayout={onLayout} style={[st.p, gap && st.afterP]}>{indent ? "\u2003" : ""}<Runs s={b} f={f} num={st.num} mark={mark} tint={st.tint} /></Text>;
  }
  // The Quran: every verse on its own, its number beside it.
  if (b.a != null) {
    return (
      <View onLayout={onLayout} style={[{ flexDirection: "row" }, prev?.a == null && st.afterP]}>
        <Text style={st.numCol}>{b.n}</Text>
        <Text style={[st.p, { flex: 1 }]}><Runs s={b.a} f={f} mark={mark} tint={st.tint} /></Text>
      </View>
    );
  }
  if (b.m != null) return <Text onLayout={onLayout} style={[b.s ? st.mSmall : st.m, prev != null && typeof prev !== "string" && !prev.m && st.afterP]}><Runs s={b.m} f={f} mark={mark} tint={st.tint} /></Text>;
  if (b.h != null) return <Text onLayout={onLayout} style={[st.h, prev == null && { marginTop: 0 }]}>{mark ? <Text style={st.tint}>{plain(b.h)}</Text> : plain(b.h)}</Text>;
  if (b.v) {
    return (
      <View onLayout={onLayout} style={[st.verse, b.q && st.verseQ, b.f && st.verseF, (prev == null || (b.f && prev.h != null)) && { marginTop: 0 }]}>
        {b.v.map((l, k) => <Text key={k} style={st.line}><Runs s={l} f={f} num={st.num} mark={lineMarked(b.v, k, mark) ? { from: 0, to: l.length } : null} tint={st.tint} /></Text>)}
      </View>
    );
  }
  if (b.q != null) return <Text onLayout={onLayout} style={[st.q, prev != null && typeof prev === "string" && st.afterP]}><Runs s={b.q} f={f} mark={mark} tint={st.tint} /></Text>;
  // A small note under a chapter; the next one right below it is indented like a paragraph.
  if (b.n != null) return <Text onLayout={onLayout} style={[st.n, prev != null && prev.n == null && st.afterP]}>{prev?.n != null ? "\u2003" : ""}<Runs s={b.n} f={f} /></Text>;
  if (b.br) return <Text onLayout={onLayout} style={st.br}>⁂</Text>;
  return <View onLayout={onLayout} />;
});

// The chapter's heading, made a whole number of lines tall (measured, then padded).
function Head({ ch, f, pal, size, lineH }) {
  const [h, setH] = useState(0);
  const cont = !!ch.n && !String(ch.n).startsWith("1/");
  const box = h ? Math.ceil(h / lineH) * lineH : undefined;
  const label = ch.c?.length === 1 && (ch.t === ch.c[0] || ch.t.startsWith(ch.c[0].replace(/s$/, ""))) ? null : groupLabel(ch); // "Genesis 1" says it already
  return (
    <View style={{ height: box, overflow: "hidden" }}>
      <View onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))} style={{ alignItems: "center", paddingTop: cont ? 0 : lineH * 2, paddingBottom: cont ? lineH : lineH * 1.5 }}>
        {cont ? (
          <Text style={{ fontFamily: f.i, fontSize: size * 0.85, lineHeight: lineH, color: pal.muted, textAlign: "center" }}>{fill(t.reader.continued, { name: ch.s ? `${ch.t}. ${ch.s}` : ch.t })}</Text>
        ) : (
          <>
            {label ? <Text style={{ fontFamily: f.r, fontSize: Math.round(size * 0.7), lineHeight: lineH, letterSpacing: 2, color: pal.muted, textAlign: "center", textTransform: "uppercase" }}>{label}</Text> : null}
            {ch.t ? <Text style={{ fontFamily: f.b, fontSize: Math.round(size * (ch.s ? 1.15 : 1.45)), lineHeight: Math.round(size * (ch.s ? 1.15 : 1.45) * 1.3), color: pal.text, textAlign: "center", marginTop: label ? lineH * 0.5 : 0 }}>{ch.t}</Text> : null}
            {ch.s ? <Text style={{ fontFamily: f.b, fontSize: Math.round(size * 1.3), lineHeight: Math.round(size * 1.3 * 1.3), color: pal.text, textAlign: "center", marginTop: lineH * 0.25 }}>{ch.s}</Text> : null}
            <Text style={{ fontFamily: f.r, fontSize: size, lineHeight: lineH, color: pal.accent, marginTop: lineH * 0.5 }}>{"—"}</Text>
          </>
        )}
      </View>
    </View>
  );
}

export default function Reader({ user, player, bookId, start = null, aloud = false, onClose }) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const [fontsOk] = useFonts({ Literata_400Regular, Literata_400Regular_Italic, Literata_600SemiBold });
  const base = baseOf(bookId);
  const book = bookById[base];
  const kind = kindOf(base);
  const plainId = plainOf(bookId); // the same chapters in plain words: the menu switches between the two
  const [ed, setEd] = useState(bookId); // the edition on screen
  const edNow = useRef(bookId);
  const [edErr, setEdErr] = useState(false);
  const [index, setIndex] = useState(null);
  const [err, setErr] = useState(null);
  const [ch, setCh] = useState(null);
  const [blocks, setBlocks] = useState(null);
  const [settings, setSettings] = useState(DEFAULTS);
  const [chrome, setChrome] = useState(false);
  const [sheet, setSheet] = useState(null); // "aa" | "toc" | "listen" | "end" | { quote }
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [laid, setLaid] = useState(0);
  const [wpm, setWpm] = useState(player?.readWpm?.[kind] ?? startWpm(base));
  const [still, setStill] = useState(false);
  const [listenOn, setListenOn] = useState(false); // the recording's player stays while you read, once opened
  const [listenTab, setListenTab] = useState(AUDIO[baseOf(bookId)] ? "rec" : "voice"); // a recording, or the phone's voice
  const [hush, setHush] = useState(0); // the phone's voice begins: the recording pauses
  const offs = useRef([]);
  const contentH = useRef(0);
  const target = useRef(null); // after the next layout: { p } (a block) or { end: true }
  const at = useRef(null); // just switched version: { ch, n, y, t } = the numbered chapter it landed on, and when
  const scroller = useRef(null);
  const sheetScroll = useRef(null);
  const fade = useRef(new Animated.Value(1)).current;
  const lastTurn = useRef(Date.now());
  const active = useRef(0);
  const closing = useRef(false);
  const hour = new Date().getHours();
  const pal = paletteFor(settings.theme, hour);
  const f = settings.font === "sans" ? SANS : SERIF;
  const size = settings.size;
  const lineH = Math.round(size * settings.lh);
  const paged = settings.mode === "page";

  // The phone reads aloud: the time counts as reading, the page follows the voice (`follow`) until you turn it yourself.
  const al = useAloud({ id: ed, base, index, title: book?.title ?? "", author: book?.author ?? "", onHeard: (sec) => { active.current += sec; lastTurn.current = Date.now(); } });
  const [follow, setFollow] = useState(true);

  // Layout: a column of at most ~34 em, a status line above and below, whole lines per page.
  const side = W < 500 ? 24 : 32;
  const colW = Math.min(W - side * 2, Math.round(size * 34));
  const topH = insets.top + 34;
  const botH = insets.bottom + 34 + (al.open ? BAR_H : 0);
  const avail = Math.max(lineH * 4, H - topH - botH);
  const pageH = Math.floor(avail / lineH) * lineH;
  const winTop = topH + Math.floor((avail - pageH) / 2);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => setStill(!!v)).catch(() => {});
    AsyncStorage.getItem(SETTINGS_KEY).then((s) => s && setSettings(cleanSettings(JSON.parse(s)))).catch(() => {});
    AsyncStorage.getItem(WPM_KEY).then((s) => { const v = s ? JSON.parse(s)?.[kind] : null; if (v && !player?.readWpm?.[kind]) setWpm(v); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Open the book where you left it (the newer of this phone's and your account's place), or at `start`.
  const openChapter = useCallback(async (idx, i, land, id = edNow.current) => {
    const c = idx.ch[i];
    if (!c) return;
    try {
      const part = await loadPart(id, c.k);
      const first = idx.ch.findIndex((x) => x.k === c.k);
      edNow.current = id;
      setEd(id);
      setIndex(idx);
      at.current = null;
      offs.current = [];
      contentH.current = 0;
      target.current = land;
      setPage(0);
      setPages(1);
      setBlocks(part[i - first] ?? []);
      setCh(i);
      // The next part of a long book comes down while you read this one.
      const next = idx.ch[i + 1];
      if (next && next.k !== c.k) loadPart(id, next.k).catch(() => {});
    } catch {
      setErr("load");
    }
  }, []);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // start: a place, or one by name ("Genesis 1", "Surah 2:255": the links on a holy book's page).
        const { id, pos: was } = start ? { id: bookId, pos: start.ref ? null : start } : await lastPlace(bookId, player, bookId !== base);
        const idx = await loadIndex(id);
        const pos = start?.ref ? await findPlace(idx, start.ref, (i) => chapterBlocks(id, i)) : was;
        if (!live) return;
        const i = Math.max(0, Math.min(idx.ch.length - 1, pos?.ch ?? 0));
        await openChapter(idx, i, { p: pos?.p ?? 0, f: pos?.f ?? 0 }, id);
      } catch {
        if (live) setErr("load");
      }
    })();
    return () => { live = false; };
  }, [bookId]); // eslint-disable-line react-hooks/exhaustive-deps

  // After a layout: how many pages, and land where we wanted (a block, or the end when going back a chapter).
  useEffect(() => {
    if (!blocks || !contentH.current) return;
    const n = paged ? Math.max(1, Math.ceil((contentH.current - 2) / pageH)) : 1;
    setPages(n);
    // Switching version lands on a chapter's number: do it again when the heading above it gets its final height,
    // right after the first layout.
    const again = at.current?.land && Date.now() - at.current.t < 600 ? at.current.land : null;
    const tg = target.current ?? again;
    if (!tg) return;
    target.current = null;
    const top = offs.current[tg.p] ?? 0;
    const end = offs.current[tg.p + 1] ?? contentH.current;
    const y = tg.p ? top + (tg.f ?? 0) * Math.max(0, end - top) : 0;
    if (paged) {
      const pg = tg.end ? n - 1 : Math.max(0, Math.min(n - 1, Math.floor((y + 2) / pageH)));
      setPage(pg);
      if (tg.n != null) at.current = { ch, n: tg.n, y: pg * pageH, t: at.current?.t ?? Date.now(), land: tg };
    } else {
      const most = Math.max(0, contentH.current - (H - topH - botH)); // as far down as it scrolls
      const sy = tg.end ? most : Math.min(y, most);
      scrollY.current = sy;
      if (tg.n != null) at.current = { ch, n: tg.n, y: sy, t: at.current?.t ?? Date.now(), land: tg };
      requestAnimationFrame(() => scroller.current?.scrollTo({ y: sy, animated: false }));
    }
  }, [laid, pageH, paged]); // eslint-disable-line react-hooks/exhaustive-deps

  // The block at the top of the page: where you are.
  const blockAt = useCallback((y) => {
    let p = 0;
    for (let i = 0; i < offs.current.length; i++) if ((offs.current[i] ?? Infinity) <= y + 2) p = i;
    return p;
  }, []);
  const frac = paged ? (page + 1) / pages : null;
  const [scrollFrac, setScrollFrac] = useState(0);
  const chFrac = paged ? frac : scrollFrac;
  const chWords = index?.ch?.[ch]?.w ?? 0;
  const pct = index && ch != null ? bookPct(index, ch, chFrac) : 0;
  const leftCh = minutesFor(chWords * (1 - chFrac), wpm);
  const leftBook = index && ch != null ? minutesFor(wordsLeft(index, ch, chFrac), wpm) : 0;
  // Where you are: the block at the top of the page and how far into it (0–1), so a long paragraph that runs over
  // several pages brings you back to the right page, whatever the text size.
  const posNow = useCallback(() => {
    const y = paged ? page * pageH : scrollY.current;
    const p = blockAt(y);
    const top = offs.current[p] ?? 0;
    const end = offs.current[p + 1] ?? contentH.current;
    const f = end > top ? Math.max(0, Math.min(1, (y - top) / (end - top))) : 0;
    return { ch: ch ?? 0, p, f: Math.round(f * 1000) / 1000 };
  }, [ch, page, pageH, paged, blockAt]);
  const scrollY = useRef(0);
  useEffect(() => {
    if (ch == null || target.current) return;
    keepPos(ed, posNow());
  }, [ch, page, scrollFrac, ed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Turning pages: the time on a page teaches the reader your speed and counts as reading.
  const turned = useCallback(() => {
    const now = Date.now();
    const sec = (now - lastTurn.current) / 1000;
    if (paged && pages > 0 && chWords && !al.busy) setWpm((w) => learnWpm(w, chWords / pages, sec));
    active.current = addActive(active.current, lastTurn.current, now);
    lastTurn.current = now;
  }, [paged, pages, chWords, al.busy]);
  const flip = useCallback((fn) => {
    if (still) return fn();
    fade.setValue(0.35);
    fn();
    Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: Platform.OS !== "web" }).start();
  }, [still, fade]);
  const next = useCallback(() => {
    if (!index || ch == null) return;
    turned();
    setFollow(false);
    if (paged && page < pages - 1) return flip(() => setPage(page + 1));
    if (ch < index.ch.length - 1) return flip(() => openChapter(index, ch + 1, { p: 0 }));
    setSheet("end");
  }, [index, ch, page, pages, paged, turned, flip, openChapter]);
  const prev = useCallback(() => {
    if (!index || ch == null) return;
    turned();
    setFollow(false);
    if (paged && page > 0) return flip(() => setPage(page - 1));
    if (ch > 0) flip(() => openChapter(index, ch - 1, { end: true }));
  }, [index, ch, page, paged, turned, flip, openChapter]);
  // The other version at the same numbered chapter. Both are loaded before anything changes, so without a connection
  // you stay where you are.
  const switchTo = async (id) => {
    if (id === ed || ch == null || !index) return;
    tapFeel();
    turned();
    const y = paged ? page * pageH : scrollY.current;
    const here = at.current;
    // Not moved since the last switch: the same chapter again, however short it is.
    const n = here && here.ch === ch && Math.abs(here.y - y) < lineH ? here.n : numberInView(blocks, offs.current, y, paged ? pageH : H - topH - botH, lineH);
    try {
      const idx = await loadIndex(id);
      const p = numberStart(await chapterBlocks(id, ch), n);
      setEdErr(false);
      await openChapter(idx, ch, { p, n }, id);
      keepPos(id, { ch, p, f: 0 });
    } catch {
      setEdErr(true);
    }
  };
  const goChapter = (i) => { setSheet(null); setChrome(false); turned(); setFollow(false); openChapter(index, i, { p: 0 }); };

  // ---- reading aloud: the page goes where the voice is ----
  const spot = al.open ? al.spot : null;
  // How far down the chapter the piece begins (a long paragraph runs over pages: by its share of the characters).
  const box = (p) => {
    const top = offs.current[p] ?? 0;
    return { top, room: Math.max(1, (offs.current[p + 1] ?? contentH.current) - top - lineH), len: Math.max(1, blockText(blocks?.[p]).length) };
  };
  const spotY = () => {
    if (!spot || spot.p < 0) return 0;
    const { top, room, len } = box(spot.p);
    return top + (spot.from / len) * room;
  };
  const seen = () => {
    if (!spot || spot.ch !== ch || !blocks) return false;
    const y = spotY() + lineH / 2;
    return paged ? Math.floor(y / pageH) === page : y >= scrollY.current && y < scrollY.current + (H - topH - botH);
  };
  const toVoice = () => {
    if (!spot || !index || target.current) return;
    if (spot.ch !== ch) { openChapter(index, spot.ch, { p: Math.max(0, spot.p) }); return; }
    if (!contentH.current || seen()) return;
    const y = spotY();
    if (paged) { const pg = Math.max(0, Math.min(pages - 1, Math.floor((y + lineH / 2) / pageH))); if (pg !== page) flip(() => setPage(pg)); }
    else scroller.current?.scrollTo({ y: Math.max(0, y - lineH * 3), animated: !still });
  };
  useEffect(() => {
    if (!spot) return;
    if (follow) toVoice();
    else if (seen()) setFollow(true); // you caught up with it, or it with you
  }, [spot, follow, ch, laid, pages, page, pageH]); // eslint-disable-line react-hooks/exhaustive-deps
  // The bar takes a strip of the page: stay at the same place when it comes or goes.
  const lastPos = useRef(null);
  useEffect(() => { if (blocks && !target.current) lastPos.current = posNow(); }, [blocks, posNow, pages, laid, scrollFrac]);
  const barOn = useRef(false);
  if (barOn.current !== al.open) {
    barOn.current = al.open;
    if (blocks && !target.current) target.current = lastPos.current;
  }
  // From the page you're on: the first sentence that begins on it.
  const readHere = () => {
    const y = paged ? page * pageH : scrollY.current;
    const p = blockAt(y);
    const { top, room, len } = box(p);
    const c = y > top + lineH / 2 ? Math.ceil(((y - lineH / 2 - top) / room) * len) : 0;
    setFollow(true);
    setHush((n) => n + 1);
    al.play({ ch, p: y < lineH ? 0 : p, c });
  };
  const listenPress = () => { if (al.busy || (al.spot && ["paused", "fail"].includes(al.state))) { setFollow(true); al.toggle(); } else readHere(); };
  const away = !!spot && !follow && !seen();
  const asked = useRef(aloud); // opened to be read aloud: it starts once the page is there
  useEffect(() => {
    if (!asked.current || !blocks || !contentH.current || !fontsOk) return undefined;
    const id = setTimeout(() => { if (asked.current) { asked.current = false; readHere(); } }, 400);
    return () => clearTimeout(id);
  }, [blocks, laid, fontsOk]); // eslint-disable-line react-hooks/exhaustive-deps

  // Taps and swipes over the page.
  const touch = useRef({ x: 0, y: 0, t: 0 });
  const handlers = useRef({});
  const menu = () => { setEdErr(false); setChrome((c) => !c); };
  handlers.current = { next, prev, toggle: menu, long: (y) => {
    const i = blockAt(page * pageH + y);
    const s = blocks?.[i]?.h != null || blocks?.[i]?.br ? null : blockText(blocks?.[i]);
    if (s) { tapFeel(); setSheet({ quote: s, from: verseRef(ed, index?.ch?.[ch], blocks, i) }); }
  } };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10,
    onPanResponderGrant: (e) => { touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, t: Date.now() }; },
    onPanResponderRelease: (e, g) => {
      const h = handlers.current;
      if (Math.abs(g.dx) > 40 && Math.abs(g.dx) > Math.abs(g.dy)) return g.dx < 0 ? h.next() : h.prev();
      if (Math.abs(g.dx) > 10 || Math.abs(g.dy) > 10) return undefined;
      if (Date.now() - touch.current.t > 480) return h.long(touch.current.y - winTopRef.current);
      const x = touch.current.x / (widthRef.current || 1);
      if (x < 0.3) return h.prev();
      if (x > 0.7) return h.next();
      return h.toggle();
    },
  }), []);
  const winTopRef = useRef(winTop);
  winTopRef.current = winTop;
  const widthRef = useRef(W);
  widthRef.current = W;

  // Keys on a computer: arrows, space, page up/down. Escape is the Modal's (onRequestClose: the open sheet, else the
  // book); handling it here as well closed the sheet and the book with one press.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
    const on = (e) => {
      if (sheet) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); handlers.current.next(); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); handlers.current.prev(); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [sheet]);

  // Settings are kept on this phone.
  const change = (patch) => {
    const s = cleanSettings({ ...settings, ...patch });
    target.current = posNow();
    at.current = null;
    setSettings(s);
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)).catch(() => {});
  };

  // Closing (or leaving the app): your place, your speed, and the time read as a session.
  const finish = useCallback(async (done = false, leave = true) => {
    if (closing.current) return;
    closing.current = true;
    if (leave) al.stop(); // counts what it read to you
    const now = Date.now();
    active.current += Math.min(60, Math.max(0, (now - lastTurn.current) / 1000));
    lastTurn.current = now;
    const minutes = active.current / 60;
    active.current = 0;
    AsyncStorage.getItem(WPM_KEY).then((s) => AsyncStorage.setItem(WPM_KEY, JSON.stringify({ ...(s ? JSON.parse(s) : {}), [kind]: wpm }))).catch(() => {});
    let res = null;
    if (user && index && ch != null) {
      try { res = await closeBook(user.uid, player, { id: ed, pos: posNow(), pct: done ? 1 : pct, wpm, kind, minutes, done, name: book?.kind === "scripture" ? index.ch[ch]?.t : null }); } catch { res = null; }
    }
    closing.current = false;
    if (leave) onClose?.(res ? { minutes: Math.round(minutes), res } : null);
  }, [user, player, index, ch, ed, posNow, pct, wpm, kind, onClose, book]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "background") finish(false, false); });
    return () => sub.remove();
  }, [finish]);

  const st = useMemo(() => {
    const base = { fontFamily: f.r, fontSize: size, lineHeight: lineH, color: pal.text };
    return {
      p: base,
      h: { ...base, fontFamily: f.b, marginTop: lineH, textAlign: "center" },
      verse: { marginTop: lineH, paddingLeft: Math.round(size * 1) },
      verseQ: { paddingLeft: Math.round(size * 2) },
      verseF: { paddingLeft: 0 },
      n: { ...base, fontSize: Math.round(size * 0.82), color: pal.muted },
      // Holy books: verse numbers raised in the text or beside the verse, a centred line, a psalm's heading.
      num: { fontFamily: SERIF.r, color: pal.accent },
      numCol: { width: Math.round(size * 1.9), fontFamily: SERIF.r, fontSize: Math.round(size * 0.68), lineHeight: lineH, color: pal.accent },
      m: { ...base, fontFamily: f.i, textAlign: "center" },
      mSmall: { ...base, fontSize: Math.round(size * 0.8), color: pal.muted, textAlign: "center" },
      line: base,
      tint: { backgroundColor: pal.mark },
      q: { ...base, paddingLeft: Math.round(size * 1.5), color: pal.text },
      afterP: { marginTop: lineH },
      br: { ...base, textAlign: "center", color: pal.muted, marginTop: 0 },
    };
  }, [f, size, lineH, pal]);

  const onBlock = useCallback((i) => (e) => { offs.current[i] = e.nativeEvent.layout.y; }, []);
  const chapter = index?.ch?.[ch];
  const body = blocks && chapter ? (
    <View key={ed} style={{ width: colW, alignSelf: "center" }} onLayout={(e) => { contentH.current = Math.round(e.nativeEvent.layout.height); setLaid((n) => n + 1); }}>
      <Head ch={chapter} f={f} pal={pal} size={size} lineH={lineH} />
      {blocks.map((b, i) => <Block key={`${ch}-${i}`} b={b} prev={i ? blocks[i - 1] : null} st={st} f={f} onLayout={onBlock(i)} mark={spot?.ch === ch && spot.p === i ? spot : null} />)}
      {!paged ? (
        <Pressable accessibilityRole="button" onPress={next} style={{ marginTop: lineH * 2, marginBottom: lineH * 4, minHeight: 48, alignItems: "center", justifyContent: "center", borderTopWidth: 1, borderColor: pal.line }}>
          <Text style={{ fontFamily: f.b, fontSize: size * 0.9, color: pal.accent }}>{ch < (index?.ch?.length ?? 0) - 1 ? `${t.reader.nextChapter} ›` : t.reader.theEnd}</Text>
        </Pressable>
      ) : <View style={{ height: lineH }} />}
    </View>
  ) : null;

  const openListen = () => { if (listenTab === "rec") setListenOn(true); setSheet("listen"); };
  const small = { fontFamily: SANS.r, fontSize: 11, letterSpacing: 0.3, color: pal.muted };
  const btn = { minHeight: 44, minWidth: 44, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" };
  const btnText = { fontFamily: SANS.b, fontSize: 14, color: pal.text };
  const ready = fontsOk && blocks && chapter;

  return (
    <Modal animationType="slide" visible onRequestClose={() => (sheet ? setSheet(null) : finish())}>
      <StatusBar style={pal.dark ? "light" : "dark"} />
      <View style={{ flex: 1, backgroundColor: pal.bg }}>
        {err ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
            <Text style={{ fontFamily: SERIF.r, fontSize: 18, lineHeight: 27, color: pal.text, textAlign: "center" }}>{t.reader.loadFailed}</Text>
            <Pressable accessibilityRole="button" onPress={() => { setErr(null); setIndex(null); loadIndex(edNow.current).then((idx) => openChapter(idx, 0, { p: 0 })).catch(() => setErr("load")); }} style={[btn, { borderWidth: 1, borderColor: pal.line }]}>
              <Text style={btnText}>{t.reader.retry}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => onClose?.(null)} style={btn}><Text style={[btnText, { color: pal.muted }]}>{t.reader.close}</Text></Pressable>
          </View>
        ) : !ready ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
            <ActivityIndicator color={pal.muted} />
            <Text style={small}>{book ? fill(t.reader.opening, { title: book.title }) : ""}</Text>
          </View>
        ) : (
          <>
            {/* The status lines: the chapter above; time left in it and how far through the book below. */}
            <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 8, left: side, right: side, alignItems: "center" }}>
              <Text numberOfLines={1} style={small}>{chapterName(chapter, t.reader)}</Text>
            </View>
            <View pointerEvents="none" style={{ position: "absolute", bottom: insets.bottom + 10, left: side, right: side, flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={small}>{fill(t.reader.leftInChapter, { time: timeText(leftCh, t.reader.time) })}</Text>
              <Text style={small}>{`${Math.round(pct * 100)}%`}</Text>
            </View>

            {paged ? (
              <View {...pan.panHandlers} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                <View style={{ position: "absolute", top: winTop, left: 0, right: 0, height: pageH, overflow: "hidden" }}>
                  <Animated.View style={{ transform: [{ translateY: -page * pageH }], opacity: fade }}>{body}</Animated.View>
                </View>
              </View>
            ) : (
              <ScrollView ref={scroller} style={{ position: "absolute", top: topH, left: 0, right: 0, bottom: botH }} scrollEventThrottle={100}
                onScroll={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const now = Date.now();
                  active.current = addActive(active.current, lastTurn.current, now);
                  lastTurn.current = now;
                  scrollY.current = y;
                  const max = Math.max(1, e.nativeEvent.contentSize.height - e.nativeEvent.layoutMeasurement.height);
                  setScrollFrac(Math.max(0, Math.min(1, y / max)));
                }}>
                <Pressable accessible={false} onPress={menu}>{body}</Pressable>
              </ScrollView>
            )}

            {/* The menu: closes the book, contents, text settings, listen; chapter steps and where you are. */}
            {chrome ? (
              <>
                <View style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: insets.top, backgroundColor: pal.bar, borderBottomWidth: 1, borderColor: pal.line }}>
                  <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 6, minHeight: 52 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={t.reader.close} onPress={() => finish()} style={btn}><Text style={[btnText, { fontSize: 22 }]}>‹</Text></Pressable>
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: SERIF.b, fontSize: 15, color: pal.text }}>{index?.title ?? book?.title ?? ""}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={t.reader.listen} onPress={openListen} style={btn}><Text style={btnText}>{t.reader.listenShort}</Text></Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={t.reader.contents} onPress={() => setSheet("toc")} style={btn}><Text style={btnText}>☰</Text></Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={t.reader.textSettings} onPress={() => setSheet("aa")} style={btn}><Text style={[btnText, { fontFamily: SERIF.r, fontSize: 18 }]}>Aa</Text></Pressable>
                  </View>
                </View>
                <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, paddingBottom: insets.bottom + 6, paddingTop: 8, paddingHorizontal: side, backgroundColor: pal.bar, borderTopWidth: 1, borderColor: pal.line, gap: 8 }}>
                  {plainId ? (
                    <>
                      <View accessibilityRole="radiogroup" accessibilityLabel={t.reader.version} style={{ flexDirection: "row", gap: 8 }}>
                        {[plainId, base].map((id) => (
                          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: ed === id }} onPress={() => switchTo(id)}
                            style={{ flex: 1, minHeight: 44, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: ed === id ? pal.accent : pal.line, backgroundColor: ed === id ? pal.bg : "transparent" }}>
                            <Text numberOfLines={1} style={[btnText, { color: ed === id ? pal.accent : pal.text }]}>{id === plainId ? t.reader.plain : textOf(id)?.by ?? t.reader.original}</Text>
                          </Pressable>
                        ))}
                      </View>
                      {edErr ? <Text accessibilityLiveRegion="polite" style={[small, { textAlign: "center", color: pal.accent }]}>{t.reader.versionFailed}</Text> : null}
                    </>
                  ) : null}
                  <View style={{ height: 3, backgroundColor: pal.line }}><View style={{ height: 3, width: `${pct * 100}%`, backgroundColor: pal.accent }} /></View>
                  <Text style={[small, { textAlign: "center" }]}>{fill(index.books ? t.reader.whereNamed : t.reader.where, { name: chapter.t, ch: (ch ?? 0) + 1, of: index.ch.length, pct: Math.round(pct * 100), book: timeText(leftBook, t.reader.time) })}</Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Pressable accessibilityRole="button" disabled={!ch} onPress={() => goChapter(ch - 1)} style={[btn, { opacity: ch ? 1 : 0.35 }]}><Text style={btnText}>{`‹ ${t.reader.prevChapter}`}</Text></Pressable>
                    <Pressable accessibilityRole="button" disabled={ch >= index.ch.length - 1} onPress={() => goChapter(ch + 1)} style={[btn, { opacity: ch < index.ch.length - 1 ? 1 : 0.35 }]}><Text style={btnText}>{`${t.reader.nextChapter} ›`}</Text></Pressable>
                  </View>
                </View>
              </>
            ) : null}
          </>
        )}

        {al.open && ready && !err && !chrome ? (
          <AloudBar al={al} pal={pal} away={away} onToggle={listenPress} onBack={() => setFollow(true)} onOpen={() => { setListenTab("voice"); setSheet("listen"); }}
            style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 30, paddingHorizontal: Math.max(8, side - 14) }} />
        ) : null}
        {listenOn && !al.open && sheet !== "listen" && !chrome ? (
          <Pressable accessibilityRole="button" onPress={() => setSheet("listen")} style={{ position: "absolute", bottom: insets.bottom + 34, alignSelf: "center", minHeight: 32, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: pal.line, backgroundColor: pal.bar }}>
            <Text style={small}>{t.reader.listening}</Text>
          </Pressable>
        ) : null}
        {sheet ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t.reader.closeSheet} onPress={() => setSheet(null)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)" }} />
        ) : null}
        {listenOn || sheet === "listen" ? (
          <View style={{ display: sheet === "listen" ? "flex" : "none", position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: H * 0.78, backgroundColor: pal.bar, borderTopWidth: 1, borderColor: pal.line, paddingBottom: insets.bottom + 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingTop: 4 }}>
              {AUDIO[base] ? (
                <View accessibilityRole="tablist" style={{ flexDirection: "row", paddingLeft: 2 }}>
                  {["rec", "voice"].map((k) => (
                    <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: listenTab === k }} onPress={() => { setListenTab(k); if (k === "rec") setListenOn(true); }}
                      style={{ minHeight: 44, paddingHorizontal: 8, marginRight: 6, justifyContent: "center" }}>
                      <Text style={[btnText, { color: listenTab === k ? pal.text : pal.muted, paddingBottom: 2, borderBottomWidth: 2, borderColor: listenTab === k ? pal.accent : "transparent" }]}>{t.aloud.tabs[k]}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : <View />}
              <Pressable accessibilityRole="button" onPress={() => setSheet(null)} style={btn}><Text style={[btnText, { color: pal.accent }]}>{t.reader.done}</Text></Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 18, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" }}>
              {listenOn && AUDIO[base] ? <View style={{ display: listenTab === "rec" ? "flex" : "none" }}><Listen bookId={base} user={user} pal={pal} hush={hush} onPlay={() => al.stop()} /></View> : null}
              {sheet === "listen" && listenTab === "voice" ? <AloudPanel al={al} pal={pal} onStart={listenPress} onHere={away ? readHere : null} /> : null}
            </ScrollView>
          </View>
        ) : null}
        {sheet && sheet !== "listen" ? (
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: H * 0.78, backgroundColor: pal.bar, borderTopWidth: 1, borderColor: pal.line, paddingBottom: insets.bottom + 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 8, paddingTop: 4 }}>
              <Pressable accessibilityRole="button" onPress={() => setSheet(null)} style={btn}><Text style={[btnText, { color: pal.accent }]}>{t.reader.done}</Text></Pressable>
            </View>
            <ScrollView ref={sheetScroll} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" }}>
              {sheet === "aa" ? <TextSettings s={settings} pal={pal} hour={hour} onChange={change} /> : null}
              {sheet === "toc" && index ? (index.books ? <Books index={index} at={ch} pal={pal} onPick={goChapter} />
                : <Contents index={index} at={ch} pal={pal} onPick={goChapter} onHere={(y) => sheetScroll.current?.scrollTo({ y: Math.max(0, y - 140), animated: false })} />) : null}
              {sheet === "end" ? (
                <View style={{ gap: 12 }}>
                  <Text style={{ fontFamily: SERIF.b, fontSize: 20, color: pal.text }}>{fill(t.reader.endTitle, { title: book?.title ?? "" })}</Text>
                  <Text style={{ fontFamily: SERIF.r, fontSize: 15, lineHeight: 23, color: pal.text }}>{t.reader.endLine}</Text>
                  <Pressable accessibilityRole="button" onPress={() => { doneFeel(); finish(true); }} style={[btn, { borderWidth: 1, borderColor: pal.accent }]}><Text style={[btnText, { color: pal.accent }]}>{t.reader.markDone}</Text></Pressable>
                  <Pressable accessibilityRole="button" onPress={() => setSheet(null)} style={btn}><Text style={[btnText, { color: pal.muted }]}>{t.reader.stay}</Text></Pressable>
                </View>
              ) : null}
              {sheet?.quote ? (
                <View style={{ gap: 12 }}>
                  <Text style={{ fontFamily: SERIF.i, fontSize: 16, lineHeight: 25, color: pal.text }} numberOfLines={12}>{sheet.quote}</Text>
                  <Text style={small}>{sheet.from ? `${sheet.from} (${textOf(base)?.by})` : `${book?.author ?? ""}, ${book?.title ?? ""}`}</Text>
                  <Pressable accessibilityRole="button" disabled={!user} onPress={() => { addMyQuote(user.uid, sheet.quote.slice(0, 400), sheet.from ?? `${book?.author ?? ""}, ${book?.title ?? ""}`).then(() => { doneFeel(); setSheet(null); }).catch(() => setSheet(null)); }}
                    style={[btn, { borderWidth: 1, borderColor: pal.accent }]}>
                    <Text style={[btnText, { color: pal.accent }]}>{t.reader.saveQuote}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => { Share.share({ message: `“${sheet.quote}”\n— ${sheet.from ? `${sheet.from} (${textOf(base)?.by})` : `${book?.author ?? ""}, ${book?.title ?? ""}`}` }).catch(() => {}); setSheet(null); }} style={btn}>
                    <Text style={[btnText, { color: pal.muted }]}>{t.reader.share}</Text>
                  </Pressable>
                </View>
              ) : null}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

// Aa: size, spacing, page colour, typeface, pages or scrolling.
function TextSettings({ s, pal, hour, onChange }) {
  const chip = (on) => ({ minHeight: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? pal.accent : pal.line, backgroundColor: on ? pal.bg : "transparent" });
  const chipText = (on) => ({ fontFamily: SANS.b, fontSize: 13, color: on ? pal.accent : pal.text });
  const label = { fontFamily: SANS.b, fontSize: 11, letterSpacing: 1.5, color: pal.muted, textTransform: "uppercase" };
  const i = SIZES.indexOf(s.size);
  return (
    <View style={{ gap: 14 }}>
      <Text style={label}>{t.reader.size}</Text>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.reader.smaller} disabled={i <= 0} onPress={() => onChange({ size: SIZES[i - 1] })} style={[chip(false), { flex: 1, opacity: i <= 0 ? 0.4 : 1 }]}><Text style={{ fontFamily: SERIF.r, fontSize: 15, color: pal.text }}>A−</Text></Pressable>
        <Text style={{ fontFamily: SANS.b, fontSize: 13, color: pal.muted, minWidth: 40, textAlign: "center" }}>{s.size}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.reader.bigger} disabled={i >= SIZES.length - 1} onPress={() => onChange({ size: SIZES[i + 1] })} style={[chip(false), { flex: 1, opacity: i >= SIZES.length - 1 ? 0.4 : 1 }]}><Text style={{ fontFamily: SERIF.r, fontSize: 21, color: pal.text }}>A+</Text></Pressable>
      </View>
      <Text style={label}>{t.reader.spacing}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {SPACINGS.map((v, k) => (
          <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: s.lh === v }} onPress={() => onChange({ lh: v })} style={[chip(s.lh === v), { flex: 1 }]}><Text style={chipText(s.lh === v)}>{t.reader.spacings[k]}</Text></Pressable>
        ))}
      </View>
      <Text style={label}>{t.reader.colours}</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {["auto", "night", "sepia", "paper"].map((k) => {
          const p = paletteFor(k, hour);
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: s.theme === k }} onPress={() => onChange({ theme: k })} style={[chip(s.theme === k), { flexGrow: 1, flexDirection: "row", gap: 8 }]}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: p.bg, borderWidth: 1, borderColor: p.text }} />
              <Text style={chipText(s.theme === k)}>{t.reader.themes[k]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ fontFamily: SANS.r, fontSize: 12, lineHeight: 17, color: pal.muted }}>{t.reader.themeWhy}</Text>
      <Text style={label}>{t.reader.typeface}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {["serif", "sans"].map((k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: s.font === k }} onPress={() => onChange({ font: k })} style={[chip(s.font === k), { flex: 1 }]}>
            <Text style={[chipText(s.font === k), { fontFamily: k === "serif" ? SERIF.r : SANS.r, fontSize: 15 }]}>{t.reader.fonts[k]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={label}>{t.reader.turning}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {["page", "scroll"].map((k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: s.mode === k }} onPress={() => onChange({ mode: k })} style={[chip(s.mode === k), { flex: 1 }]}><Text style={chipText(s.mode === k)}>{t.reader.modes[k]}</Text></Pressable>
        ))}
      </View>
      <Text style={{ fontFamily: SANS.r, fontSize: 12, lineHeight: 17, color: pal.muted }}>{t.reader.modeWhy}</Text>
    </View>
  );
}

// A book of the Bible's chapters, as numbers.
function ChapterNumbers({ index, b, at, pal, onPick }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", paddingBottom: 10 }}>
      {Array.from({ length: b.n }, (_, k) => {
        const on = b.at + k === at;
        return (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={index.ch[b.at + k].t} accessibilityState={{ selected: on }} onPress={() => onPick(b.at + k)}
            style={{ width: "14.28%", height: 44, alignItems: "center", justifyContent: "center", backgroundColor: on ? pal.bg : "transparent" }}>
            <Text style={{ fontFamily: on ? SERIF.b : SERIF.r, fontSize: 16, color: on ? pal.accent : pal.text }}>{k + 1}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
// Contents of the Bible: its 66 books, and a tapped one shows its chapters as numbers. The book you're in is on top.
function Books({ index, at, pal, onPick }) {
  const here = bookAt(index, at);
  const [open, setOpen] = useState(null);
  const label = { fontFamily: SANS.b, fontSize: 11, letterSpacing: 1.5, color: pal.muted, textTransform: "uppercase", marginTop: 18, marginBottom: 6 };
  return (
    <View>
      <Text style={[label, { marginTop: 0 }]}>{fill(t.reader.youAreIn, { name: index.books[here]?.t ?? "" })}</Text>
      {index.books[here] ? <ChapterNumbers index={index} b={index.books[here]} at={at} pal={pal} onPick={onPick} /> : null}
      {[1, 2].map((o) => (
        <View key={o}>
          <Text style={label}>{t.reader.testaments[o]}</Text>
          {index.books.map((b, i) => (b.o !== o ? null : (
            <View key={b.t} style={{ borderTopWidth: 1, borderColor: pal.line }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => (b.n === 1 ? onPick(b.at) : setOpen(open === i ? null : i))}
                style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: i === here ? SERIF.b : SERIF.r, fontSize: 16, color: i === here ? pal.accent : pal.text }}>{b.t}</Text>
                <Text style={{ fontFamily: SANS.r, fontSize: 12, color: pal.muted }}>{b.n > 1 ? b.n : ""}</Text>
              </Pressable>
              {open === i ? <ChapterNumbers index={index} b={b} at={at} pal={pal} onPick={onPick} /> : null}
            </View>
          )))}
        </View>
      ))}
    </View>
  );
}

// Contents: the chapters under their parts, the one you're in marked (onHere: how far down it is).
function Contents({ index, at, pal, onPick, onHere }) {
  let lastGroup = null;
  // The chapter a part belongs to (Economy 3/6 → Economy 1/6).
  const startOf = (i) => {
    let k = i;
    while (k > 0 && index.ch[k]?.n && !String(index.ch[k].n).startsWith("1/")) k--;
    return k;
  };
  return (
    <View>
      {index.ch.map((c, i) => {
        if (c.n && !String(c.n).startsWith("1/")) return null; // parts of one chapter: listed once
        const g = c.c?.length ? c.c.join(" › ") : null;
        const showG = g && g !== lastGroup;
        lastGroup = g;
        const on = i === startOf(at);
        return (
          <View key={i} onLayout={on ? (e) => onHere?.(e.nativeEvent.layout.y) : undefined}>
            {showG ? <Text style={{ fontFamily: SANS.b, fontSize: 11, letterSpacing: 1.5, color: pal.muted, textTransform: "uppercase", marginTop: 14, marginBottom: 4 }}>{g}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onPick(i)} style={{ minHeight: 44, paddingVertical: 8, justifyContent: "center", borderTopWidth: 1, borderColor: pal.line }}>
              <Text style={{ fontFamily: on ? SERIF.b : SERIF.r, fontSize: 15, lineHeight: 21, color: on ? pal.accent : pal.text }}>{c.s ? `${c.t ? `${c.t}. ` : ""}${c.s}` : c.t || t.reader.untitled}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
