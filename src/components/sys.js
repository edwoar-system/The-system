// Building blocks for the System look (design v0.1): cut-corner frames, hexagons, the coin mark.
import { memo, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { alpha, useTheme } from "../theme";
import { Lightning, Mark } from "./shapes";

export { alpha }; // many screens take it from here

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
  const { color } = useTheme();
  const [size, setSize] = useState(null);
  if (kind === "quiet") {
    return (
      <View style={[{ backgroundColor: alpha(color.surface, 0.62), borderLeftWidth: 2, borderLeftColor: tone ?? alpha(color.accent, 0.38) }, style]}>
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
                  <Stop offset="0" stopColor={color.hi} />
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

// A hexagon badge with a label inside (stat, rank, level). bar (0–1): its edge fills up clockwise from the top, for how
// far you are inside a rank.
const hexEdge = (w, h, i) => {
  const p = hexPoints(w, h, i).split(" ").map((x) => x.split(",").map(Number));
  const len = p.reduce((n, [x, y], k) => { const [a, b] = p[(k + 1) % 6]; return n + Math.hypot(a - x, b - y); }, 0);
  return { d: `M${p.map((x) => x.join(" ")).join("L")}Z`, len };
};
export function HexBadge({ w = 36, h = 40, label, sub, labelSize = 11, tone, lit = false, fill, ink, bar = null }) {
  const { color, font } = useTheme();
  const t = tone ?? color.frame;
  const edge = bar == null ? null : hexEdge(w, h, 1.4);
  return (
    <View style={{ width: w, height: h, alignItems: "center", justifyContent: "center" }}>
      <Svg width={w} height={h} style={{ position: "absolute" }}>
        <Polygon points={hexPoints(w, h, edge ? 1.4 : 1)} fill={fill ?? alpha(color.accent, 0.08)} stroke={t} strokeOpacity={edge ? 0.26 : 0.8} strokeWidth={edge ? 2 : 1.2} />
        {edge && bar > 0 ? <Path d={edge.d} fill="none" stroke={t} strokeWidth={2.4} strokeDasharray={`${edge.len * Math.min(1, bar)} ${edge.len}`} /> : null}
        {lit && !edge ? <Path d={`M1.5 ${h / 4} L${w / 2} 1.5 L${w - 1.5} ${h / 4}`} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.2} fill="none" /> : null}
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
        <Svg width={w} height={h}><Polygon points={hexPoints(w, h, 1)} fill={done ? color.frame : alpha(color.accent, 0.16)} /></Svg>
      </Animated.View>
      <View style={{ width: w, height: h }}><Svg width={w} height={h}>
        <Polygon points={hexPoints(w, h, 1)} fill="none" stroke={color.frame} strokeWidth={1.5} />
        <Path d={`M${w * 0.31} ${h * 0.51} L${w * 0.45} ${h * 0.64} L${w * 0.7} ${h * 0.39}`} fill="none"
          stroke={done ? color.panelBottom : alpha(color.hi, 0.55)} strokeWidth={2.4} strokeLinecap="square" />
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
  const { color, backdrop = "glow", glowOff } = useTheme();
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
              <Stop offset="0" stopColor={color.hi} stopOpacity="0.16" />
              <Stop offset="1" stopColor={color.hi} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          {glowOff ? null : <Rect x="0" y="0" width={w} height={height} fill={`url(#${a})`} />}
          {glowOff ? null : <Rect x="0" y="0" width={w} height={height} fill={`url(#${b})`} />}
          <Backdrop kind={backdrop} w={w} h={height} tone={tone} moving={moving} />
        </Svg>
      ) : null}
      {w && moving ? <Moving kind={backdrop} w={w} h={height} tone={tone} /> : null}
    </View>
  );
}

// ---- Moving backdrops (Dec 2026: every rare and legendary skin moves) ----
// Each mark is a plain View or a small Svg moved by transform/opacity on the native driver: no JS per frame.
const MOVING = { petals: 1, embers: 1, stars: 1, snow: 1, storm: 1, aurora: 1, grid: 1, rays: 1, shadows: 1, ink: 1 };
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

function Moving({ kind, w, h, tone }) {
  let inner;
  if (kind === "shadows") inner = <Shadows w={w} h={h} tone={tone} />;
  else if (kind === "ink") inner = <Mist w={w} h={h} tone={tone} />;
  else if (kind === "rays") inner = <><Rays w={w} h={h} tone={tone} /><Drift kind="motes" w={w} h={h} tone={tone} /></>;
  else if (kind === "grid") inner = <Scan w={w} h={h} tone={tone} />;
  else if (kind === "aurora") inner = <><Aurora w={w} h={h} /><Drift kind="stars" w={w} h={h} tone="#EAFFF8" /></>;
  else if (kind === "storm") inner = <Storm w={w} h={h} tone={tone} />;
  else if (kind === "snow") inner = <Snowfall w={w} h={h} tone={tone} />;
  else inner = <><Drift kind={kind} w={w} h={h} tone={tone} />{kind === "stars" ? <Shooting w={w} h={h} tone={tone} /> : null}</>;
  return <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden" }}>{inner}</View>;
}

// Petals fall and turn, embers and gold dust rise, snow drifts down, stars twinkle.
const DRIFT_N = { petals: 11, embers: 10, stars: 9, snow: 16, motes: 6 };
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

// Shadow Monarch: shadow rising. Soft dark-grey smoke climbs slowly out of the dark below and thins out.
function Shadows({ w, h, tone }) {
  const vals = useVals(7);
  useRun(() => vals.map((v, k) => loopFrom(v, 15000 + rndB(k, 1, 7) * 8000, rndB(k, 2, 7))), []);
  return vals.map((v, k) => {
    // Kept inside the backdrop's height while it shows (the edge would cut a cloud off in a straight line).
    const size = h * (0.28 + rndB(k, 4, 7) * 0.2);
    const x = -w * 0.15 + rndB(k, 3, 7) * w * 1.3 - size / 2;
    const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
    return (
      <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, opacity: io([0, 0.35, 0.7, 1], [0, 0.9, 0.5, 0]),
        transform: [{ translateX: io([0, 1], [x, x + (rndB(k, 5, 7) - 0.5) * w * 0.2]) }, { translateY: io([0, 1], [h * 0.82 - size / 2, h * 0.1 - size / 2]) },
          { scaleX: io([0, 1], [0.7, 1.4]) }, { scaleY: io([0, 1], [0.8, 1.6]) }] }}>
        <Mark kind="soft" size={size} color={tone} />
      </Animated.View>
    );
  });
}

// Sumi: mist drifting slowly sideways between the ink-wash mountains.
const MIST = [[0.39, 0.11, 26000], [0.48, 0.08, 34000], [0.57, 0.06, 30000]];
function Mist({ w, h, tone }) {
  const vals = useVals(MIST.length);
  useRun(() => vals.map((v, k) => pingPong(v, MIST[k][2])), []);
  return MIST.map(([y, o], k) => (
    <Animated.View key={k} style={{ position: "absolute", left: -w * 0.3, top: h * y - h * 0.05, width: w * 1.6, height: h * 0.1,
      transform: [{ translateX: vals[k].interpolate({ inputRange: [0, 1], outputRange: [-w * 0.12 * (k % 2 ? -1 : 1), w * 0.12 * (k % 2 ? -1 : 1)] }) }] }}>
      <MistBand w={w * 1.6} h={h * 0.1} tone={tone} o={o} />
    </Animated.View>
  ));
}
function MistBand({ w, h, tone, o }) {
  const id = useId("mi");
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={tone} stopOpacity={o} />
          <Stop offset="0.6" stopColor={tone} stopOpacity={o * 0.5} />
          <Stop offset="1" stopColor={tone} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={`url(#${id})`} />
    </Svg>
  );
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
          return <Line key={k} x1={c} y1={c} x2={c + Math.cos(a) * h * 1.4} y2={c + Math.sin(a) * h * 1.4} stroke={tone} strokeOpacity={k % 2 ? 0.04 : 0.075} strokeWidth={k % 3 ? 1 : 1.5} />;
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

// Aurora: three soft green ribbons of light that drift sideways and breathe (the real thing is mostly green).
const AURORA = ["#5CDB9C", "#43C49A", "#2F9E86"];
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

// ---- First Snow v2 (Dec 27, Edward: "fun, but a bit too AI") ----
// The old one was even dots swaying on a sine over two sine-wave ridges. Now: the first snow of the winter under a
// street lamp just off the top right. Flakes fall at three depths (many tiny ones far away, some close, a few big
// out-of-focus ones right in front), each on its own uneven path, and they catch the lamp's warm light as they pass
// through it. Every so often a gust pushes them all sideways, the near ones most (parallax). No ridges.
export const LAMP = { x: 0.86, y: -0.07, dir: 106, spread: 24, reach: 1.35, warm: "#FFB868", core: "#FFE6BE" };
// How much lamp light falls on a point: a cone pointing down from the lamp (a bit to the left), dimmer further away,
// plus a little all round right next to it. The air itself doesn't glow: you see the cone only through the flakes in it.
export function lampAt(x, y, w, h) {
  const dx = x - LAMP.x * w;
  const dy = y - LAMP.y * h;
  const d = Math.hypot(dx, dy) / h;
  const off = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI - LAMP.dir);
  const cone = Math.max(0, 1 - off / LAMP.spread) ** 0.8;
  const fall = Math.max(0, 1 - d / LAMP.reach) ** 1.2;
  return Math.min(1, cone * fall + Math.max(0, 1 - d / 0.2) * 0.4);
}
// Three depths: far (many, tiny), close, and a few big out-of-focus ones right in front. Outside the light they're
// faint and cool (base); in it they light up warm (peak).
const SNOW_LAYERS = [
  { n: 96, size: [1.3, 1.1], base: [0.05, 0.08], peak: 0.95, curve: 0.6, bias: 0.5, dur: [18000, 8000], sway: 7, drift: 18, gust: 14, color: "lamp" },
  { n: 36, size: [2.2, 2], base: [0.12, 0.12], peak: 1, curve: 0.7, bias: 0.3, dur: [10500, 4000], sway: 13, drift: 30, gust: 32, warm: 0.9 },
  { n: 5, size: [16, 16], base: [0, 0], peak: 0.6, curve: 2.5, bias: 0.7, dur: [6500, 2600], sway: 28, drift: 60, gust: 66, soft: true },
];
const SNOW_T = [0, 0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 1];
// Where flake k of a layer is along its fall (t = 0…1) and how bright, before the wind.
export function flakePath(L, li, k, w, h) {
  const r = (j) => rndB(k, j, li + 3);
  const size = L.size[0] + r(4) * L.size[1];
  // Some fall where the lamp's light is (bias), so its cone is full of flakes.
  const x0 = r(13) < (L.bias ?? 0) ? w * (0.42 + r(3) * 0.64) : -20 + r(3) * (w + 40);
  const drift = (r(12) - 0.5) * L.drift;
  let wob = 0;
  const xs = SNOW_T.map((t, i) => { if (i) wob += (r(6 + i) - 0.5) * L.sway; return x0 + drift * t + wob; });
  const ys = SNOW_T.map((t) => -size * 2 + t * (h + size * 3));
  const fade = SNOW_T.map((t) => Math.min(1, t / 0.06) * (1 - Math.max(0, (t - 0.55) / 0.45) * 0.85));
  const base = L.base[0] + r(5) * L.base[1];
  const lamp = SNOW_T.map((_, i) => lampAt(xs[i], ys[i], w, h) ** (L.curve ?? 1));
  return { size, xs, ys, op: SNOW_T.map((_, i) => Math.min(1, fade[i] * (base + (L.peak - base) * lamp[i]))), warm: SNOW_T.map((_, i) => (L.warm ?? 0) * lamp[i] * fade[i]) };
}
// A big flake right in front, out of focus: a soft warm disc, only seen while the lamp lights it.
const Bokeh = memo(function Bokeh({ size, color }) {
  const id = useId("bk");
  const r = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity="0.6" />
          <Stop offset="0.5" stopColor={color} stopOpacity="0.42" />
          <Stop offset="0.8" stopColor={color} stopOpacity="0.16" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
    </Svg>
  );
});
function Snowfall({ w, h, tone }) {
  const total = SNOW_LAYERS.reduce((a, L) => a + L.n, 0);
  const vals = useVals(total);
  const gust = useVals(1)[0];
  useRun(() => {
    const runs = [];
    let k = 0;
    SNOW_LAYERS.forEach((L, li) => { for (let i = 0; i < L.n; i++, k++) runs.push(loopFrom(vals[k], L.dur[0] + rndB(i, 1, li + 3) * L.dur[1], rndB(i, 2, li + 3))); });
    const ease = Easing.inOut(Easing.sin);
    runs.push(Animated.loop(Animated.sequence([Animated.delay(6500), T(gust, 1, 2600, ease), Animated.delay(1200), T(gust, 0, 3600, ease), Animated.delay(5200), T(gust, -0.45, 2400, ease), T(gust, 0, 3000, ease)])));
    return runs;
  }, [w, h]);
  let k = 0;
  return SNOW_LAYERS.flatMap((L, li) => Array.from({ length: L.n }, (_, i) => {
    const v = vals[k++];
    const f = flakePath(L, li, i, w, h);
    const tx = Animated.add(v.interpolate({ inputRange: SNOW_T, outputRange: f.xs }), Animated.multiply(gust, L.gust));
    const ty = v.interpolate({ inputRange: SNOW_T, outputRange: f.ys });
    const op = v.interpolate({ inputRange: SNOW_T, outputRange: f.op });
    const warm = L.warm ? v.interpolate({ inputRange: SNOW_T, outputRange: f.warm }) : null;
    const dot = (c) => <View style={{ width: f.size, height: f.size, borderRadius: f.size / 2, backgroundColor: c }} />;
    return (
      <Animated.View key={`${li}-${i}`} style={{ position: "absolute", left: 0, top: 0, width: f.size, height: f.size, transform: [{ translateX: tx }, { translateY: ty }] }}>
        <Animated.View style={{ position: "absolute", opacity: op }}>{L.soft ? <Bokeh size={f.size} color={LAMP.core} /> : dot(L.color === "lamp" ? LAMP.core : tone)}</Animated.View>
        {warm ? <Animated.View style={{ position: "absolute", opacity: warm }}>{dot(LAMP.core)}</Animated.View> : null}
      </Animated.View>
    );
  }));
}
// The still part: a dark night sky, the lamp's light just off the top right (a bright bloom in the corner, a faint
// warm wash) and its cone, very soft: snow in the air scatters a little of the light, more near the lamp. With
// Reduce motion the flakes stand still where they'd be partway down.
// [how far along the cone (of its length), how bright]
const CONE_GLOWS = [[0.16, 0.09], [0.36, 0.06], [0.6, 0.04], [0.86, 0.025]];
function SnowLamp({ w, h, tone, moving }) {
  const sky = useId("ls");
  const halo = useId("lh");
  const wash = useId("lw");
  const along = useId("lc");
  const lx = LAMP.x * w;
  const ly = LAMP.y * h;
  const len = LAMP.reach * h;
  return (
    <G>
      <Defs>
        <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0C1A2E" stopOpacity="0.9" />
          <Stop offset="0.6" stopColor="#08121F" stopOpacity="0.35" />
          <Stop offset="1" stopColor="#08121F" stopOpacity="0" />
        </LinearGradient>
        <RadialGradient id={wash} cx={lx} cy={ly} r={h * 0.9} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#3A2614" stopOpacity="0.8" />
          <Stop offset="0.35" stopColor="#24180F" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#24180F" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={halo} cx={lx} cy={ly} r={w * 0.5} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FFF4DE" stopOpacity="1" />
          <Stop offset="0.14" stopColor={LAMP.core} stopOpacity="0.75" />
          <Stop offset="0.3" stopColor={LAMP.warm} stopOpacity="0.28" />
          <Stop offset="0.6" stopColor={LAMP.warm} stopOpacity="0.07" />
          <Stop offset="1" stopColor={LAMP.warm} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={along} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={LAMP.core} stopOpacity="1" />
          <Stop offset="0.5" stopColor={LAMP.warm} stopOpacity="0.45" />
          <Stop offset="1" stopColor={LAMP.warm} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${sky})`} />
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${wash})`} />
      {CONE_GLOWS.map(([k, o]) => {
        const a = (LAMP.dir * Math.PI) / 180;
        const d = k * len;
        return <Ellipse key={k} cx={lx + Math.cos(a) * d} cy={ly + Math.sin(a) * d} rx={Math.tan((LAMP.spread * Math.PI) / 180) * d * 1.1 + 8} ry={len * 0.26} fill={`url(#${along})`} fillOpacity={o} />;
      })}
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${halo})`} />
      {moving ? null : SNOW_LAYERS.flatMap((L, li) => Array.from({ length: L.n }, (_, i) => {
        const f = flakePath(L, li, i, w, h);
        const k = 1 + (i % 6);
        return <Circle key={`${li}-${i}`} cx={f.xs[k]} cy={f.ys[k]} r={L.soft ? f.size / 2.4 : f.size / 2} fill={L.soft || f.warm[k] > 0.25 ? LAMP.core : tone} fillOpacity={L.soft ? Math.min(0.3, f.op[k]) : f.op[k]} />;
      }))}
    </G>
  );
}

// ---- Storm v2 (Dec 27) ----
// A night thunderstorm the way it looks: a heavy cloud deck at the top that you mostly see when lightning lights it
// from inside. Rain at two depths, its slant bending with the gusts. The lightning varies: a strike with a branching
// bolt and three flickers, then only the clouds glowing (sheet lightning), a far flash at the edge, another strike
// somewhere else; the rain lights up with every flash. Irregular gaps, so it never ticks like a metronome.
export function cloudLobes(w, h) {
  const out = [];
  // [y (of h), rx (of w), ry (of h), how many]: the mass above the screen, the deck, its belly, low bumps under it.
  [[-0.01, 0.34, 0.1, 6], [0.07, 0.24, 0.07, 8], [0.13, 0.16, 0.05, 9], [0.17, 0.09, 0.03, 7]].forEach(([y, rx, ry, n], bi) => {
    for (let i = 0; i < n; i++) {
      const r = (j) => rndB(i, j, bi + 20);
      out.push([(-0.15 + ((i + r(1)) / n) * 1.3) * w, (y + (r(2) - 0.5) * 0.045) * h, rx * w * (0.6 + r(3) * 0.8), ry * h * (0.6 + r(4) * 0.8), bi]);
    }
  });
  return out;
}
// Soft round lobes (no hard edges): a cloud is many of them blending into each other.
const SoftLobes = memo(function SoftLobes({ w, h, lobes, color, op }) {
  const id = useId("sl");
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity="1" />
          <Stop offset="0.5" stopColor={color} stopOpacity="0.7" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      {lobes.map(([cx, cy, rx, ry], k) => (op[k] > 0.01 ? <Ellipse key={k} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} fillOpacity={op[k]} /> : null))}
    </Svg>
  );
});
const STORM_RAIN = [
  { n: 32, len: [8, 8], op: [0.07, 0.1], dur: [600, 260], width: 0.8, tan: 0.2, dtan: 0.16 },
  { n: 12, len: [20, 16], op: [0.16, 0.14], dur: [400, 150], width: 1.1, tan: 0.27, dtan: 0.24 },
];
const deg = (tan) => `${((Math.atan(tan) * 180) / Math.PI).toFixed(1)}deg`;
// One light source inside the clouds: each lobe lights up by how close it is to the source, plus a hot spot.
const CloudLight = memo(function CloudLight({ w, h, lobes, sx, sy, r }) {
  const op = lobes.map(([cx, cy]) => 0.9 * Math.max(0, 1 - Math.hypot(cx - sx, (cy - sy) * 1.6) / r) ** 1.3);
  const hot = [[sx, sy, r * 0.32, r * 0.14]];
  return (
    <>
      <SoftLobes w={w} h={h} lobes={lobes} color="#D6E1FF" op={op} />
      <View style={{ position: "absolute", left: 0, top: 0 }}><SoftLobes w={w} h={h} lobes={hot} color="#FFFFFF" op={[0.55]} /></View>
    </>
  );
});
function Storm({ w, h, tone }) {
  const rain = useVals(STORM_RAIN.reduce((a, L) => a + L.n, 0));
  const [gust, a, b, sheet, far] = useVals(5);
  useRun(() => {
    const runs = [];
    let k = 0;
    STORM_RAIN.forEach((L, li) => { for (let i = 0; i < L.n; i++, k++) runs.push(loopFrom(rain[k], L.dur[0] + rndB(i, 1, li + 30) * L.dur[1], rndB(i, 2, li + 30))); });
    const ease = Easing.inOut(Easing.sin);
    runs.push(Animated.loop(Animated.sequence([Animated.delay(3500), T(gust, 1, 2200, ease), Animated.delay(2600), T(gust, 0.2, 3000, ease), Animated.delay(4000), T(gust, 0.7, 1600, ease), T(gust, 0, 3800, ease)])));
    const out = Easing.out(Easing.quad);
    runs.push(Animated.loop(Animated.sequence([
      Animated.delay(2600), T(far, 0.9, 70), T(far, 0.2, 90), T(far, 0.55, 60), T(far, 0, 480, out),
      Animated.delay(5400), T(a, 1, 40), T(a, 0.22, 70), T(a, 0.95, 40), T(a, 0.12, 120), T(a, 0.7, 40), T(a, 0, 560, out),
      Animated.delay(6800), T(sheet, 0.8, 130), T(sheet, 0.3, 140), T(sheet, 0.65, 90), T(sheet, 0, 950, out),
      Animated.delay(7600), T(b, 1, 40), T(b, 0.15, 90), T(b, 0.85, 50), T(b, 0, 640, out),
      Animated.delay(3800),
    ])));
    return runs;
  }, [w, h]);
  const lobes = useRef(null);
  if (!lobes.current || lobes.current.w !== w || lobes.current.h !== h) lobes.current = { w, h, list: cloudLobes(w, h) };
  const lit = useRef(null);
  lit.current ??= Animated.add(Animated.add(a, b), Animated.add(Animated.multiply(sheet, 0.8), Animated.multiply(far, 0.3)));
  const light = (v, sx, sy, r) => (
    <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: v }}>
      <CloudLight w={w} h={h} lobes={lobes.current.list} sx={sx} sy={sy} r={r} />
    </Animated.View>
  );
  let k = 0;
  return (
    <>
      {light(far, w * 0.94, h * 0.03, w * 0.34)}
      {light(sheet, w * 0.42, h * 0.1, w * 0.8)}
      {light(a, w * 0.66, h * 0.15, w * 0.52)}
      {light(b, w * 0.22, h * 0.15, w * 0.46)}
      {STORM_RAIN.flatMap((L, li) => Array.from({ length: L.n }, (_, i) => {
        const v = rain[k++];
        const r = (j) => rndB(i, j, li + 30);
        const len = L.len[0] + r(4) * L.len[1];
        const x = r(3) * (w + h * (L.tan + L.dtan));
        const base = L.op[0] + r(5) * L.op[1];
        return (
          <Animated.View key={`${li}-${i}`} style={{ position: "absolute", left: 0, top: 0, width: L.width, height: len, backgroundColor: tone,
            opacity: lit.current.interpolate({ inputRange: [0, 1], outputRange: [base, Math.min(0.85, base + 0.32)], extrapolate: "clamp" }),
            transform: [
              { translateX: Animated.add(v.interpolate({ inputRange: [0, 1], outputRange: [x, x - h * L.tan] }), Animated.multiply(Animated.multiply(v, gust), -h * L.dtan)) },
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-len, h] }) },
              { rotate: gust.interpolate({ inputRange: [0, 1], outputRange: [deg(L.tan), deg(L.tan + L.dtan)] }) },
            ] }} />
        );
      }))}
      <Animated.View style={{ position: "absolute", left: w * 0.48, top: h * 0.13, opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.25, 1] }) }}>
        <Lightning w={w * 0.36} h={h * 0.66} seed={11} branches={3} width={1.4} edge={tone} />
      </Animated.View>
      <Animated.View style={{ position: "absolute", left: w * 0.06, top: h * 0.14, opacity: b.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.25, 1] }) }}>
        <Lightning w={w * 0.3} h={h * 0.56} seed={23} branches={2} width={1.2} edge={tone} />
      </Animated.View>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: w, height: h, backgroundColor: tone, opacity: lit.current.interpolate({ inputRange: [0, 1], outputRange: [0, 0.07], extrapolate: "clamp" }) }} />
    </>
  );
}

// The theme's backdrop over the glow: a few quiet marks that fade out downwards. Same places every time. When the
// moving part draws a piece itself (the swaying rays, the ribbons, the mist), it's left out here.
export function Backdrop({ kind, w, h, tone, moving }) {
  if (!kind || kind === "glow") return null;
  // A fixed pseudo-random number for mark k, value j.
  const rnd = (k, j) => { const x = Math.sin(k * 12.9898 + j * 78.233 + kind.length) * 43758.5453; return x - Math.floor(x); };
  const fade = (y) => Math.max(0, 1 - y / h);
  const cx = w / 2;
  if (kind === "grid") {
    const step = 28;
    const lines = [];
    for (let x = step / 2; x < w; x += step) lines.push(<Line key={`v${x}`} x1={x} y1={0} x2={x} y2={h * 0.8} stroke={tone} strokeOpacity={0.07} strokeWidth={1} />);
    for (let y = step; y < h * 0.8; y += step) lines.push(<Line key={`h${y}`} x1={0} y1={y} x2={w} y2={y} stroke={tone} strokeOpacity={0.09 * fade(y)} strokeWidth={1} />);
    return <G>{lines}</G>;
  }
  if (kind === "shadows") return <ShadowFloor w={w} h={h} tone={tone} moving={moving} rnd={rnd} />;
  if (kind === "ink") return <Ink w={w} h={h} tone={tone} moving={moving} />;
  if (kind === "rays") {
    if (moving) return null;
    return (
      <G>
        {Array.from({ length: 13 }, (_, k) => {
          const a = Math.PI * (0.12 + (k / 12) * 0.76);
          return <Line key={k} x1={cx} y1={-20} x2={cx + Math.cos(a) * h * 1.4} y2={-20 + Math.sin(a) * h * 1.4} stroke={tone} strokeOpacity={k % 2 ? 0.035 : 0.065} strokeWidth={k % 3 ? 1 : 1.5} />;
        })}
      </G>
    );
  }
  if (kind === "snow") return <SnowLamp w={w} h={h} tone={tone} moving={moving} />;
  if (kind === "storm") return <StormDeck w={w} h={h} tone={tone} moving={moving} rnd={rnd} />;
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

// Storm, still part: the cloud deck as a slightly lighter mass at the top (its underside a touch lighter, as if the
// city lights it from below); with Reduce motion, rain streaks standing still.
function StormDeck({ w, h, tone, moving, rnd }) {
  const sky = useId("ss");
  const lobe = useId("sd");
  return (
    <G>
      <Defs>
        <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0C1320" stopOpacity="0.9" />
          <Stop offset="0.6" stopColor="#070B13" stopOpacity="0.3" />
          <Stop offset="1" stopColor="#070B13" stopOpacity="0" />
        </LinearGradient>
        <RadialGradient id={lobe} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#1A2335" stopOpacity="1" />
          <Stop offset="0.5" stopColor="#151D2D" stopOpacity="0.7" />
          <Stop offset="1" stopColor="#151D2D" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${sky})`} />
      {cloudLobes(w, h).map(([cx, cy, rx, ry, band], k) => <Ellipse key={k} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${lobe})`} fillOpacity={band >= 2 ? 0.75 : 0.95} />)}
      {moving ? null : Array.from({ length: 22 }, (_, k) => { const x = rnd(k, 4) * w; const y = h * (0.2 + rnd(k, 5) * 0.6); const l = 10 + rnd(k, 6) * 16; return <Line key={`r${k}`} x1={x} y1={y} x2={x - l * 0.27} y2={y + l} stroke={tone} strokeOpacity={0.1 + rnd(k, 7) * 0.12} strokeWidth={1} />; })}
    </G>
  );
}

// Shadow Monarch, still part: nothing but a little soft dark low down (the shadow rises from there in Shadows);
// with Reduce motion a few soft clouds of it stand still instead.
function ShadowFloor({ w, h, tone, moving, rnd }) {
  const id = useId("sf");
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={tone} stopOpacity="0.5" />
          <Stop offset="1" stopColor={tone} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      {[0.2, 0.75].map((x, k) => <Ellipse key={k} cx={w * x} cy={h * 0.8} rx={w * 0.55} ry={h * 0.1} fill={`url(#${id})`} />)}
      {moving ? null : Array.from({ length: 5 }, (_, k) => <Ellipse key={`s${k}`} cx={rnd(k, 1) * w} cy={h * (0.3 + rnd(k, 2) * 0.45)} rx={h * 0.16} ry={h * 0.22} fill={`url(#${id})`} />)}
    </G>
  );
}

// Sumi: three ridges of mountains in ink wash, the far ones lighter (more water, more mist), each fading into the
// dark below; mist between them (it drifts in Mist; drawn still here with Reduce motion); one small red seal.
const ridgePath = (w, base, amp, seed) => {
  // A few steep peaks (the highest wins where they overlap), a low floor between them, a little brush wobble.
  let x0 = Math.sin(seed * 12.9898) * 43758.5453;
  const r = () => { x0 = Math.sin(x0) * 10000; return x0 - Math.floor(x0); };
  const peaks = Array.from({ length: 4 + Math.floor(r() * 3) }, () => ({ x: r() * w * 1.1 - w * 0.05, a: amp * (0.4 + r() * 0.6), s: w * (0.09 + r() * 0.15) }));
  const step = Math.max(3, w / 90);
  let d = `M0 ${(base + amp).toFixed(1)}`;
  for (let x = 0; x <= w + step / 2; x += step) {
    let y = amp * 0.1;
    for (const p of peaks) { const t = 1 - Math.abs(x - p.x) / p.s; if (t > 0) y = Math.max(y, p.a * t ** 1.3); }
    y += amp * (0.035 * Math.sin(x * 0.13 + seed) + 0.02 * Math.sin(x * 0.41 + seed * 3));
    d += ` L${Math.min(x, w).toFixed(1)} ${(base - y).toFixed(1)}`;
  }
  return `${d} L${w} ${(base + amp).toFixed(1)} Z`;
};
function Ink({ w, h, tone, moving }) {
  const { color } = useTheme();
  const ids = [useId("ik"), useId("ik"), useId("ik")];
  // [foot, height, seed, ink]: the far range is tallest and lightest (most mist), the near one low and dark.
  const layers = [[0.36, 0.22, 1.3, 0.15], [0.45, 0.15, 2.7, 0.095], [0.54, 0.1, 4.1, 0.055]];
  const seal = Math.max(12, Math.min(20, h * 0.04));
  return (
    <G>
      <Defs>
        {layers.map(([, , , t], k) => (
          <LinearGradient key={k} id={ids[k]} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={mixHex(color.bg, tone, t)} stopOpacity="1" />
            <Stop offset="1" stopColor={color.bg} stopOpacity="1" />
          </LinearGradient>
        ))}
      </Defs>
      {layers.map(([base, amp, seed], k) => <Path key={k} d={ridgePath(w, h * base, h * amp, seed)} fill={`url(#${ids[k]})`} />)}
      {moving ? null : MIST.map(([y, o], k) => <Ellipse key={`m${k}`} cx={w / 2} cy={h * y} rx={w * 0.8} ry={h * 0.05} fill={tone} fillOpacity={o * 0.6} />)}
      <G transform={`translate(${w - seal * 2.2} ${h * 0.17}) rotate(-4)`}>
        <Rect x={0} y={0} width={seal} height={seal} fill="#C8553A" fillOpacity={0.85} />
        <SvgText x={seal / 2} y={seal * 0.78} fontSize={seal * 0.7} fontWeight="700" fill="#F3ECE0" fillOpacity={0.9} textAnchor="middle">墨</SvgText>
      </G>
    </G>
  );
}
const mixHex = (a, b, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16) || 0);
  const x = p(a);
  const y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};

// Small letter-spaced label ("SYSTEM", "GOALS").
export function Label({ children, style, tone }) {
  const { color, font } = useTheme();
  return <Text style={[{ fontFamily: font.bold, fontSize: 11, letterSpacing: 3, color: tone ?? color.muted }, style]}>{children}</Text>;
}

// The main action button: dark fill, light edge, lit top (same as Sealed's hold button).
// The main button. Each skin gives it its own design (`button` in SKINS): colours of the fill, edge and label, and a
// glow in the skin's light that lights up while you press it (Sumi: flat ink with a small red seal, no glow).
// The one switch of the app, in the skin's colours. The phone's round one was white on white when it was on, and the
// website drew it green. SwitchBox = only the picture, for a row that is the switch itself; Switch = one you can tap,
// with the same props as React Native's own.
export function SwitchBox({ on }) {
  const { color } = useTheme();
  return (
    <View style={{ width: 46, height: 26, borderWidth: 1, borderColor: on ? color.accent : alpha(color.accent, 0.35), backgroundColor: on ? alpha(color.accent, 0.25) : "transparent", justifyContent: "center", paddingHorizontal: 3 }}>
      <View style={{ width: 18, height: 18, backgroundColor: on ? "#FFFFFF" : color.muted, alignSelf: on ? "flex-end" : "flex-start" }} />
    </View>
  );
}
export function Switch({ value, onValueChange, disabled, accessibilityLabel }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={accessibilityLabel} accessibilityState={{ checked: !!value, disabled: !!disabled }} disabled={disabled} onPress={() => onValueChange?.(!value)} hitSlop={8}
      style={{ minHeight: 44, minWidth: 54, alignItems: "flex-end", justifyContent: "center", opacity: disabled ? 0.5 : 1 }}>
      <SwitchBox on={!!value} />
    </Pressable>
  );
}

export function SysButton({ label, onPress, disabled, tone, style }) {
  const { color, font, shape = "chamfer", button: b } = useTheme();
  const [size, setSize] = useState(null);
  const [down, setDown] = useState(false);
  const btnId = useId("sb");
  const btnLine = size ? outline(shape === "double" ? "chamfer" : shape, size.width, size.height, 10, 0.5) : null;
  const edge = tone ?? b?.edge ?? color.frame;
  const glow = tone ? null : b ? b.glow : color.accent;
  const [top, bottom] = b?.fill ?? [color.btnTop, color.btnBottom];
  const lit = down && !disabled;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} onLayout={(e) => setSize(e.nativeEvent.layout)}
      onPressIn={() => setDown(true)} onPressOut={() => setDown(false)}
      style={({ pressed }) => [{ minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.98 : 1 }],
        ...(glow ? { shadowColor: glow, shadowOpacity: lit ? 0.85 : 0.3, shadowRadius: lit ? 14 : 6, shadowOffset: { width: 0, height: 0 } } : null) }, style]}>
      {size ? (
        <Svg pointerEvents="none" width={size.width} height={size.height} style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <LinearGradient id={btnId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lit && glow ? glow : top} stopOpacity={lit && glow ? 0.55 : 1} />
              <Stop offset="1" stopColor={bottom} />
            </LinearGradient>
          </Defs>
          <Polygon points={btnLine.pts} fill={`url(#${btnId})`} stroke={edge} strokeOpacity={lit ? 1 : b ? 0.85 : 0.7} strokeWidth={lit ? 1.5 : 1} />
          {b?.flat ? null : <Path d={`M${btnLine.from} 1.5 H${size.width - 2}`} stroke="#FFFFFF" strokeOpacity={lit ? 0.6 : 0.35} strokeWidth={1} />}
          {b?.seal ? <Rect x={size.width - 22} y={size.height / 2 - 6} width={12} height={12} fill={b.seal} fillOpacity={0.9} transform={`rotate(-5 ${size.width - 16} ${size.height / 2})`} /> : null}
        </Svg>
      ) : null}
      <Text style={{ fontFamily: font.bold, fontSize: 14, letterSpacing: 3, color: tone ? "#FFFFFF" : b?.label ?? "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
}
