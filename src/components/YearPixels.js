// Your year in squares (game/pixels.js): a card on Status (months down, days across) and a full page drawn like a
// bullet journal "year in pixels" (months across, days down). Brighter = more done that day. A done square gets
// the System's cut corner. Days before your first entry and days to come are outlines, so they never read as missed.
// A dot = you wrote something that day: tap a square and the whole day opens (components/DaySheet.js), with the
// evening journal, the morning note and your answers. The same page also reads as a diary, newest day first.
// It opens from Status, from the evening journal and from Wind down.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { activeEver, activeIn, daysInMonth, firstDay, keyOf, levelAt, levelOf, yearsOf } from "../game/pixels";
import { JOURNAL_FROM_HOUR, morningOf, wrote, writtenDays } from "../game/journal";
import { useYearPixels } from "../lib/pixels";
import { useYearNotes } from "../lib/journal";
import { todayKey } from "../game/quests";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, alpha } from "./sys";
import DaySheet from "./DaySheet";
import SwipeBack from "./SwipeBack";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const countDays = (n) => fill(n === 1 ? t.pixels.day : t.pixels.days, { n });

// What a square stands for: 0–3 = done that day, "out" = before your first entry or still to come.
const kindOf = (days, key, today, start) => (key > today || !start || key < start ? "out" : levelAt(days, key));
const fillOf = (color, kind) => (kind === 0 ? alpha(color.accent, 0.09) : alpha(color.purple, kind === 1 ? 0.34 : kind === 2 ? 0.64 : 1));

const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const cutBox = (x, y, w, h, c) => `M${x} ${y}h${w - c}l${c} ${c}v${h - c}h${-w}z`;
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;

// All the squares as a few paths (one per shade): quick to draw, even a whole year.
// marks: the days you wrote something (a dot).
function Squares({ cells, width, height, cut, color, today, picked, marks = null }) {
  const paths = { out: "", 0: "", 1: "", 2: "", 3: "" };
  let dots = "";
  let now = null;
  let chosen = null;
  for (const c of cells) {
    if (marks?.has(c.key)) dots += dot(c.x + c.w / 2, c.y + c.h / 2, 2);
    paths[c.kind] += c.kind === "out" || c.kind === 0 ? box(c.x, c.y, c.w, c.h) : cutBox(c.x, c.y, c.w, c.h, cut);
    if (c.key === today) now = c;
    if (c.key === picked) chosen = c;
  }
  return (
    <Svg width={width} height={height}>
      {paths.out ? <Path d={paths.out} fill="none" stroke={alpha(color.accent, 0.13)} strokeWidth={0.8} /> : null}
      {paths[0] ? <Path d={paths[0]} fill={fillOf(color, 0)} /> : null}
      {paths[1] ? <Path d={paths[1]} fill={fillOf(color, 1)} /> : null}
      {paths[2] ? <Path d={paths[2]} fill={fillOf(color, 2)} /> : null}
      {/* The fullest days glow a little. */}
      {paths[3] ? <Path d={paths[3]} fill="none" stroke={alpha(color.purple, 0.28)} strokeWidth={3} /> : null}
      {paths[3] ? <Path d={paths[3]} fill={fillOf(color, 3)} /> : null}
      {dots ? <Path d={dots} fill="#FFFFFF" /> : null}
      {now ? <Path d={box(now.x - 0.5, now.y - 0.5, now.w + 1, now.h + 1)} fill="none" stroke={color.hi} strokeWidth={1} /> : null}
      {chosen ? <Path d={box(chosen.x - 1.5, chosen.y - 1.5, chosen.w + 3, chosen.h + 3)} fill="none" stroke="#FFFFFF" strokeWidth={1.8} /> : null}
    </Svg>
  );
}

// The card: one row per month.
function MiniYear({ days, year, today, start, width }) {
  const { color, font } = useTheme();
  const gutter = 14;
  const pitch = (width - gutter) / 31;
  const size = pitch - 1.6;
  const cells = [];
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= daysInMonth(year, m); d++) {
      const key = keyOf(year, m, d);
      cells.push({ key, kind: kindOf(days, key, today, start), x: (d - 1) * pitch + 0.5, y: (m - 1) * pitch + 0.5, w: size, h: size });
    }
  }
  return (
    <View style={{ flexDirection: "row" }}>
      <View style={{ width: gutter }}>
        {t.pixels.months.map((letter, i) => (
          <Text key={i} style={{ height: pitch, lineHeight: pitch, fontFamily: font.bodyMedium, fontSize: 8.5, color: color.muted }}>{letter}</Text>
        ))}
      </View>
      <Squares cells={cells} width={width - gutter} height={12 * pitch} cut={2.2} color={color} today={today} />
    </View>
  );
}

// This month in one row, for the evening journal once it's written: today lit with what you did.
export function MonthStrip({ pixels, today, doneToday }) {
  const { color } = useTheme();
  const [width, setWidth] = useState(0);
  const [y, m] = today.split("-").map(Number);
  const n = daysInMonth(y, m);
  const pitch = width / 31;
  const start = firstDay(pixels?.days);
  const h = Math.min(18, pitch * 1.5);
  const cells = Array.from({ length: n }, (_, i) => {
    const key = keyOf(y, m, i + 1);
    return { key, kind: key === today ? levelOf(doneToday) : kindOf(pixels?.days, key, today, start), x: i * pitch + 1, y: 2, w: pitch - 2, h: h - 4 };
  });
  return <View accessible={false} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ height: 18 }}>{width ? <Squares cells={cells} width={width} height={h} cut={2.6} color={color} today={today} /> : null}</View>;
}

export function YearCard({ user, player }) {
  const { color, font } = useTheme();
  const today = todayKey();
  const days = useYearPixels(user.uid, player.pixels, today);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(false);
  // Nothing to show in the first days: the card comes once there are three.
  if (!days || activeEver(days) < 3) return null;
  const year = Number(today.slice(0, 4));
  const n = activeIn(days, String(year));
  const evening = new Date().getHours() >= JOURNAL_FROM_HOUR;
  const written = player.journalLast?.date === today;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={fill(t.pixels.cardLabel, { days: countDays(n) })} onPress={() => { tapFeel(); setOpen(true); }}
        style={({ pressed }) => ({ marginTop: 18, marginHorizontal: 14, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
        <Frame contentStyle={{ padding: 14, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
            <Label tone={color.hi} style={{ letterSpacing: 2 }}>{t.pixels.cardTitle}</Label>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{`${countDays(n)}  ${t.pixels.open}`}</Text>
          </View>
          <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
            {width ? <MiniYear days={days} year={year} today={today} start={firstDay(days)} width={width} /> : null}
          </View>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: evening && !written ? color.text : color.muted }}>{written ? t.pixels.cardWritten : evening ? t.pixels.cardTonight : t.pixels.cardSub}</Text>
        </Frame>
      </Pressable>
      {open ? <YearPage user={user} player={player} days={days} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// ---- The page ----

const ROW = 16; // one day
const GUTTER = 20; // the day numbers

function Grid({ days, year, today, start, width, picked, marks, onPick }) {
  const { color, font } = useTheme();
  const col = (width - GUTTER) / 12;
  const cells = [];
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= daysInMonth(year, m); d++) {
      const key = keyOf(year, m, d);
      cells.push({ key, kind: kindOf(days, key, today, start), x: (m - 1) * col + 2, y: (d - 1) * ROW + 2, w: col - 4, h: ROW - 4 });
    }
  }
  return (
    <View>
      <View style={{ flexDirection: "row", paddingLeft: GUTTER, marginBottom: 2 }}>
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
        <View style={{ width: width - GUTTER, height: 31 * ROW }}>
          <Squares cells={cells} width={width - GUTTER} height={31 * ROW} cut={4} color={color} today={today} picked={picked} marks={marks} />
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
}

function Key() {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 14, paddingLeft: GUTTER }}>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{t.pixels.keyTitle}</Text>
      {t.pixels.key.map((label, kind) => (
        <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Svg width={14} height={12}><Path d={kind ? cutBox(0, 0, 14, 12, 4) : box(0, 0, 14, 12)} fill={fillOf(color, kind)} /></Svg>
          <Text style={{ fontFamily: font.num, fontSize: 13, color: color.text }}>{label}</Text>
        </View>
      ))}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Svg width={14} height={12}><Path d={cutBox(0, 0, 14, 12, 4)} fill={fillOf(color, 1)} /><Path d={dot(7, 6, 2)} fill="#FFFFFF" /></Svg>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.text }}>{t.pixels.keyWrote}</Text>
      </View>
    </View>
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
  const days = given ?? own ?? {};
  const years = yearsOf(days, today);
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(openAt ? Number(openAt.slice(0, 4)) : thisYear);
  const [picked, setPicked] = useState(openAt);
  const [view, setView] = useState("squares"); // squares | diary
  const [width, setWidth] = useState(0);
  const { notes, patch } = useYearNotes(user.uid, year);
  const marks = writtenDays(notes?.entries, notes?.thoughts, player.myPoems);
  const at = years.indexOf(year);
  const start = firstDay(days);
  const n = activeIn(days, String(year));
  const evenings = Object.values(notes?.entries ?? {}).filter(wrote).length;
  const go = (step) => { const next = years[at + step]; if (next) { tapFeel(); setYear(next); setPicked(null); } };
  // Going past New Year with ‹ › in the day's page takes the grid along.
  const pick = (key) => { setPicked(key); const y = Number(key.slice(0, 4)); if (y !== year) setYear(y); };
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
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{[fill(n === 1 ? t.pixels.subOne : t.pixels.sub, { n }), evenings ? fill(evenings === 1 ? t.pixels.eveningOne : t.pixels.evenings, { n: evenings }) : null].filter(Boolean).join(", ")}</Text>
              </View>
              {years.length > 1 ? (
                <View style={{ flexDirection: "row" }}>
                  <Arrow off={!years[at - 1]} label={t.pixels.prev} sign="‹" onPress={() => go(-1)} />
                  <Arrow off={!years[at + 1]} label={t.pixels.next} sign="›" onPress={() => go(1)} />
                </View>
              ) : null}
            </View>
            <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 8, marginBottom: 2 }}>
              {["squares", "diary"].map((v) => (
                <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: view === v }} onPress={() => { tapFeel(); setView(v); }}
                  style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: view === v ? color.purple : color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: view === v ? "#FFFFFF" : color.muted }}>{t.pixels.views[v]}</Text>
                </Pressable>
              ))}
            </View>
            {view === "squares" ? (
              <>
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.pixels.pick}</Text>
                <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
                  {width ? <Grid days={days} year={year} today={today} start={start} width={width} picked={picked} marks={marks} onPick={(key) => { tapFeel(); setPicked(key); }} /> : null}
                </View>
                <Key />
              </>
            ) : <Diary notes={notes} marks={marks} onPick={(key) => { tapFeel(); setPicked(key); }} />}
          </ScrollView>
          {picked ? (
            <DaySheet key={picked} user={user} player={player} date={picked} today={today} first={start && start < picked ? start : null} entry={notes?.entries?.[picked] ?? null} answers={notes?.thoughts?.[picked]} loading={!notes}
              version={days} onDate={pick} onSaved={(date, lines) => patch(date, lines)} onClose={() => setPicked(null)} />
          ) : null}
        </View>
      </SwipeBack>
    </Modal>
  );
}
