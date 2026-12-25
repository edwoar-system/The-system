// Building blocks for the System look (design v0.1): cut-corner frames, hexagons, the coin mark.
import { memo, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../theme";
import { Mark } from "./shapes";

export const nativeDriver = Platform.OS !== "web";
let gid = 0;
const useId = (p) => useRef(`${p}${++gid}`).current;

const chamfer = (w, h, c, i = 0) =>
  `${c + i},${i} ${w - i},${i} ${w - i},${h - c - i} ${w - c - i},${h - i} ${i},${h - i} ${i},${c + i}`;

// A frame's outline in the theme's shape (see SKINS in game/shop.js). Returns the points and where the lit top edge starts.
function outline(shape, w, h, c, i = 0) {
  if (shape === "notch") {
    const k = Math.max(6, Math.round(c * 0.55));
    return { pts: `${k + i},${i} ${w - k - i},${i} ${w - i},${k + i} ${w - i},${h - k - i} ${w - k - i},${h - i} ${k + i},${h - i} ${i},${h - k - i} ${i},${k + i}`, from: k + 1 };
  }
  if (shape === "bracket") return { pts: `${i},${i} ${w - i},${i} ${w - i},${h - i} ${i},${h - i}`, from: 2 };
  const cc = shape === "double" ? Math.round(c * 1.3) : c;
  return { pts: chamfer(w, h, cc, i), from: cc + 1 };
}

export const hexPoints = (w, h, i = 0) => {
  const q = h / 4;
  return `${w / 2},${i} ${w - i},${q + i / 2} ${w - i},${h - q - i / 2} ${w / 2},${h - i} ${i},${h - q - i / 2} ${i},${q + i / 2}`;
};

// A cut-corner window. "premium" = the edge catches light (white into blue); "plain" = a thin light-blue edge.
// kind: "plain" (most cards), "premium" (a brighter edge), "hero" (the one thing that matters on a screen: the
// Now card and the main quests: a heavier edge, an inner line and corner marks) or "quiet" (small side cards:
// no frame at all, a flat dark panel with a thin rule on the left), so not every card looks the same.
export function Frame({ children, cut = 14, kind = "plain", style, contentStyle, corners = false, tone }) {
  const [size, setSize] = useState(null);
  if (kind === "quiet") {
    return (
      <View style={[{ backgroundColor: "rgba(9,16,32,0.62)", borderLeftWidth: 2, borderLeftColor: tone ?? "rgba(159,203,255,0.38)" }, style]}>
        <View style={contentStyle}>{children}</View>
      </View>
    );
  }
  return (
    <View style={style} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((s) => (s && s.width === width && s.height === height ? s : { width, height })); }}>
      {size ? <FrameArt w={size.width} h={size.height} cut={cut} kind={kind} corners={corners} tone={tone} /> : null}
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

// The frame's drawing on its own: it only redraws when the size, kind or theme changes, not with what's inside.
const FrameArt = memo(function FrameArt({ w, h, cut, kind, corners, tone }) {
  const { color, shape = "chamfer" } = useTheme();
  const fillId = useId("ff");
  const edgeId = useId("fe");
  const edge = tone ?? color.accent;
  const hero = kind === "hero";
  const line = outline(shape, w, h, cut, hero ? 0.8 : 0.5);
  return (
        <Svg pointerEvents="none" width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color.panelTop} />
              <Stop offset="1" stopColor={color.panelBottom} />
            </LinearGradient>
            <LinearGradient id={edgeId} x1="0" y1="0" x2="1" y2="1">
              {kind === "premium" || hero ? (
                <>
                  <Stop offset="0" stopColor="#EAF4FF" />
                  <Stop offset="0.38" stopColor={edge} stopOpacity="0.3" />
                  <Stop offset="0.62" stopColor={edge} stopOpacity="0.1" />
                  <Stop offset="1" stopColor={color.blue} />
                </>
              ) : (
                <>
                  <Stop offset="0" stopColor={edge} stopOpacity="0.45" />
                  <Stop offset="1" stopColor={edge} stopOpacity="0.25" />
                </>
              )}
            </LinearGradient>
          </Defs>
          <Polygon points={line.pts} fill={`url(#${fillId})`} stroke={`url(#${edgeId})`} strokeWidth={hero ? 1.6 : 1} />
          {hero && w > 40 && h > 40 ? (
            <Polygon points={outline(shape, w, h, Math.max(4, cut - 2), 5).pts} fill="none" stroke={edge} strokeOpacity={0.16} strokeWidth={1} />
          ) : null}
          {shape === "double" && w > 24 && h > 24 ? (
            <Polygon points={outline("double", w, h, cut, 4).pts} fill="none" stroke={edge} strokeOpacity={0.22} strokeWidth={1} />
          ) : null}
          <Path d={`M${line.from} 1.5 H${w - 2}`} stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={1} />
          {shape === "bracket" ? (
            <Path d={`M1 11 V1 H11 M${w - 11} 1 H${w - 1} V11 M${w - 1} ${h - 11} V${h - 1} H${w - 11} M11 ${h - 1} H1 V${h - 11}`}
              stroke={color.frame} strokeWidth={1.6} fill="none" />
          ) : corners || hero ? (
            <>
              <Path d={`M${w - 12} 1 H${w - 1} V12`} stroke={color.frame} strokeWidth={2} fill="none" />
              <Path d={`M1 ${h - 12} V${h - 1} H12`} stroke={color.frame} strokeWidth={2} fill="none" />
            </>
          ) : null}
        </Svg>
  );
});

// The coin mark: an open hexagon like a C, with a diamond inside.
export function CoinMark({ size = 16 }) {
  const { color } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M19.2 7.4 12 3.2 4.8 7.4 V16.6 L12 20.8 19.2 16.6" fill="none" stroke={color.reward} strokeWidth={3.2} />
      <Path d="M12 9.4 14.6 12 12 14.6 9.4 12z" fill={color.reward} />
    </Svg>
  );
}

// Coins: number + mark, in the number font.
export function Coins({ value, size = 18, sign = "" }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <Text style={{ fontFamily: font.num, fontSize: size, color: color.reward, fontVariant: ["tabular-nums"] }}>{sign}{value}</Text>
      <CoinMark size={Math.round(size * 0.85)} />
    </View>
  );
}

// A hexagon badge with a label inside (stat, rank, level).
export function HexBadge({ w = 36, h = 40, label, sub, labelSize = 11, tone, lit = false, fill, ink }) {
  const { color, font } = useTheme();
  const t = tone ?? color.frame;
  return (
    <View style={{ width: w, height: h, alignItems: "center", justifyContent: "center" }}>
      <Svg width={w} height={h} style={{ position: "absolute" }}>
        <Polygon points={hexPoints(w, h, 1)} fill={fill ?? "rgba(159,203,255,0.08)"} stroke={t} strokeOpacity={0.8} strokeWidth={1.2} />
        {lit ? <Path d={`M1.5 ${h / 4} L${w / 2} 1.5 L${w - 1.5} ${h / 4}`} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.2} fill="none" /> : null}
      </Svg>
      <Text style={{ fontFamily: font.bold, fontSize: labelSize, letterSpacing: 1, color: ink ?? color.hi }}>{label}</Text>
      {sub ? <Text style={{ fontFamily: font.num, fontSize: labelSize + 2, color: color.hi }}>{sub}</Text> : null}
    </View>
  );
}

// The quest checkbox: a hexagon that softly pulses until it's done.
export function HexCheck({ done, onPress, disabled, label, size = 40 }) {
  const { color } = useTheme();
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    if (done) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
        Animated.timing(pulse, { toValue: 0.4, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [done, pulse]);
  const w = size, h = Math.round(size * 1.1);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ checked: !!done, disabled: !!disabled }}
      onPress={onPress} disabled={disabled || done} hitSlop={8}
      style={({ pressed }) => ({ width: w + 8, height: h + 8, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <Animated.View style={{ position: "absolute", opacity: done ? 1 : pulse }}>
        <Svg width={w} height={h}><Polygon points={hexPoints(w, h, 1)} fill={done ? color.frame : "rgba(159,203,255,0.16)"} /></Svg>
      </Animated.View>
      <View style={{ width: w, height: h }}><Svg width={w} height={h}>
        <Polygon points={hexPoints(w, h, 1)} fill="none" stroke={color.frame} strokeWidth={1.5} />
        <Path d={`M${w * 0.31} ${h * 0.51} L${w * 0.45} ${h * 0.64} L${w * 0.7} ${h * 0.39}`} fill="none"
          stroke={done ? color.panelBottom : "rgba(234,244,255,0.55)"} strokeWidth={2.4} strokeLinecap="square" />
      </Svg></View>
    </Pressable>
  );
}

// Reduce motion (read once, and again when it changes): moving skins and name styles stand still then.
export function useStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (on) setStill(!!v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v) => setStill(!!v));
    return () => { on = false; sub?.remove?.(); };
  }, []);
  return still;
}

// Black screen with one blue glow at the top and a small white light in its centre. Skins add a backdrop: a still
// part drawn here (Backdrop) and a moving part (Moving) on the native driver; Reduce motion keeps only the still one.
export function Glow({ height = 520, at = 0.24 }) {
  const { color, backdrop = "glow" } = useTheme();
  const still = useStill();
  const [w, setW] = useState(0);
  const a = useId("ga");
  const b = useId("gb");
  const moving = !still && !!MOVING[backdrop];
  const tone = color.spark ?? color.frame;
  return (
    <View pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ position: "absolute", left: 0, right: 0, top: 0, height }}>
      {w ? (
        <Svg width={w} height={height}>
          <Defs>
            <RadialGradient id={a} cx="50%" cy={`${at * 100}%`} rx="75%" ry="45%">
              <Stop offset="0" stopColor={color.glow} stopOpacity="1" />
              <Stop offset="1" stopColor={color.glow} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id={b} cx="50%" cy={`${at * 100 + 6}%`} rx="18%" ry="12%">
              <Stop offset="0" stopColor="#EAF4FF" stopOpacity="0.16" />
              <Stop offset="1" stopColor="#EAF4FF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width={w} height={height} fill={`url(#${a})`} />
          <Rect x="0" y="0" width={w} height={height} fill={`url(#${b})`} />
          <Backdrop kind={backdrop} w={w} h={height} at={at} tone={tone} moving={moving} />
        </Svg>
      ) : null}
      {w && moving ? <Moving kind={backdrop} w={w} h={height} at={at} tone={tone} /> : null}
    </View>
  );
}

// ---- Moving backdrops (Dec 2026: every rare and legendary skin moves) ----
// Each mark is a plain View or a small Svg moved by transform/opacity on the native driver: no JS per frame.
const MOVING = { petals: 1, embers: 1, stars: 1, snow: 1, storm: 1, aurora: 1, grid: 1, runes: 1, rays: 1 };
const rndB = (k, j, n = 1) => { const x = Math.sin(k * 91.17 + j * 47.3 + n) * 15731.743; return x - Math.floor(x); };
const T = (v, toValue, duration, easing = Easing.linear) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: nativeDriver });
// 0 → 1 forever, starting part-way (phase) so marks don't all begin together.
const loopFrom = (v, dur, phase) => { v.setValue(phase); return Animated.sequence([T(v, 1, dur * (1 - phase)), Animated.loop(Animated.sequence([T(v, 0, 0), T(v, 1, dur)]))]); };
// 0 → 1 → 0 forever (a breath or a sway).
const pingPong = (v, dur, easing = Easing.inOut(Easing.sin)) => Animated.loop(Animated.sequence([T(v, 1, dur / 2, easing), T(v, 0, dur / 2, easing)]));
function useRun(make, deps) {
  useEffect(() => {
    const runs = make();
    runs.forEach((r) => r.start());
    return () => runs.forEach((r) => r.stop());
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
const useVals = (n) => useRef(Array.from({ length: n }, () => new Animated.Value(0))).current;

function Moving({ kind, w, h, at, tone }) {
  let inner;
  if (kind === "runes") inner = <Runes w={w} h={h} at={at} tone={tone} />;
  else if (kind === "rays") inner = <><Rays w={w} h={h} tone={tone} /><Drift kind="motes" w={w} h={h} tone={tone} /></>;
  else if (kind === "grid") inner = <Scan w={w} h={h} tone={tone} />;
  else if (kind === "aurora") inner = <><Aurora w={w} h={h} /><Drift kind="stars" w={w} h={h} tone="#EAFFF8" /></>;
  else if (kind === "storm") inner = <Storm w={w} h={h} tone={tone} />;
  else inner = <><Drift kind={kind} w={w} h={h} tone={tone} />{kind === "stars" ? <Shooting w={w} h={h} tone={tone} /> : null}</>;
  return <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden" }}>{inner}</View>;
}

// Petals fall and turn, embers and gold dust rise, snow drifts down, stars twinkle.
const DRIFT_N = { petals: 11, embers: 10, stars: 9, snow: 16, motes: 8 };
const DRIFT_DUR = { petals: [11000, 7000], embers: [9000, 6000], stars: [2600, 2400], snow: [11000, 7000], motes: [12000, 6000] };
function Drift({ kind, w, h, tone }) {
  const n = DRIFT_N[kind] ?? 8;
  const vals = useVals(n);
  useRun(() => vals.map((v, k) => {
    const [base, spread] = DRIFT_DUR[kind] ?? [9000, 5000];
    return loopFrom(v, base + rndB(k, 1, n) * spread, rndB(k, 2, n));
  }), [kind]);
  return vals.map((v, k) => {
    const r = (j) => rndB(k, j, n);
    const x = r(3) * w;
    const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
    if (kind === "stars") {
      const size = 1.5 + r(4) * 1.8;
      return <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: size, backgroundColor: tone,
        opacity: io([0, 0.5, 1], [0.08, 0.8, 0.08]), transform: [{ translateX: x }, { translateY: r(6) * h * 0.8 }] }} />;
    }
    const sway = (kind === "petals" ? 18 : kind === "snow" ? 12 : 8) * (0.5 + r(5));
    const rise = kind === "embers" || kind === "motes";
    const ty = io([0, 1], rise ? [h, -12] : [-16, h]);
    const tx = io([0, 0.25, 0.5, 0.75, 1], [x, x + sway, x, x - sway, x]);
    if (kind === "petals") {
      const size = 8 + r(4) * 6;
      return (
        <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, opacity: io([0, 0.1, 0.75, 1], [0, 0.75, 0.45, 0]),
          transform: [{ translateX: tx }, { translateY: ty }, { rotate: io([0, 1], ["0deg", `${r(7) > 0.5 ? 360 : -360}deg`]) }, { scaleX: io([0, 0.25, 0.5, 0.75, 1], [1, 0.3, 1, 0.3, 1]) }] }}>
          <Mark kind="petal" size={size} color={tone} />
        </Animated.View>
      );
    }
    const size = kind === "snow" ? 1.8 + r(4) * 3.2 : kind === "motes" ? 1.4 + r(4) * 1.6 : 2 + r(4) * 2;
    const peak = kind === "snow" ? (size > 3.6 ? 0.45 : 0.75) : kind === "motes" ? 0.7 : 0.6;
    return (
      <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, width: size, height: size, alignItems: "center", justifyContent: "center",
        opacity: io([0, 0.1, 0.75, 1], [0, peak, peak * 0.65, 0]), transform: [{ translateX: tx }, { translateY: ty }] }}>
        {kind === "snow" ? null : <View style={{ position: "absolute", width: size * 3.2, height: size * 3.2, borderRadius: size * 1.6, backgroundColor: tone, opacity: 0.18 }} />}
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone }} />
      </Animated.View>
    );
  });
}

// Now and then a shooting star crosses the top.
function Shooting({ w, h, tone }) {
  const v = useVals(1)[0];
  useRun(() => [Animated.loop(Animated.sequence([Animated.delay(6500), T(v, 0, 0), T(v, 1, 900, Easing.out(Easing.quad)), Animated.delay(3200)]))], []);
  const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
  return (
    <Animated.View style={{ position: "absolute", left: 0, top: 0, width: 70, height: 1.5, backgroundColor: tone,
      opacity: io([0, 0.1, 0.7, 1], [0, 0.9, 0.5, 0]),
      transform: [{ translateX: io([0, 1], [w * 0.15, w * 0.75]) }, { translateY: io([0, 1], [h * 0.06, h * 0.3]) }, { rotate: "22deg" }] }} />
  );
}

// Shadow Monarch: the summoning circle turns (the outer ring one way, the inner star the other) and breathes,
// and violet smoke rises out of it.
function Runes({ w, h, at, tone }) {
  const [spin, spin2, breath] = useVals(3);
  useRun(() => [Animated.loop(T(spin, 1, 60000)), Animated.loop(Animated.sequence([T(spin2, 1, 42000), T(spin2, 0, 0)])), pingPong(breath, 5200)], []);
  const cx = w / 2;
  const cy = h * at;
  const R = 150;
  const S1 = 2 * (R + 10);
  const S2 = 2 * 126;
  const ring = (rad, n, len, o, c) => Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return <Line key={`${rad}-${k}`} x1={c + Math.cos(a) * rad} y1={c + Math.sin(a) * rad} x2={c + Math.cos(a) * (rad + len)} y2={c + Math.sin(a) * (rad + len)} stroke={tone} strokeOpacity={o} strokeWidth={1} />;
  });
  const glow = breath.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  return (
    <>
      <Animated.View style={{ position: "absolute", left: cx - S1 / 2, top: cy - S1 / 2, width: S1, height: S1, opacity: glow,
        transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
        <Svg width={S1} height={S1}>
          <Circle cx={S1 / 2} cy={S1 / 2} r={R} fill="none" stroke={tone} strokeOpacity={0.18} strokeWidth={1} />
          <Circle cx={S1 / 2} cy={S1 / 2} r={R - 28} fill="none" stroke={tone} strokeOpacity={0.12} strokeWidth={1} strokeDasharray="2 6" />
          {ring(R, 48, 7, 0.2, S1 / 2)}
        </Svg>
      </Animated.View>
      <Animated.View style={{ position: "absolute", left: cx - S2 / 2, top: cy - S2 / 2, width: S2, height: S2, opacity: glow,
        transform: [{ rotate: spin2.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-360deg"] }) }] }}>
        <Svg width={S2} height={S2}>
          <Polygon points={Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2; return `${S2 / 2 + Math.cos(a) * 122},${S2 / 2 + Math.sin(a) * 122}`; }).join(" ")}
            fill="none" stroke={tone} strokeOpacity={0.11} strokeWidth={1} />
          <Polygon points={Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2 + Math.PI / 6; return `${S2 / 2 + Math.cos(a) * 122},${S2 / 2 + Math.sin(a) * 122}`; }).join(" ")}
            fill="none" stroke={tone} strokeOpacity={0.06} strokeWidth={1} />
          <Circle cx={S2 / 2} cy={S2 / 2} r={60} fill="none" stroke={tone} strokeOpacity={0.14} strokeWidth={1} />
          {ring(60, 6, 62, 0.09, S2 / 2)}
        </Svg>
      </Animated.View>
      <Smoke w={w} h={h} cx={cx} cy={cy} tone={tone} />
    </>
  );
}

// Soft violet clouds rising from the circle.
function Smoke({ cx, cy, tone }) {
  const vals = useVals(6);
  useRun(() => vals.map((v, k) => loopFrom(v, 7000 + rndB(k, 1, 6) * 4000, rndB(k, 2, 6))), []);
  return vals.map((v, k) => {
    const size = 26 + rndB(k, 4, 6) * 30;
    const x = cx - 110 + rndB(k, 3, 6) * 220 - size / 2;
    const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
    return <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: size / 2, backgroundColor: tone,
      opacity: io([0, 0.3, 1], [0, 0.09, 0]), transform: [{ translateX: x }, { translateY: io([0, 1], [cy + 60, cy - 170]) }, { scale: io([0, 1], [0.6, 1.8]) }] }} />;
  });
}

// Sovereign: the light from above sways a little and breathes.
function Rays({ w, h, tone }) {
  const [sway, breath] = useVals(2);
  useRun(() => [pingPong(sway, 9000), pingPong(breath, 4600)], []);
  const S = Math.round(2 * h * 1.45);
  const c = S / 2;
  return (
    <Animated.View style={{ position: "absolute", left: w / 2 - c, top: -20 - c, width: S, height: S,
      opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }),
      transform: [{ rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ["-2.4deg", "2.4deg"] }) }] }}>
      <Svg width={S} height={S}>
        {Array.from({ length: 13 }, (_, k) => {
          const a = Math.PI * (0.12 + (k / 12) * 0.76);
          return <Line key={k} x1={c} y1={c} x2={c + Math.cos(a) * h * 1.4} y2={c + Math.sin(a) * h * 1.4} stroke={tone} strokeOpacity={k % 2 ? 0.06 : 0.11} strokeWidth={k % 3 ? 1 : 2} />;
        })}
      </Svg>
    </Animated.View>
  );
}

// Hunter Association: a scan line sweeps down the grid, and a few crossings light up.
function Scan({ w, h, tone }) {
  const [v, ...nodes] = useVals(6);
  useRun(() => [Animated.loop(Animated.sequence([T(v, 0, 0), T(v, 1, 4200, Easing.inOut(Easing.quad)), Animated.delay(2600)])),
    ...nodes.map((n, k) => Animated.loop(Animated.sequence([Animated.delay(700 * k), pingPong(n, 2400 + k * 300)])))], []);
  const step = 28;
  return (
    <>
      {nodes.map((n, k) => {
        const x = step / 2 + step * Math.floor(rndB(k, 3, 5) * (w / step - 1));
        const y = step * (1 + Math.floor(rndB(k, 4, 5) * 8));
        return <Animated.View key={k} style={{ position: "absolute", left: x - 2, top: y - 2, width: 4, height: 4, backgroundColor: tone,
          opacity: n.interpolate({ inputRange: [0, 1], outputRange: [0.04, 0.45] }) }} />;
      })}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: w, height: 20,
        opacity: v.interpolate({ inputRange: [0, 0.08, 0.85, 1], outputRange: [0, 1, 0.6, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-20, h * 0.8] }) }] }}>
        <View style={{ height: 18, backgroundColor: tone, opacity: 0.05 }} />
        <View style={{ height: 1.5, backgroundColor: tone, opacity: 0.45 }} />
      </Animated.View>
    </>
  );
}

// Aurora: three soft ribbons of light that drift sideways and breathe.
const AURORA = ["#5CFFB0", "#3FD9E0", "#A78BFF"];
function auroraPath(W, H, k) {
  const n = 24;
  const top = [];
  const bot = [];
  for (let i = 0; i <= n; i += 1) {
    const x = (i / n) * W;
    const t = i / n;
    const y = H * (0.42 + 0.22 * Math.sin(t * Math.PI * 2 * (1 + k * 0.3) + k * 1.7));
    const th = H * (0.18 + 0.12 * Math.sin(t * Math.PI * 3 + k));
    top.push(`${x.toFixed(1)},${(y - th).toFixed(1)}`);
    bot.push(`${x.toFixed(1)},${(y + th * 0.35).toFixed(1)}`);
  }
  return `M${top.join(" L")} L${bot.reverse().join(" L")} Z`;
}
function Aurora({ w, h }) {
  const vals = useVals(6);
  useRun(() => vals.map((v, k) => pingPong(v, k < 3 ? 12000 + k * 2600 : 7000 + (k - 3) * 1700)), []);
  return AURORA.map((c, k) => {
    const W = w * 1.5;
    const H = h * 0.5;
    return (
      <Animated.View key={k} style={{ position: "absolute", left: -w * 0.25, top: h * (0.02 + 0.1 * k), width: W, height: H,
        opacity: vals[k + 3].interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.62] }),
        transform: [{ translateX: vals[k].interpolate({ inputRange: [0, 1], outputRange: [-w * 0.09, w * 0.09] }) }] }}>
        <AuroraBand W={W} H={H} k={k} c={c} />
      </Animated.View>
    );
  });
}
function AuroraBand({ W, H, k, c }) {
  const id = useId("au");
  return (
    <Svg width={W} height={H}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c} stopOpacity="0" />
          <Stop offset="0.55" stopColor={c} stopOpacity="0.5" />
          <Stop offset="1" stopColor={c} stopOpacity="0.05" />
        </LinearGradient>
      </Defs>
      <Path d={auroraPath(W, H, k)} fill={`url(#${id})`} />
    </Svg>
  );
}

// Storm: rain slanting down, and every few seconds the sky lights up with a bolt.
function Storm({ w, h, tone }) {
  const rain = useVals(18);
  const flash = useVals(1)[0];
  useRun(() => [
    ...rain.map((v, k) => loopFrom(v, 700 + rndB(k, 1, 18) * 450, rndB(k, 2, 18))),
    Animated.loop(Animated.sequence([Animated.delay(5200), T(flash, 1, 40), T(flash, 0.2, 70), T(flash, 0.85, 50), T(flash, 0, 420), Animated.delay(2600)])),
  ], []);
  return (
    <>
      {rain.map((v, k) => {
        const len = 14 + rndB(k, 4, 18) * 12;
        const x = rndB(k, 3, 18) * (w + h * 0.3);
        return <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, width: 1, height: len, backgroundColor: tone, opacity: 0.18 + rndB(k, 5, 18) * 0.22,
          transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [x, x - h * 0.28] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-len, h] }) }, { rotate: "15deg" }] }} />;
      })}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: w, height: h, backgroundColor: tone, opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] }) }} />
      <Animated.View style={{ position: "absolute", left: w * 0.66, top: -h * 0.04, opacity: flash }}>
        <Mark kind="bolt" size={h * 0.42} color={tone} />
      </Animated.View>
    </>
  );
}

// The theme's backdrop over the glow: a few quiet marks that fade out downwards. Same places every time. When the
// moving part draws a piece itself (the turning circle, the swaying rays, the ribbons), it's left out here.
function Backdrop({ kind, w, h, at, tone, moving }) {
  if (!kind || kind === "glow") return null;
  // A fixed pseudo-random number for mark k, value j.
  const rnd = (k, j) => { const x = Math.sin(k * 12.9898 + j * 78.233 + kind.length) * 43758.5453; return x - Math.floor(x); };
  const fade = (y) => Math.max(0, 1 - y / h);
  const cx = w / 2;
  const cy = h * at;
  if (kind === "grid") {
    const step = 28;
    const lines = [];
    for (let x = step / 2; x < w; x += step) lines.push(<Line key={`v${x}`} x1={x} y1={0} x2={x} y2={h * 0.8} stroke={tone} strokeOpacity={0.07} strokeWidth={1} />);
    for (let y = step; y < h * 0.8; y += step) lines.push(<Line key={`h${y}`} x1={0} y1={y} x2={w} y2={y} stroke={tone} strokeOpacity={0.09 * fade(y)} strokeWidth={1} />);
    return <G>{lines}</G>;
  }
  if (kind === "runes") {
    if (moving) return null;
    const ring = (rad, n, len, o) => Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2;
      return <Line key={`${rad}-${k}`} x1={cx + Math.cos(a) * rad} y1={cy + Math.sin(a) * rad} x2={cx + Math.cos(a) * (rad + len)} y2={cy + Math.sin(a) * (rad + len)} stroke={tone} strokeOpacity={o} strokeWidth={1} />;
    });
    return (
      <G>
        <Circle cx={cx} cy={cy} r={150} fill="none" stroke={tone} strokeOpacity={0.16} strokeWidth={1} />
        <Circle cx={cx} cy={cy} r={122} fill="none" stroke={tone} strokeOpacity={0.1} strokeWidth={1} strokeDasharray="2 6" />
        <Circle cx={cx} cy={cy} r={60} fill="none" stroke={tone} strokeOpacity={0.12} strokeWidth={1} />
        {ring(150, 48, 7, 0.18)}
        {ring(60, 6, 62, 0.08)}
        <Polygon points={Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2; return `${cx + Math.cos(a) * 122},${cy + Math.sin(a) * 122}`; }).join(" ")}
          fill="none" stroke={tone} strokeOpacity={0.09} strokeWidth={1} />
      </G>
    );
  }
  if (kind === "rays") {
    if (moving) return null;
    return (
      <G>
        {Array.from({ length: 13 }, (_, k) => {
          const a = Math.PI * (0.12 + (k / 12) * 0.76);
          return <Line key={k} x1={cx} y1={-20} x2={cx + Math.cos(a) * h * 1.4} y2={-20 + Math.sin(a) * h * 1.4} stroke={tone} strokeOpacity={k % 2 ? 0.05 : 0.09} strokeWidth={k % 3 ? 1 : 2} />;
        })}
      </G>
    );
  }
  if (kind === "snow") {
    // Two mountain ridges behind the header; the flakes move (or lie still here with Reduce motion).
    const ridge = (base, amp, k0) => {
      const pts = [];
      for (let i = 0; i <= 12; i += 1) {
        const x = (i / 12) * w;
        const peak = Math.abs(Math.sin(i * 1.7 + k0)) * amp + (i % 2 ? amp * 0.25 : 0);
        pts.push(`${x.toFixed(1)},${(base - peak).toFixed(1)}`);
      }
      return `M0,${base} L${pts.join(" L")} L${w},${base} Z`;
    };
    return (
      <G>
        <Path d={ridge(h * 0.5, h * 0.16, 0.4)} fill={tone} fillOpacity={0.045} />
        <Path d={ridge(h * 0.56, h * 0.12, 2.1)} fill={tone} fillOpacity={0.07} />
        {moving ? null : Array.from({ length: 22 }, (_, k) => <Circle key={k} cx={rnd(k, 1) * w} cy={rnd(k, 2) * h * 0.8} r={1 + rnd(k, 3) * 2} fill={tone} fillOpacity={0.35 * fade(rnd(k, 2) * h * 0.8)} />)}
      </G>
    );
  }
  if (kind === "storm") {
    return (
      <G>
        {Array.from({ length: 5 }, (_, k) => <Ellipse key={k} cx={rnd(k, 1) * w} cy={h * (0.02 + rnd(k, 2) * 0.12)} rx={w * (0.25 + rnd(k, 3) * 0.2)} ry={h * 0.07} fill={tone} fillOpacity={0.035} />)}
        {moving ? null : Array.from({ length: 16 }, (_, k) => { const x = rnd(k, 4) * w; const y = rnd(k, 5) * h * 0.75; return <Line key={`r${k}`} x1={x} y1={y} x2={x - 5} y2={y + 18} stroke={tone} strokeOpacity={0.15} strokeWidth={1} />; })}
      </G>
    );
  }
  if (kind === "aurora") {
    // Stars always; the ribbons lie still here only with Reduce motion.
    return (
      <G>
        {Array.from({ length: 30 }, (_, k) => <Circle key={k} cx={rnd(k, 1) * w} cy={rnd(k, 2) * h * 0.75} r={0.5 + rnd(k, 3) * 1} fill="#EAFFF8" fillOpacity={(0.2 + rnd(k, 4) * 0.5) * fade(rnd(k, 2) * h * 0.75)} />)}
        {moving ? null : AURORA.map((c, k) => <Path key={c} d={auroraPath(w, h * 0.5, k)} fill={c} fillOpacity={0.1} transform={`translate(0 ${h * (0.02 + 0.1 * k)})`} />)}
      </G>
    );
  }
  // Scattered marks: sparks, stars or petals.
  const n = kind === "stars" ? 46 : kind === "petals" ? 16 : 28;
  return (
    <G>
      {Array.from({ length: n }, (_, k) => {
        const x = rnd(k, 1) * w;
        const y = rnd(k, 2) * h * 0.85;
        const o = (0.15 + rnd(k, 3) * 0.45) * fade(y);
        if (kind === "petals") {
          return <Ellipse key={k} cx={x} cy={y} rx={4 + rnd(k, 4) * 3} ry={2 + rnd(k, 5) * 1.5} fill={tone} fillOpacity={o * 0.7} transform={`rotate(${Math.round(rnd(k, 6) * 180)} ${x} ${y})`} />;
        }
        const size = kind === "stars" ? 0.6 + rnd(k, 4) * 1.1 : 1 + rnd(k, 4) * 1.8;
        return <Circle key={k} cx={x} cy={y} r={size} fill={tone} fillOpacity={kind === "embers" ? o * 1.4 : o} />;
      })}
    </G>
  );
}

// Small letter-spaced label ("SYSTEM", "GOALS").
export function Label({ children, style, tone }) {
  const { color, font } = useTheme();
  return <Text style={[{ fontFamily: font.bold, fontSize: 11, letterSpacing: 3, color: tone ?? color.muted }, style]}>{children}</Text>;
}

// The main action button: dark fill, light edge, lit top (same as Sealed's hold button).
export function SysButton({ label, onPress, disabled, tone, style }) {
  const { color, font, shape = "chamfer" } = useTheme();
  const [size, setSize] = useState(null);
  const btnId = useId("sb");
  const btnLine = size ? outline(shape === "double" ? "chamfer" : shape, size.width, size.height, 10, 0.5) : null;
  const edge = tone ?? color.frame;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={({ pressed }) => [{ minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {size ? (
        <Svg pointerEvents="none" width={size.width} height={size.height} style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <LinearGradient id={btnId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color.btnTop} />
              <Stop offset="1" stopColor={color.btnBottom} />
            </LinearGradient>
          </Defs>
          <Polygon points={btnLine.pts} fill={`url(#${btnId})`} stroke={edge} strokeOpacity={0.7} strokeWidth={1} />
          <Path d={`M${btnLine.from} 1.5 H${size.width - 2}`} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1} />
        </Svg>
      ) : null}
      <Text style={{ fontFamily: font.bold, fontSize: 14, letterSpacing: 3, color: "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
}
