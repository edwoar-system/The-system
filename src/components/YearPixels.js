// Your year in squares (game/pixels.js), drawn as light (Lights.js): a card on Status (the last months as weeks) and a
// full page like a bullet journal "year in pixels" (months across, days down). Brighter = more done that day. Days
// before your first entry and days to come are faint, so they never read as missed.
// One sentence above the squares tells something good about the year and lights only the squares it's about
// (game/yearStory.js); in January it's the empty squares that talk. Skills shows where the hours went (YearSkills.js).
// A dot = you wrote something that day: tap a square and the whole day opens (components/DaySheet.js), with the
// evening journal, the morning note and your answers. The same page also reads as a diary, newest day first.
// It opens from Status, from the evening journal and from Wind down.
import { memo, useCallback, useEffect, useId, useMemo, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { activeEver, addDays, daysInMonth, firstDay, keyOf, levelAt, levelOf, yearsOf } from "../game/pixels";
import { storyOf } from "../game/skillYear";
import { isFresh, squaresLeft, yearStories } from "../game/yearStory";
import { LOOK_QS, answeredQs, lookYear } from "../game/lookBack";
import { JOURNAL_FROM_HOUR, morningOf, wrote, writtenDays } from "../game/journal";
import { useYearPixels } from "../lib/pixels";
import { useYearNotes } from "../lib/journal";
import { useLook } from "../lib/lookBack";
import { dayNum } from "../game/skills";
import { todayKey } from "../game/quests";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, alpha, nativeDriver, useStill } from "./sys";
import { LightStrip, LitArt, Sweep, mondayOf, useRunUp } from "./Lights";
import LookBack from "./LookBack";
import YearSkills from "./YearSkills";
import DaySheet from "./DaySheet";
import SwipeBack from "./SwipeBack";
import { mix, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const shortDate = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const countDays = (n) => fill(n === 1 ? t.pixels.day : t.pixels.days, { n });

// What a square stands for: 0–3 = done that day, "out" = before your first entry or still to come.
const kindOf = (days, key, today, start) => (key > today || !start || key < start ? "out" : levelAt(days, key));

const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const cutBox = (x, y, w, h, c) => `M${x} ${y}h${w - c}l${c} ${c}v${h - c}h${-w}z`;
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;

// Squares as a few paths: what's dark, what's faint, what's lit (per shade), and the dots of the days you wrote.
function pathsOf(cells, cut, marks = null) {
  const out = { faint: "", dark: "", lit: { 1: "", 2: "", 3: "" }, dots: "", x0: null };
  for (const c of cells) {
    if (c.kind === "out") out.faint += box(c.x, c.y, c.w, c.h);
    else if (!c.kind) out.dark += box(c.x, c.y, c.w, c.h);
    else { out.lit[c.kind] += cutBox(c.x, c.y, c.w, c.h, cut); out.x0 = out.x0 == null ? c.x : Math.min(out.x0, c.x); }
    if (marks?.has(c.key)) out.dots += dot(c.x + c.w / 2, c.y + c.h / 2, 2);
  }
  return out;
}
const Ground = memo(function Ground({ faint, dark, width, height }) {
  const { color } = useTheme();
  return (
    <Svg width={width} height={height} style={{ position: "absolute" }}>
      {faint ? <Path d={faint} fill={alpha(color.accent, 0.05)} /> : null}
      {dark ? <Path d={dark} fill={alpha(color.accent, 0.13)} /> : null}
    </Svg>
  );
});

// This month in one row, for the evening journal once it's written: today lit with what you did.
export function MonthStrip({ pixels, today, doneToday }) {
  const { color } = useTheme();
  const [width, setWidth] = useState(0);
  const [y, m] = today.split("-").map(Number);
  const n = daysInMonth(y, m);
  const pitch = width / 31;
  const start = firstDay(pixels?.days) ?? today;
  const h = Math.min(14, pitch * 1.2);
  const cells = Array.from({ length: n }, (_, i) => {
    const key = keyOf(y, m, i + 1);
    return { key, kind: key === today ? levelOf(doneToday) : kindOf(pixels?.days, key, today, start), x: i * pitch + 1, y: 0, w: pitch - 2, h };
  });
  const p = pathsOf(cells, 2.6);
  const now = cells[Number(today.slice(8)) - 1];
  return (
    <View accessible={false} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ height: 18, justifyContent: "center" }}>
      {width ? (
        <View style={{ width, height: h }}>
          <Ground faint={p.faint} dark={p.dark} width={width} height={h} />
          <Sweep w={width} h={h} ms={900}><LitArt parts={p.lit} w={width} h={h} x0={p.x0 ?? 0} /></Sweep>
          <View pointerEvents="none" style={{ position: "absolute", left: now.x - 1, top: -1, width: now.w + 2, height: h + 2, borderWidth: 1, borderColor: color.hi }} />
        </View>
      ) : null}
    </View>
  );
}

// The card: your days as light, the last half year to year of them, so it never starts empty on 1 January.
export function YearCard({ user, player }) {
  const { color, font } = useTheme();
  const today = todayKey();
  const days = useYearPixels(user.uid, player.pixels, today);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(false);
  const k = useRunUp();
  const start = firstDay(days);
  const weeks = Math.max(26, Math.min(53, start ? Math.ceil((dayNum(today) - dayNum(start)) / 7) + 3 : 26));
  const from = addDays(mondayOf(today), -7 * (weeks - 1));
  const light = useMemo(() => (key) => levelAt(days, key), [days]);
  const story = useMemo(() => {
    const lit = [];
    for (let key = from; key <= today; key = addDays(key, 1)) if (levelAt(days, key)) lit.push(key);
    return storyOf(lit);
  }, [days, from, today]);
  // Nothing to show in the first days: the card comes once there are three.
  if (!days || activeEver(days) < 3 || !story) return null;
  const year = Number(today.slice(0, 4));
  const evening = new Date().getHours() >= JOURNAL_FROM_HOUR;
  const written = player.journalLast?.date === today;
  const w = t.pixels;
  const foot = written ? w.cardWritten : evening ? w.cardTonight : isFresh(days, year, today) ? fill(w.cardFresh, { year }) : w.cardSub;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={fill(w.cardLabel, { days: countDays(story.n) })} onPress={() => { tapFeel(); setOpen(true); }}
        style={({ pressed }) => ({ marginTop: 18, marginHorizontal: 14, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
        <Frame contentStyle={{ padding: 14, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
            <Label tone={color.hi} style={{ letterSpacing: 2 }}>{w.cardTitle}</Label>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{w.open}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: font.num, fontSize: 34, lineHeight: 37, color: "#FFFFFF" }}>{Math.round(story.n * k)}<Text style={{ fontFamily: font.bodyBold, fontSize: 16, color: color.accent }}>{` ${story.n === 1 ? t.lights.dayUnit : t.lights.daysUnit}`}</Text></Text>
            <View style={{ alignItems: "flex-end", paddingBottom: 2 }}>
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.lights.sinceShort, { date: shortDate(story.first) })}</Text>
              {story.run.n > 2 ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.lights.run, { n: story.run.n })}</Text> : null}
            </View>
          </View>
          <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ minHeight: Math.round((width / weeks) * 7) + 20 }}>
            {width ? <LightStrip from={from} to={today} today={today} start={start} light={light} width={width} /> : null}
          </View>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: evening && !written ? color.text : color.muted }}>{foot}</Text>
        </Frame>
      </Pressable>
      {open ? <YearPage user={user} player={player} days={days} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// ---- The page ----

const NONE = {};
const ROW = 16; // one day
const GUTTER = 20; // the day numbers

// Something that fades in when it comes up (a story's squares).
function FadeIn({ children, ms = 380, style }) {
  const [o] = useState(() => new Animated.Value(0));
  useEffect(() => { Animated.timing(o, { toValue: 1, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }).start(); }, [o, ms]);
  return <Animated.View pointerEvents="none" style={[style, { opacity: o }]}>{children}</Animated.View>;
}

// January: a warm light wandering over the empty squares. One of them will be the best day.
const WANDER = [[0.56, 0.5], [0.8, 0.27], [0.34, 0.66], [0.62, 0.82], [0.24, 0.3], [0.56, 0.5]];
function Wander({ w, h }) {
  const { color } = useTheme();
  const still = useStill();
  const id = `wa${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.timing(p, { toValue: WANDER.length - 1, duration: 34000, easing: Easing.linear, useNativeDriver: nativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [p, still]);
  const R = 78;
  const at = WANDER.map((_, i) => i);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden" }}>
      <Animated.View style={{ position: "absolute", left: -R, top: -R, transform: [{ translateX: p.interpolate({ inputRange: at, outputRange: WANDER.map(([x]) => x * w) }) }, { translateY: p.interpolate({ inputRange: at, outputRange: WANDER.map(([, y]) => y * h) }) }] }}>
        <Svg width={R * 2} height={R * 2}>
          <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={color.gold} stopOpacity={0.5} /><Stop offset="0.35" stopColor={color.gold} stopOpacity={0.2} /><Stop offset="1" stopColor={color.gold} stopOpacity={0} /></RadialGradient></Defs>
          <Circle cx={R} cy={R} r={R} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

// spot: the squares of the story on top; the others step back while it's up.
const Grid = memo(function Grid({ days, year, today, start, width, picked, marks, spot, spotId, fresh, onPick }) {
  const { color, font } = useTheme();
  const col = (width - GUTTER) / 12;
  const w = width - GUTTER;
  const h = 31 * ROW;
  const cells = useMemo(() => {
    const out = [];
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= daysInMonth(year, m); d++) {
        const key = keyOf(year, m, d);
        out.push({ key, kind: kindOf(days, key, today, start), x: (m - 1) * col + 2, y: (d - 1) * ROW + 2, w: col - 4, h: ROW - 4 });
      }
    }
    return out;
  }, [days, year, today, start, col]);
  const all = useMemo(() => pathsOf(cells, 4, marks), [cells, marks]);
  const some = useMemo(() => (spot ? pathsOf(cells.filter((c) => spot.has(c.key)), 4).lit : null), [cells, spot]);
  const [back] = useState(() => new Animated.Value(1));
  const away = !!spot;
  useEffect(() => { Animated.timing(back, { toValue: away ? 0.2 : 1, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }).start(); }, [away, back]);
  const now = cells.find((c) => c.key === today);
  const chosen = picked ? cells.find((c) => c.key === picked) : null;
  const layer = { position: "absolute", left: -12, top: -12 };
  return (
    <View>
      <View style={{ flexDirection: "row", paddingLeft: GUTTER, marginBottom: 4 }}>
        {t.pixels.months.map((letter, i) => (
          <Text key={i} style={{ width: col, textAlign: "center", fontFamily: font.bold, fontSize: 11, color: today.startsWith(keyOf(year, i + 1, 1).slice(0, 7)) ? color.hi : color.muted }}>{letter}</Text>
        ))}
      </View>
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: GUTTER }}>
          {Array.from({ length: 31 }, (_, i) => (
            <Text key={i} style={{ height: ROW, lineHeight: ROW, fontFamily: font.num, fontSize: 11, color: color.muted }}>{i + 1}</Text>
          ))}
        </View>
        <View style={{ width: w, height: h }}>
          <Ground faint={all.faint} dark={all.dark} width={w} height={h} />
          {fresh ? <Wander w={w} h={h} /> : null}
          <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, opacity: back }}>
            <Sweep w={w} h={h} ms={1300}><LitArt parts={all.lit} w={w} h={h} x0={all.x0 ?? 0} bloom={1.1} /></Sweep>
          </Animated.View>
          {some ? <FadeIn key={spotId} style={layer}><LitArt parts={some} w={w} h={h} x0={all.x0 ?? 0} bloom={1.35} /></FadeIn> : null}
          <Svg pointerEvents="none" width={w} height={h} style={{ position: "absolute" }}>
            {all.dots ? <Path d={all.dots} fill="#FFFFFF" opacity={away ? 0.45 : 1} /> : null}
            {now ? <Path d={box(now.x - 0.5, now.y - 0.5, now.w + 1, now.h + 1)} fill="none" stroke={color.hi} strokeWidth={1} /> : null}
            {chosen ? <Path d={box(chosen.x - 1.5, chosen.y - 1.5, chosen.w + 3, chosen.h + 3)} fill="none" stroke="#FFFFFF" strokeWidth={1.8} /> : null}
          </Svg>
          {/* The tap targets fill the whole grid, so a near miss still lands on a day. */}
          {cells.map((c) => (
            <Pressable key={c.key} accessibilityRole="button" accessibilityLabel={fill(t.pixels.cellLabel, { date: dateText(c.key), n: levelAt(days, c.key) })}
              accessibilityState={{ selected: c.key === picked }} onPress={() => onPick(c.key)}
              style={{ position: "absolute", left: c.x - 2, top: c.y - 2, width: col, height: ROW }} />
          ))}
        </View>
      </View>
    </View>
  );
});

function Key() {
  const { color, font } = useTheme();
  const shade = [alpha(color.accent, 0.13), alpha(color.purple, 0.4), alpha(color.purple, 0.74), mix(color.purple, "#FFFFFF", 0.42)];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 14, rowGap: 6, paddingLeft: GUTTER }}>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{t.pixels.keyTitle}</Text>
      {t.pixels.key.map((label, kind) => (
        <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Svg width={14} height={12}><Path d={kind ? cutBox(0, 0, 14, 12, 4) : box(0, 0, 14, 12)} fill={shade[kind]} /></Svg>
          <Text style={{ fontFamily: font.num, fontSize: 13, color: color.text }}>{label}</Text>
        </View>
      ))}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Svg width={14} height={12}><Path d={cutBox(0, 0, 14, 12, 4)} fill={shade[1]} /><Path d={dot(7, 6, 2)} fill="#FFFFFF" /></Svg>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.text }}>{t.pixels.keyWrote}</Text>
      </View>
    </View>
  );
}

// The sentence above the squares: tap for the next thing your year has to say.
function storyText(s) {
  const w = t.pixels.story;
  const d = (key) => (key ? shortDate(key) : "");
  const text = s.id === "all" ? (s.whole || s.since.endsWith("-01-01") ? w.allYear : w.all) : s.id === "run" && s.now ? w.runNow : s.id === "month" && s.n === s.of ? w.monthAll : w[s.id];
  return fill(text, { n: s.n, of: s.of, off: s.off, since: d(s.since), from: d(s.from), to: d(s.to), month: s.month ? t.pixels.monthNames[s.month - 1] : "", day: s.day != null ? t.pixels.dayNames[s.day] : "" });
}
function StoryBar({ stories, at, onNext }) {
  const { color, font } = useTheme();
  const s = stories[at];
  return (
    <Pressable accessibilityRole="button" accessibilityHint={stories.length > 1 ? t.pixels.nextStory : undefined} disabled={stories.length < 2} onPress={onNext}
      style={({ pressed }) => ({ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.7 : 1 })}>
      <FadeIn key={s.id} style={{ flex: 1 }}><Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, color: "#FFFFFF" }}>{storyText(s)}</Text></FadeIn>
      {stories.length > 1 ? (
        <View style={{ alignItems: "flex-end", gap: 7 }}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {stories.map((x, i) => <View key={x.id} style={{ width: i === at ? 12 : 5, height: 5, backgroundColor: i === at ? color.purple : alpha(color.accent, 0.28) }} />)}
          </View>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.pixels.nextStory}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function Arrow({ off, label, sign, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: off ? 0.3 : 1 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 24, color: color.accent }}>{sign}</Text>
    </Pressable>
  );
}

// The year read as a diary: every day with something written, newest first.
function Diary({ notes, marks, onPick }) {
  const { color, font } = useTheme();
  const [all, setAll] = useState(false);
  if (!notes) return <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.pixels.loading}</Text>;
  const list = [...marks].filter((d) => d.startsWith(String(notes.year))).sort().reverse();
  if (!list.length) return <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{t.pixels.diaryEmpty}</Text>;
  return (
    <View>
      {(all ? list : list.slice(0, 40)).map((date, i) => {
        const e = notes.entries[date];
        const d = new Date(`${date}T12:00:00`);
        const lines = [e && wrote(e) ? e.well || e.better || e.tomorrow : null, e && wrote(e) && e.well ? e.better : null, morningOf(e)?.note, ...(notes.thoughts[date] ?? []).map((x) => x.name ?? x.q)].filter(Boolean);
        const newMonth = !i || list[i - 1].slice(0, 7) !== date.slice(0, 7);
        return (
          <View key={date}>
            {newMonth ? <Label tone={color.muted} style={{ marginTop: i ? 18 : 4, marginBottom: 4 }}>{d.toLocaleDateString("en-GB", { month: "long" }).toUpperCase()}</Label> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={dateText(date)} onPress={() => onPick(date)}
              style={({ pressed }) => ({ flexDirection: "row", gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 34, alignItems: "center" }}>
                <Text style={{ fontFamily: font.num, fontSize: 22, lineHeight: 24, color: "#FFFFFF" }}>{d.getDate()}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{d.toLocaleDateString("en-GB", { weekday: "short" })}</Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                {(lines.length ? lines : [t.pixels.diaryPoem]).slice(0, 2).map((x, k) => <Text key={k} numberOfLines={k ? 1 : 2} style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: k ? color.muted : color.text }}>{x}</Text>)}
              </View>
            </Pressable>
          </View>
        );
      })}
      {!all && list.length > 40 ? (
        <Pressable accessibilityRole="button" onPress={() => setAll(true)} style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderTopColor: color.line }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(t.pixels.diaryAll, { n: list.length })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// days: passed by the card (it already follows them); opened from somewhere else, the page reads them itself.
// at: a day to open straight away.
export function YearPage({ user, player, days: given = null, at: openAt = null, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const today = todayKey();
  const own = useYearPixels(given ? null : user.uid, player.pixels, today);
  const days = given ?? own ?? NONE;
  const years = yearsOf(days, today);
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(openAt ? Number(openAt.slice(0, 4)) : thisYear);
  const [picked, setPicked] = useState(openAt);
  const [view, setView] = useState("squares"); // squares | skills | diary
  const [width, setWidth] = useState(0);
  const { notes, patch } = useYearNotes(user.uid, year);
  const marks = useMemo(() => writtenDays(notes?.entries, notes?.thoughts, player.myPoems), [notes, player.myPoems]);
  const at = years.indexOf(year);
  const start = firstDay(days);
  const evenings = Object.values(notes?.entries ?? {}).filter(wrote).length;
  const [told, setTold] = useState(0); // which story is up
  const stories = useMemo(() => yearStories(days, year, today), [days, year, today]);
  const fresh = isFresh(days, year, today);
  const story = stories[told] ?? stories[0] ?? null;
  const spot = useMemo(() => (story && story.id !== "all" && !fresh ? new Set(story.keys) : null), [story, fresh]);
  const asks = lookYear(today, start);
  const { look, put } = useLook(user.uid, year < thisYear || year === asks ? year : null);
  const [looking, setLooking] = useState(false);
  const turn = (next) => { tapFeel(); setYear(next); setPicked(null); setTold(0); };
  const go = (step) => { if (years[at + step]) turn(years[at + step]); };
  // Going past New Year with ‹ › in the day's page takes the grid along.
  const pick = (key) => { setPicked(key); const y = Number(key.slice(0, 4)); if (y !== year) { setYear(y); setTold(0); } };
  const onPick = useCallback((key) => { tapFeel(); setPicked(key); }, [setPicked]);
  return (
    <Modal animationType="slide" visible onRequestClose={() => (picked ? setPicked(null) : onClose())}>
      <SwipeBack home onBack={() => (picked ? setPicked(null) : onClose())}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center", gap: 10 }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.pixels.back}</Text>
            </Pressable>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text accessibilityRole="header" style={{ fontFamily: font.displayHeavy, fontSize: 26, letterSpacing: 3, color: "#FFFFFF" }}>{fill(t.pixels.title, { year })}</Text>
                {evenings ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(evenings === 1 ? t.pixels.eveningOne : t.pixels.evenings, { n: evenings })}</Text> : null}
              </View>
              {years.length > 1 ? (
                <View style={{ flexDirection: "row" }}>
                  <Arrow off={!years[at - 1]} label={t.pixels.prev} sign="‹" onPress={() => go(-1)} />
                  <Arrow off={!years[at + 1]} label={t.pixels.next} sign="›" onPress={() => go(1)} />
                </View>
              ) : null}
            </View>
            <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 8, marginBottom: 2 }}>
              {["squares", "skills", "diary"].map((v) => (
                <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: view === v }} onPress={() => { tapFeel(); setView(v); }}
                  style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: view === v ? color.purple : color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: view === v ? "#FFFFFF" : color.muted }}>{t.pixels.views[v]}</Text>
                </Pressable>
              ))}
            </View>
            {/* Around New Year: eight quiet questions about the year, or what you wrote then (LookBack.js). */}
            {look && view === "squares" && (year === asks || answeredQs(look.answers).length) ? (
              <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setLooking(true); }} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52, paddingHorizontal: 14, borderLeftWidth: 2, borderLeftColor: color.gold, backgroundColor: alpha(color.gold, pressed ? 0.16 : 0.07) })}>
                <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 15, lineHeight: 20, color: "#FFFFFF" }}>{fill(answeredQs(look.answers).length ? t.look.read : t.look.open, { year, n: LOOK_QS.length })}</Text>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 18, color: color.gold }}>›</Text>
              </Pressable>
            ) : null}
            {view === "squares" ? (
              <>
                {fresh ? (
                  <View style={{ minHeight: 52, justifyContent: "center", gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, color: "#FFFFFF" }}>{fill(t.pixels.fresh, { n: squaresLeft(year, today) - (levelAt(days, today) ? 1 : 0), year })}</Text>
                    {years[at - 1] ? (
                      <Pressable accessibilityRole="button" onPress={() => go(-1)} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{fill(t.pixels.lookBack, { year: years[at - 1] })}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : story ? <StoryBar stories={stories} at={Math.max(0, stories.indexOf(story))} onNext={() => { tapFeel(); setTold((x) => (x + 1) % stories.length); }} /> : null}
                <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
                  {width ? <Grid key={year} days={days} year={year} today={today} start={start} width={width} picked={picked} marks={marks} spot={spot} spotId={story?.id} fresh={fresh} onPick={onPick} /> : null}
                </View>
                <Key />
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted, paddingLeft: GUTTER }}>{t.pixels.pick}</Text>
              </>
            ) : view === "skills" ? <YearSkills key={year} user={user} player={player} year={year} onClose={onClose} /> : <Diary notes={notes} marks={marks} onPick={onPick} />}
          </ScrollView>
          {looking && look ? <LookBack user={user} player={player} days={days} year={year} today={today} look={look} onPut={put} onClose={() => setLooking(false)} /> : null}
          {picked ? (
            <DaySheet key={picked} user={user} player={player} date={picked} today={today} first={start && start < picked ? start : null} entry={notes?.entries?.[picked] ?? null} answers={notes?.thoughts?.[picked]} loading={!notes}
              version={days} onDate={pick} onSaved={(date, lines) => patch(date, lines)} onClose={() => setPicked(null)} />
          ) : null}
        </View>
      </SwipeBack>
    </Modal>
  );
}
