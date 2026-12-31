// Your year in squares (game/pixels.js): a card on Status (months down, days across) and a full page drawn like a
// bullet journal "year in pixels" (months across, days down). Brighter = more done that day. A done square gets
// the System's cut corner. Days before your first entry and days to come are outlines, so they never read as missed.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { activeEver, activeIn, daysInMonth, firstDay, keyOf, levelAt, yearsOf } from "../game/pixels";
import { useDay, useYearPixels } from "../lib/pixels";
import { todayKey } from "../game/quests";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, alpha } from "./sys";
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

// All the squares as a few paths (one per shade): quick to draw, even a whole year.
function Squares({ cells, width, height, cut, color, today, picked }) {
  const paths = { out: "", 0: "", 1: "", 2: "", 3: "" };
  let now = null;
  let chosen = null;
  for (const c of cells) {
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
        </Frame>
      </Pressable>
      {open ? <YearPage uid={user.uid} days={days} today={today} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// ---- The page ----

const ROW = 16; // one day
const GUTTER = 20; // the day numbers

function Grid({ days, year, today, start, width, picked, onPick }) {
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
          <Squares cells={cells} width={width - GUTTER} height={31 * ROW} cut={4} color={color} today={today} picked={picked} />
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

// The tapped day: the date, how many, and what. A fixed height, so the grid never jumps.
function DayNote({ uid, days, today, start, picked }) {
  const { color, font } = useTheme();
  const known = picked && picked <= today && start && picked >= start;
  const titles = useDay(uid, known ? picked : null, days);
  let line = t.pixels.pick;
  if (picked && picked > today) line = t.pixels.notYet;
  else if (picked && (!start || picked < start)) line = t.pixels.before;
  else if (picked) line = !titles ? t.pixels.loading : titles.length ? shortList(titles) : t.pixels.nothing;
  return (
    <View style={{ minHeight: 62, borderLeftWidth: 2, borderLeftColor: color.purple, paddingLeft: 12, gap: 3, justifyContent: "center" }}>
      {picked ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF", flexShrink: 1 }}>{dateText(picked)}</Text>
          {known && titles?.length ? <Text style={{ fontFamily: font.num, fontSize: 15, color: color.hi }}>{fill(t.pixels.done, { n: titles.length })}</Text> : null}
        </View>
      ) : null}
      <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{line}</Text>
    </View>
  );
}

// "Walk: 30 min outside" → "Walk"; the same thing twice → "Walk ×2"; at most five names.
function shortList(titles) {
  const n = new Map();
  for (const title of titles) {
    const name = String(title).split(":")[0].trim();
    n.set(name, (n.get(name) ?? 0) + 1);
  }
  const names = [...n].map(([name, k]) => (k > 1 ? `${name} ×${k}` : name));
  return names.length > 5 ? fill(t.pixels.more, { list: names.slice(0, 4).join(", "), n: names.length - 4 }) : names.join(", ");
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

function YearPage({ uid, days, today, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const years = yearsOf(days, today);
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [picked, setPicked] = useState(today);
  const [width, setWidth] = useState(0);
  const at = years.indexOf(year);
  const n = activeIn(days, String(year));
  const go = (step) => { const next = years[at + step]; if (next) { tapFeel(); setYear(next); setPicked(next === Number(today.slice(0, 4)) ? today : null); } };
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center", gap: 10 }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.tabs.status}`}</Text>
            </Pressable>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text accessibilityRole="header" style={{ fontFamily: font.displayHeavy, fontSize: 26, letterSpacing: 3, color: "#FFFFFF" }}>{fill(t.pixels.title, { year })}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(n === 1 ? t.pixels.subOne : t.pixels.sub, { n })}</Text>
              </View>
              {years.length > 1 ? (
                <View style={{ flexDirection: "row" }}>
                  <Arrow off={!years[at - 1]} label={t.pixels.prev} sign="‹" onPress={() => go(-1)} />
                  <Arrow off={!years[at + 1]} label={t.pixels.next} sign="›" onPress={() => go(1)} />
                </View>
              ) : null}
            </View>
            <DayNote uid={uid} days={days} today={today} start={firstDay(days)} picked={picked} />
            <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
              {width ? <Grid days={days} year={year} today={today} start={firstDay(days)} width={width} picked={picked} onPick={(key) => { tapFeel(); setPicked(key); }} /> : null}
            </View>
            <Key />
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
