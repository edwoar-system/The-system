// Your collection (game/progress.js): every skill you turned into a habit, in the style you pick. Dec 26, Edward:
// "shadow army can be maybe a bit corny", so it has three looks and an off switch:
//   shadow   = a Solo Leveling shadow army: dark soldiers whose eyes glow brighter with their rank (crests, horns, a cape)
//   stars    = your sky: each habit a star, the stars of one attribute joined into a constellation
//   trophies = a trophy hall: hexagon medals from bronze to champion, no story
// Status shows a small card (CollectionCard); the page (Collection) shows the scene, every member with its next rank,
// and the skills on their way in. Colours come from your skin (eyes and stars), so it matches the rest of the app.
import { memo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLLECTION_THEMES, RANK_DAYS, forming, members, progressOpts } from "../game/progress";
import { skillById } from "../game/guild";
import { STATS } from "../game/quests";
import { dayNum } from "../game/skills";
import { setProgress } from "../lib/progress";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, hexPoints } from "./sys";
import SwipeBack from "./SwipeBack";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const nameOf = (skill) => skillById[skill]?.name ?? skill;
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
const METALS = [["#F3C49A", "#9C5A31"], ["#F4F7FA", "#8E9AA6"], ["#FFF0B5", "#C08A30"], ["#F4FBFF", "#9DB8C6"], ["#E6FDFF", "#4FBEDD"], ["#F1E6FF", "#8653EA"]];
let gid = 0;
const useGid = (p) => useRef(`${p}${++gid}`).current;
const rnd = (seed) => { let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) % 100003; return (j) => { const v = Math.sin(x * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); }; };

// ---- One member ----

export const Glyph = memo(function Glyph({ theme, rank = 1, resting = false, size = 44, tone }) {
  if (theme === "stars") return <Star rank={rank} resting={resting} size={size} tone={tone} />;
  if (theme === "trophies") return <Medal rank={rank} resting={resting} size={size} />;
  return <Soldier rank={rank} resting={resting} size={size} tone={tone} />;
});

// A shadow soldier: a dark helmeted figure wreathed in its own flame, fading into smoke below the chest, two eyes that
// burn brighter with its rank. Elite: pauldrons · Knight: a crest · Elite Knight: a sword · Commander: horns ·
// Marshal: a cloak. The flame and the eyes take the skin's progress colour.
const AURA = "M50 3 C53 7 52 10 55 10 C59 9 60 5 59 2 C64 7 67 13 65 20 C69 18 71 14 71 11 C76 18 75 28 71 34 C75 35 80 33 83 30 C85 37 83 43 86 49 C90 56 91 67 89 77 C87 87 83 94 79 100 L21 100 C17 94 13 87 11 77 C9 67 10 56 14 49 C17 43 15 37 17 30 C20 33 25 35 29 34 C25 28 24 18 29 11 C29 14 31 18 35 20 C33 13 36 7 41 2 C40 5 41 9 45 10 C48 10 47 7 50 3 Z";
const HELM = "M50 9 C58 9 64 14 65 22 L66 31 C66 35 63 38 59 40 L50 44 L41 40 C37 38 34 35 34 31 L35 22 C36 14 42 9 50 9 Z";
function Soldier({ rank, resting, size, tone }) {
  const id = useGid("sd");
  const lit = resting ? 0.28 : Math.min(1, 0.5 + rank * 0.09);
  const aura = resting ? 0.1 : 0.16 + rank * 0.035;
  const dark = "#141022";
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={{ opacity: resting ? 0.55 : 1 }}>
      <Defs>
        <LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1B1730" />
          <Stop offset="0.5" stopColor="#0A0814" stopOpacity="0.97" />
          <Stop offset="1" stopColor="#0A0814" stopOpacity="0" />
        </LinearGradient>
        <RadialGradient id={`${id}a`} cx="50%" cy="40%" r="60%">
          <Stop offset="0" stopColor={tone} stopOpacity={aura * 1.3} />
          <Stop offset="0.75" stopColor={tone} stopOpacity={aura * 0.6} />
          <Stop offset="1" stopColor={tone} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}e`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tone} stopOpacity={0.8 * lit} />
          <Stop offset="1" stopColor={tone} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}s`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tone} stopOpacity={0.22 * lit} />
          <Stop offset="1" stopColor={tone} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse cx="50" cy="93" rx="36" ry="8" fill={`url(#${id}s)`} />
      <Path d={AURA} fill={`url(#${id}a)`} />
      {rank >= 6 ? <Path d="M24 44 C12 62 8 84 6 100 L94 100 C92 84 88 62 76 44 Z" fill={tone} fillOpacity={0.14} /> : null}
      {rank >= 4 ? (
        <G stroke={tone} strokeOpacity={0.45 * lit + 0.2} strokeLinecap="round">
          <Line x1="86" y1="14" x2="86" y2="72" strokeWidth={2} />
          <Line x1="81" y1="64" x2="91" y2="64" strokeWidth={2.4} />
        </G>
      ) : null}
      <Path d="M28 45 C34 40 66 40 72 45 L77 55 C73 67 66 81 60 100 L40 100 C34 81 27 67 23 55 Z" fill={`url(#${id}b)`} />
      {rank >= 2 ? <Path d="M17 52 C18 43 28 39 36 42 L33 53 C28 55 21 55 17 52 Z M83 52 C82 43 72 39 64 42 L67 53 C72 55 79 55 83 52 Z" fill={`url(#${id}b)`} /> : null}
      {rank >= 5 ? <Path d="M37 20 C30 14 27 8 29 2 C33 8 37 12 41 15 Z M63 20 C70 14 73 8 71 2 C67 8 63 12 59 15 Z" fill={dark} /> : null}
      {rank >= 3 ? <Path d="M50 1 L54 12 L46 12 Z" fill={dark} /> : null}
      <Path d={HELM} fill={dark} />
      <Path d="M36 22 C37 14 42 9.5 50 9.5 C58 9.5 63 14 64 22 M29 45.5 C35 41 65 41 71 45.5" fill="none" stroke={tone} strokeOpacity={0.22 + 0.055 * rank} strokeWidth={1.2} />
      <Circle cx="44" cy="27" r="8" fill={`url(#${id}e)`} />
      <Circle cx="56" cy="27" r="8" fill={`url(#${id}e)`} />
      <Path d="M39 25 L48 27.2 L47.6 29.4 L39 27.2 Z M61 25 L52 27.2 L52.4 29.4 L61 27.2 Z" fill={tone} fillOpacity={lit} />
      {rank >= 4 && !resting ? <Path d="M41.5 26.6 L46.4 27.8 M58.5 26.6 L53.6 27.8" stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={0.9} /> : null}
    </Svg>
  );
}

// A star: four long points, four short ones from the third rank, a halo that grows with the rank.
const starPath = (L, w) => `M50 ${50 - L} Q${50 + w} ${50 - w} ${50 + L} 50 Q${50 + w} ${50 + w} 50 ${50 + L} Q${50 - w} ${50 + w} ${50 - L} 50 Q${50 - w} ${50 - w} 50 ${50 - L} Z`;
function Star({ rank, resting, size, tone }) {
  const id = useGid("st");
  const L = 20 + rank * 4.5;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={{ opacity: resting ? 0.4 : 1 }}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tone} stopOpacity="0.75" />
          <Stop offset="0.35" stopColor={tone} stopOpacity="0.25" />
          <Stop offset="1" stopColor={tone} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="50" r={22 + rank * 4.5} fill={`url(#${id})`} />
      {rank >= 3 ? <Path d={starPath(L * 0.5, 2.2)} fill="#FFFFFF" fillOpacity={0.7} transform="rotate(45 50 50)" /> : null}
      <Path d={starPath(L, 3.4)} fill="#FFFFFF" />
      <Circle cx="50" cy="50" r={2.6 + rank * 0.4} fill="#FFFFFF" />
    </Svg>
  );
}

// A medal: a hexagon in its rank's metal, the rank in Roman numerals.
function Medal({ rank, resting, size }) {
  const id = useGid("md");
  const [hi, lo] = METALS[Math.max(0, Math.min(5, rank - 1))];
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", opacity: resting ? 0.45 : 1 }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={hi} />
            <Stop offset="0.55" stopColor={lo} />
            <Stop offset="1" stopColor={hi} stopOpacity="0.85" />
          </LinearGradient>
        </Defs>
        <Polygon points={hexPoints(100, 100, 3)} fill={`url(#${id})`} stroke={hi} strokeWidth={2} />
        <Polygon points={hexPoints(100, 100, 13)} fill="none" stroke="#000000" strokeOpacity={0.3} strokeWidth={1.6} />
      </Svg>
      <Text style={{ fontWeight: "800", fontSize: size * 0.27, color: "#160F06", opacity: 0.78 }}>{ROMAN[rank - 1]}</Text>
    </View>
  );
}

// ---- The scenes ----

// The army in formation: the strongest in front and biggest, the rows behind smaller and higher up, standing in
// the mist of their own smoke.
const ROW = [3, 4, 5, 6, 7];
const SIZE = [84, 68, 56, 46, 38];
function Army({ list, W, tone }) {
  const rowsOf = [];
  let i = 0;
  for (let r = 0; i < list.length && r < ROW.length; r++) { rowsOf.push(list.slice(i, i + ROW[r])); i += ROW[r]; }
  const step = 30;
  const H = SIZE[0] + (rowsOf.length - 1) * step + 34;
  return (
    <View style={{ width: W, height: H }}>
      <Svg width={W} height={H} style={{ position: "absolute" }}>
        <Defs>
          <RadialGradient id="armyFloor" cx="50%" cy="100%" r="62%">
            <Stop offset="0" stopColor={tone} stopOpacity="0.2" />
            <Stop offset="1" stopColor={tone} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="armyMist" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tone} stopOpacity="0.1" />
            <Stop offset="1" stopColor={tone} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={W} height={H} fill="url(#armyFloor)" />
        <Ellipse cx={W * 0.3} cy={H - 14} rx={W * 0.36} ry={18} fill="url(#armyMist)" />
        <Ellipse cx={W * 0.72} cy={H - 22} rx={W * 0.32} ry={16} fill="url(#armyMist)" />
      </Svg>
      {rowsOf.map((row, r) => ({ row, r })).reverse().map(({ row, r }) => {
        const s = SIZE[r];
        const gap = s * 0.74;
        const x0 = W / 2 - ((row.length - 1) * gap) / 2 - s / 2 + (r % 2 ? gap * 0.18 : 0);
        const top = H - s - r * step - 4;
        return row.map((m, k) => (
          <View key={m.skill} style={{ position: "absolute", left: x0 + k * gap, top, opacity: 1 - r * 0.13 }}>
            <Glyph theme="shadow" rank={m.rank} resting={m.resting} size={s} tone={tone} />
          </View>
        ));
      })}
    </View>
  );
}

// Your sky: one constellation per attribute, in the same directions as the attribute hexagon on Status.
function Sky({ list, W, tone, color, font }) {
  const H = 270;
  const cx = W / 2;
  const cy = H / 2;
  const back = useRef(Array.from({ length: 46 }, (_, k) => { const r = rnd(`bg${k}`); return [r(1), r(2), 0.4 + r(3) * 1.1, 0.15 + r(4) * 0.35]; })).current;
  const byStat = Object.fromEntries(STATS.map((s) => [s, []]));
  for (const m of list) (byStat[skillById[m.skill]?.stat] ?? byStat.WIL).push(m);
  const placed = [];
  const lines = [];
  const labels = [];
  STATS.forEach((s, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const chain = byStat[s];
    let prev = null;
    chain.forEach((m, k) => {
      const r = rnd(m.skill);
      const dist = Math.min(W, H) * (0.22 + k * 0.17) + r(1) * 8;
      const side = (r(2) - 0.5) * 30;
      const x = cx + dist * Math.cos(a) - side * Math.sin(a);
      const y = cy + dist * Math.sin(a) * 0.92 + side * Math.cos(a);
      const p = { m, x: Math.max(26, Math.min(W - 26, x)), y: Math.max(26, Math.min(H - 26, y)) };
      if (prev) lines.push([prev, p]);
      placed.push(p);
      prev = p;
    });
    if (prev) { const out = (18 + prev.m.rank * 5) / 2 + 12; labels.push({ s, x: prev.x + Math.cos(a) * out, y: prev.y + Math.sin(a) * out }); }
  });
  return (
    <View style={{ width: W, height: H, overflow: "hidden" }}>
      <Svg width={W} height={H} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="skyBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tone} stopOpacity="0.07" />
            <Stop offset="1" stopColor={tone} stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="skyHaze" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tone} stopOpacity="0.1" />
            <Stop offset="1" stopColor={tone} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={W} height={H} fill="url(#skyBg)" />
        <Ellipse cx={cx} cy={cy} rx={W * 0.42} ry={H * 0.38} fill="url(#skyHaze)" />
        {back.map(([x, y, r, o], k) => <Circle key={k} cx={x * W} cy={y * H} r={r} fill="#FFFFFF" fillOpacity={o} />)}
        {lines.map(([p, q], k) => <Line key={k} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={tone} strokeOpacity={0.6} strokeWidth={1.2} />)}
      </Svg>
      {placed.map(({ m, x, y }) => {
        const s = 18 + m.rank * 5;
        return <View key={m.skill} style={{ position: "absolute", left: x - s / 2, top: y - s / 2 }}><Glyph theme="stars" rank={m.rank} resting={m.resting} size={s} tone={tone} /></View>;
      })}
      {labels.map(({ s, x, y }) => (
        <Text key={s} style={{ position: "absolute", left: Math.max(2, Math.min(W - 34, x - 16)), top: Math.max(2, Math.min(H - 16, y - 7)), width: 32, textAlign: "center", fontFamily: font.bold, fontSize: 10, letterSpacing: 1.5, color: color.muted }}>{s}</Text>
      ))}
    </View>
  );
}

// The trophy hall: medals on a shelf, three to a row.
function Hall({ list, W, color, font }) {
  const cell = Math.floor(W / 3);
  return (
    <View style={{ width: W, flexDirection: "row", flexWrap: "wrap", rowGap: 14 }}>
      {list.map((m) => (
        <View key={m.skill} style={{ width: cell, alignItems: "center", gap: 6 }}>
          <Glyph theme="trophies" rank={m.rank} resting={m.resting} size={60} />
          <Text numberOfLines={1} style={{ maxWidth: cell - 8, fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{nameOf(m.skill)}</Text>
        </View>
      ))}
    </View>
  );
}

// ---- Status card ----

// The member closest to its next rank (not resting).
function nextUp(list) {
  return list.filter((m) => m.next && !m.resting).sort((a, b) => (a.next - a.total) - (b.next - b.total))[0] ?? null;
}

export function CollectionCard({ player, onOpen }) {
  const { color, font } = useTheme();
  const theme = progressOpts(player).collection;
  if (theme === "off") return null;
  const today = dayNum();
  const list = members(player, today);
  const soon = forming(player, today);
  if (!list.length && !soon.length) return null;
  const c = t.collection;
  const up = nextUp(list);
  const tone = theme === "stars" ? color.accent : color.purple;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.title[theme]}, ${fill((list.length === 1 ? c.countOne : c.count)[theme], { n: list.length })}`} onPress={onOpen}
      style={({ pressed }) => ({ marginTop: 18, marginHorizontal: 14, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
      <Frame contentStyle={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <Label tone={color.hi} style={{ letterSpacing: 2 }}>{c.title[theme]}</Label>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{`${fill((list.length === 1 ? c.countOne : c.count)[theme], { n: list.length })}  ${c.open}`}</Text>
        </View>
        {list.length ? (
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: theme === "shadow" ? 0 : 6, flexWrap: "wrap" }}>
            {list.slice(0, 7).map((m) => <Glyph key={m.skill} theme={theme} rank={m.rank} resting={m.resting} size={theme === "shadow" ? 38 + m.rank * 3 : 34} tone={tone} />)}
            {list.length > 7 ? <Text style={{ fontFamily: font.num, fontSize: 15, color: color.muted, marginLeft: 6, marginBottom: 8 }}>+{list.length - 7}</Text> : null}
          </View>
        ) : <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{c.empty[theme]}</Text>}
        {up ? (
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>
            {fill(c.next, { skill: nameOf(up.skill), rank: c.ranks[theme][up.rank], n: up.next - up.total })}
          </Text>
        ) : soon[0] ? (
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>
            {`${nameOf(soon[0].skill)}: ${fill(c.formingLine, { n: soon[0].n })}`}
          </Text>
        ) : null}
      </Frame>
    </Pressable>
  );
}

// ---- The page ----

export default function Collection({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [W, setW] = useState(340);
  const theme = progressOpts(player).collection;
  const shown = theme === "off" ? "shadow" : theme;
  const today = dayNum();
  const list = members(player, today);
  const soon = forming(player, today);
  const c = t.collection;
  const tone = shown === "stars" ? color.accent : color.purple;
  const pick = (id) => { tapFeel(); setProgress(user.uid, { collection: id }).catch(() => {}); };
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, maxWidth: 560, width: "100%", alignSelf: "center", gap: 14 }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.tabs.status}`}</Text>
            </Pressable>
            <View style={{ gap: 4 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.displayHeavy, fontSize: 26, letterSpacing: 3, color: "#FFFFFF" }}>{theme === "off" ? c.themes.off.toUpperCase() : c.title[shown]}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{c.themeSub[theme]}</Text>
            </View>

            {/* The look: pick another any time, or switch it off. */}
            <View style={{ gap: 6 }}>
              <Label>{c.style}</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {[...COLLECTION_THEMES, "off"].map((id) => {
                  const on = theme === id;
                  return (
                    <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => pick(id)}
                      style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1,
                        borderColor: on ? color.accent : color.line, backgroundColor: on ? alpha(color.accent, 0.1) : pressed ? alpha(color.accent, 0.05) : "transparent" })}>
                      {id !== "off" ? <Glyph theme={id} rank={3} size={22} tone={id === "stars" ? color.accent : color.purple} /> : null}
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? color.hi : color.text }}>{c.themes[id]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {theme !== "off" ? (
              <>
                <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ borderWidth: 1, borderColor: color.line, paddingVertical: shown === "trophies" || !list.length ? 12 : 0, alignItems: "center", minHeight: 120, justifyContent: "center", overflow: "hidden" }}>
                  {!list.length ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted, textAlign: "center", paddingHorizontal: 16 }}>{c.empty[shown]}</Text>
                    : shown === "shadow" ? <Army list={list} W={W - 2} tone={tone} />
                      : shown === "stars" ? <Sky list={list} W={W - 2} tone={tone} color={color} font={font} />
                        : <Hall list={list} W={W - 2} color={color} font={font} />}
                </View>

                {list.map((m) => {
                  const lo = RANK_DAYS[m.rank - 1];
                  const pct = m.next ? Math.max(0, Math.min(1, (m.total - lo) / (m.next - lo))) : 1;
                  return (
                    <View key={m.skill} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: color.line }}>
                      <Glyph theme={shown} rank={m.rank} resting={m.resting} size={40} tone={tone} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{nameOf(m.skill)}</Text>
                          <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 1.5, color: shown === "trophies" ? METALS[m.rank - 1][0] : tone }}>{c.ranks[shown][m.rank - 1].toUpperCase()}</Text>
                        </View>
                        <View style={{ height: 3, backgroundColor: alpha(color.accent, 0.1) }}>
                          <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: tone, opacity: m.resting ? 0.4 : 0.85 }} />
                        </View>
                        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>
                          {m.resting ? c.resting : m.next ? `${fill(c.days, { n: m.total })}  ·  ${fill(c.toNext, { n: m.next - m.total, rank: c.ranks[shown][m.rank] })}` : `${fill(c.days, { n: m.total })}  ·  ${c.maxRank}`}
                        </Text>
                      </View>
                    </View>
                  );
                })}

                {soon.length ? (
                  <View style={{ gap: 8, marginTop: 6 }}>
                    <Label>{c.forming}</Label>
                    {soon.map((f) => (
                      <View key={f.skill} style={{ gap: 4 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.text }}>{nameOf(f.skill)}</Text>
                          <Text style={{ fontFamily: font.num, fontSize: 13, color: color.muted }}>{f.n} / 14</Text>
                        </View>
                        <View style={{ height: 3, backgroundColor: alpha(color.accent, 0.1) }}>
                          <View style={{ width: `${Math.min(1, f.n / 14) * 100}%`, height: "100%", backgroundColor: tone, opacity: 0.5 }} />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, marginTop: 6 }}>{c.rules}</Text>
              </>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
