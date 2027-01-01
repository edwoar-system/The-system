// What you did, as light (Jan 1, from Edward's reels): every day you trained is a lit square with a soft glow around
// it, blue where the stretch begins and purple where it ends, like the EXP bar. Brighter = longer than usual for that
// skill. Dark squares are days without it, fainter ones are before you began or still to come.
// The glow is the same path drawn a few times with a wider, fainter line: no blur filter, so it costs next to nothing.
// Slide your finger over a strip to read a day.
import { memo, useEffect, useId, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { addDays } from "../game/pixels";
import { todayKey } from "../game/quests";
import { nativeDriver, useStill } from "./sys";
import { alpha, mix, useTheme } from "../theme";
import { t } from "../i18n";

const PAD = 12; // room around the squares for their glow
const BLOOM = [[15, 0.03], [9.5, 0.05], [5.5, 0.09], [2.6, 0.17]];
const SHADE = { 1: 0.4, 2: 0.74, 3: 1 };

const idx = (key) => { const [y, m, d] = key.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
const weekday = (key) => (idx(key) + 3) % 7; // Monday = 0
export const mondayOf = (key) => addDays(key, -weekday(key));

// A number running up once (0 → 1), for the hours next to the light. Still when the phone asks for less motion.
export function useRunUp(ms = 1100) {
  const still = useStill();
  const [v] = useState(() => new Animated.Value(0));
  const [k, setK] = useState(0);
  useEffect(() => {
    if (still) return undefined;
    const id = v.addListener(({ value }) => setK(value));
    Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [v, ms, still]);
  return still ? 1 : k;
}

// A number running from what it was to what it is now (0 at the start), for a count that goes up while you look.
export function useRunTo(value, ms = 640, delay = 90) {
  const still = useStill();
  const [v] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (still) return undefined;
    const id = v.addListener(({ value: x }) => setShown(x));
    const a = Animated.timing(v, { toValue: value, duration: ms, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => { a.stop(); v.removeListener(id); };
  }, [v, value, ms, delay, still]);
  return still ? value : shown;
}

// The lit squares and their glow. parts = { 1: path, 2: path, 3: path }, drawn in a box of w × h plus PAD all round.
// x0: where the light begins (blue), so a skill you started in October still goes from blue to purple.
export const LitArt = memo(function LitArt({ parts, w, h, pad = PAD, bloom = 1, x0 = 0 }) {
  const { color } = useTheme();
  const id = `lit${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const all = `${parts[2] ?? ""}${parts[3] ?? ""}`;
  const ends = { x1: Math.min(x0, w * 0.72), y1: 0, x2: w, y2: 0, gradientUnits: "userSpaceOnUse" };
  return (
    <Svg width={w + pad * 2} height={h + pad * 2} viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}>
      <Defs>
        <LinearGradient id={`${id}a`} {...ends}><Stop offset="0" stopColor={color.blue} /><Stop offset="1" stopColor={color.purple} /></LinearGradient>
        <LinearGradient id={`${id}b`} {...ends}><Stop offset="0" stopColor={mix(color.blue, "#FFFFFF", 0.42)} /><Stop offset="1" stopColor={mix(color.purple, "#FFFFFF", 0.42)} /></LinearGradient>
      </Defs>
      {all ? BLOOM.map(([sw, o]) => <Path key={sw} d={all} fill="none" stroke={`url(#${id}a)`} strokeOpacity={o * bloom} strokeWidth={sw * bloom} strokeLinejoin="round" />) : null}
      {parts[3] ? <Path d={parts[3]} fill="none" stroke={`url(#${id}a)`} strokeOpacity={0.2} strokeWidth={4} strokeLinejoin="round" /> : null}
      {[1, 2].map((k) => (parts[k] ? <Path key={k} d={parts[k]} fill={`url(#${id}a)`} fillOpacity={SHADE[k]} /> : null))}
      {parts[3] ? <Path d={parts[3]} fill={`url(#${id}b)`} /> : null}
    </Svg>
  );
});

// The light comes in from the left, behind a thin line of light (the System reading you out).
export function Sweep({ w, h, pad = PAD, ms = 1100, children }) {
  const { color } = useTheme();
  const still = useStill();
  const [p] = useState(() => new Animated.Value(0));
  const full = w + pad * 2;
  useEffect(() => {
    if (still) { p.setValue(1); return undefined; }
    const a = Animated.timing(p, { toValue: 1, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver });
    a.start();
    return () => a.stop();
  }, [p, ms, still]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: -pad, top: -pad, width: full, height: h + pad * 2 }}>
      <Animated.View style={{ width: full, height: h + pad * 2, overflow: "hidden", transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [-full, 0] }) }] }}>
        <Animated.View style={{ transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [full, 0] }) }] }}>{children}</Animated.View>
      </Animated.View>
      {still ? null : (
        <Animated.View style={{ position: "absolute", top: pad - 3, left: 0, width: 1.5, height: h + 6, backgroundColor: color.hi, opacity: p.interpolate({ inputRange: [0, 0.02, 0.8, 1], outputRange: [0, 0.9, 0.7, 0] }), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [pad, full - pad] }) }] }} />
      )}
    </View>
  );
}

// The day under your finger, as it slides over the squares. A vertical scroll still wins: the strip gives the touch back.
function useScrub(box) {
  const now = useRef(box);
  useEffect(() => { now.current = box; });
  const [pan] = useState(() => {
    const at = ({ nativeEvent: { locationX, locationY } }) => {
      const b = now.current;
      const c = Math.max(0, Math.min(b.cols - 1, Math.floor(locationX / b.pitch)));
      const r = Math.max(0, Math.min(6, Math.floor((locationY - 6) / b.pitch)));
      const key = addDays(b.first, c * 7 + r);
      b.onDay?.(key < b.from || key > b.to ? null : key);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !!now.current.onDay,
      onPanResponderGrant: at,
      onPanResponderMove: at,
      onPanResponderTerminate: () => now.current.onDay?.(null),
    });
  });
  return pan;
}

const sq = (x, y, s) => `M${x.toFixed(2)} ${y.toFixed(2)}h${s}v${s}h${-s}z`;
// A lit square big enough to see it gets the System's cut corner.
const litSq = (x, y, s) => { const c = s < 8 ? 0 : Number((s * 0.28).toFixed(2)); return c ? `M${x.toFixed(2)} ${y.toFixed(2)}h${(s - c).toFixed(2)}l${c} ${c}v${(s - c).toFixed(2)}h${-s}z` : sq(x, y, s); };

// A stretch of days as weeks (columns) and weekdays (rows). light(key) = 0–3; start = the first day that counts.
// months: "row" = the month names below. onDay(key | null): the day under your finger.
export const LightStrip = memo(function LightStrip({ from, to, today, start, light, width, months = true, sweep = true, onDay, label }) {
  const { color, font } = useTheme();
  const first = mondayOf(from);
  const cols = Math.floor((idx(to) - idx(first)) / 7) + 1;
  const pitch = width / cols;
  const s = Number((pitch * 0.8).toFixed(2));
  const h = 7 * pitch;
  const glow = Math.max(1, Math.min(1.35, pitch / 9)); // the glow grows with the squares
  const parts = { 1: "", 2: "", 3: "" };
  let dark = "";
  let faint = "";
  let now = null;
  let x0 = null;
  const names = [];
  for (let key = from; key <= to; key = addDays(key, 1)) {
    const d = idx(key) - idx(first);
    const x = Math.floor(d / 7) * pitch;
    const y = (d % 7) * pitch;
    const k = key > today || !start || key < start ? "out" : light(key);
    if (k === "out") faint += sq(x, y, s);
    else if (!k) dark += sq(x, y, s);
    else { parts[k] += litSq(x, y, s); x0 ??= x; }
    if (key === today) now = { x, y };
    if (key.endsWith("-01")) names.push({ m: Number(key.slice(5, 7)), x, on: key.slice(0, 7) === today.slice(0, 7) });
  }
  // Month names that would touch the next one step aside (only at the ends of the strip).
  const shown = names.filter((n, i) => (names[i + 1] ? names[i + 1].x - n.x > 20 : width - n.x > 18));

  const pan = useScrub({ first, pitch, cols, from, to, onDay });

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={{ width, height: h }}>
        <Svg width={width} height={h} style={{ position: "absolute" }}>
          {faint ? <Path d={faint} fill={alpha(color.accent, 0.045)} /> : null}
          {dark ? <Path d={dark} fill={alpha(color.accent, 0.13)} /> : null}
        </Svg>
        {sweep ? <Sweep w={width} h={h}><LitArt parts={parts} w={width} h={h} x0={x0 ?? 0} bloom={glow} /></Sweep> : <View pointerEvents="none" style={{ position: "absolute", left: -PAD, top: -PAD }}><LitArt parts={parts} w={width} h={h} x0={x0 ?? 0} bloom={glow} /></View>}
        {now ? <View pointerEvents="none" style={{ position: "absolute", left: now.x - 1, top: now.y - 1, width: s + 2, height: s + 2, borderWidth: 1, borderColor: color.hi }} /> : null}
        {/* Taller than the squares, so a finger fits. Nothing inside it, so the touch is measured from its corner. */}
        {onDay ? <View {...pan.panHandlers} style={{ position: "absolute", left: 0, right: 0, top: -6, bottom: -6 }} /> : null}
      </View>
      {months ? (
        <View style={{ height: 15, marginTop: 5 }}>
          {shown.map((n) => (
            <Text key={`${n.m}${n.x}`} style={{ position: "absolute", left: n.x, fontFamily: n.on ? font.bodyBold : font.body, fontSize: 10, color: n.on ? color.hi : color.muted }}>{t.lights.months[n.m - 1]}</Text>
          ))}
        </View>
      ) : null}
    </View>
  );
});

// Today's square coming on: a big light that lands on its place among the others.
function Landing({ x, y, s, delay }) {
  const still = useStill();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { v.setValue(1); return undefined; }
    const a = Animated.timing(v, { toValue: 1, duration: 620, delay, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver });
    a.start();
    return () => a.stop();
  }, [v, delay, still]);
  const pad = 9;
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: x - pad, top: y - pad, opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) }, { scale: v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [3.4, 0.9, 1] }) }] }}>
      <LitArt parts={{ 3: litSq(0, 0, s) }} w={s} h={s} pad={pad} bloom={0.9} />
    </Animated.View>
  );
}

// The last twelve weeks, small, for a row in a list: lit = trained that day. land (ms): today's square isn't there yet
// and comes on after that long (the window after a quest). pitch = the size of a day.
const WEEKS = 12;
export const MiniLight = memo(function MiniLight({ days, dim = false, pitch = 5, land = null }) {
  const { color } = useTheme();
  const s = pitch - Math.max(1, Math.round(pitch * 0.18));
  const now = idx(todayKey());
  const first = now - ((now + 3) % 7) - 7 * (WEEKS - 1); // a Monday
  const on = new Set((days ?? []).filter((n) => n >= first && n <= now));
  let lit = "";
  let dark = "";
  for (let n = first; n <= now; n++) {
    const d = n - first;
    const x = Math.floor(d / 7) * pitch;
    const y = (d % 7) * pitch;
    if (on.has(n) && !(land != null && n === now)) lit += litSq(x, y, s); else dark += sq(x, y, s);
  }
  const w = WEEKS * pitch;
  const h = 7 * pitch;
  return (
    <View accessible={false} style={{ width: w, height: h }}>
      <Svg width={w} height={h} style={{ position: "absolute" }}><Path d={dark} fill={alpha(color.accent, 0.1)} /></Svg>
      {lit ? <View pointerEvents="none" style={{ position: "absolute", left: -6, top: -6, opacity: dim ? 0.45 : 1 }}><LitArt parts={{ 2: lit }} w={w} h={h} pad={6} bloom={0.62} /></View> : null}
      {land == null ? null : <Landing x={(WEEKS - 1) * pitch} y={((now + 3) % 7) * pitch} s={s} delay={land} />}
    </View>
  );
});

// "138 h 45": the hours big, the rest small in the colour of the light.
export function Hours({ minutes, size = 30, tone, dim = false }) {
  const { color, font } = useTheme();
  const min = Math.round(minutes);
  const h = Math.floor(min / 60);
  const small = { fontFamily: font.bodyBold, fontSize: Math.round(size * 0.46), color: dim ? color.muted : tone ?? color.accent };
  return (
    <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: size, lineHeight: Math.round(size * 1.08), color: dim ? color.muted : "#FFFFFF" }}>
      {h || min}<Text style={small}>{h ? (min % 60 ? ` h ${String(min % 60).padStart(2, "0")}` : " h") : ` ${t.lights.min}`}</Text>
    </Text>
  );
}
