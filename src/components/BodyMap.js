// Body map: a faceted front and back figure with 35 real muscles. Each fills with this week's training load,
// or (mode "rest") shows how recovered it is. Lit from the top left since Jan 1 (from Edward's reels: a body that
// stands in light instead of a flat drawing): every muscle runs from light to shade, has a bright upper edge, and the
// whole figure a faint glow. BodyMap = front and back side by side; BodyStage = one figure on a turntable.
// Shapes are the left half (viewer's left) in a 120 × 206 box per figure, mirrored for the right half.
import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, Text, View } from "react-native";
import Svg, { ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { level, recoveryState } from "../game/muscles";
import { tapFeel } from "../lib/haptics";
import { nativeDriver, useStill } from "./sys";
import { mix, useTheme } from "../theme";
import { t } from "../i18n";

const HEAD = [60,3, 68,6, 71.5,16, 68,26, 60,30, 52,26, 48.5,16, 52,6];
// [muscle or "base", flat points x,y,…, centred (not mirrored)]. 35 real muscles over the two views.
const FRONT = [
  ["base", [54,29, 66,29, 67.5,38, 52.5,38], true],
  ["neck", [52.8,31, 56,30.5, 58.5,38.5, 53,38]],
  ["upperTraps", [52.5,37, 43,41.5, 49,43, 55.5,40]],
  ["frontDelt", [42.5,42, 38,43, 33.5,52, 32.5,61, 34.5,62, 38.5,55.5, 41.5,48]],
  ["sideDelt", [38,43, 35,44, 30.5,50, 29.5,60, 32.5,61, 33.5,52]],
  ["upperChest", [49.5,43.5, 59.6,43, 59.6,51, 50,51.5, 41,51.5, 42.5,48.5]],
  ["lowerChest", [41,51.5, 50,51.5, 59.6,51, 59.6,60.5, 53,63.5, 44.5,62, 39.5,56]],
  ["biceps", [29.5,61.5, 35,63.5, 37.5,72, 35.5,80, 31,80, 29,71, 28.5,66]],
  ["brachialis", [27.5,72.5, 29,71, 31,80, 35.5,80, 35.5,83.5, 29.5,83.5]],
  ["forearmFlexors", [28,85, 35,85, 35.5,94, 32.5,107, 27,107, 25,96]],
  ["base", [27,108.5, 32.5,108.5, 33.5,117, 29.5,122, 25,116]],
  ["serratus", [44,63.5, 51,65, 50.5,71, 42.8,73]],
  ["obliques", [42.8,73, 50.5,71, 51.5,82, 53.5,95.5, 48,98.5, 44.5,88]],
  ["upperAbs", [52.5,64.5, 59.6,62.5, 59.6,79, 52.2,79]],
  ["lowerAbs", [52.2,79, 59.6,79, 59.6,97, 54,95.5, 52,82]],
  ["hipFlexors", [48,100, 53.5,98, 55,104, 52,111, 50,104]],
  ["base", [53.5,98, 59.6,99, 59.6,112, 57.5,116, 52,111, 55,104]],
  ["vastusLateralis", [44,99.5, 46.5,101, 46.5,120, 48.5,141, 47,149.5, 42.5,137, 41.5,117]],
  ["rectusFemoris", [46.5,101, 50,104, 52,111, 52,122, 51,140, 48.5,141, 46.5,120]],
  ["adductors", [52,111, 57.5,116, 56.8,130, 52,122]],
  ["vastusMedialis", [52,122, 56.8,130, 56.5,139, 53.5,149.5, 49.5,149, 48.5,141, 51,140]],
  ["base", [47,151, 53.5,151, 54,157.5, 47,157.5]],
  ["tibialis", [45.5,159, 49.5,159, 50,176, 48.5,192, 45,175]],
  ["gastrocnemius", [49.5,159, 54,159, 54.5,174, 52.5,192, 48.5,192, 50,176]],
  ["base", [47.5,193.5, 53,193.5, 55.5,201, 45,201]],
];
const BACK = [
  ["base", [55,29, 65,29, 65.5,35, 54.5,35], true],
  ["upperTraps", [54.5,35, 43,41.5, 48.5,45, 59.6,44, 59.6,35]],
  ["midTraps", [48.5,45, 59.6,44, 59.6,55, 54,51]],
  ["lowerTraps", [54,51, 59.6,55, 59.6,66, 56,58]],
  ["rearDelt", [42.5,42, 38,43, 33.5,52, 32.5,61, 34.5,62, 39.5,54.5, 47,46.5]],
  ["sideDelt", [38,43, 35,44, 30.5,50, 29.5,60, 32.5,61, 33.5,52]],
  ["rotatorCuff", [47,46.5, 49.5,53, 48,61, 41.5,62, 40.5,57]],
  ["rhomboids", [48.5,45.5, 54,51, 56,58, 53,62, 48,61, 49.5,53]],
  ["lats", [41.5,62, 48,61, 53,62, 56,58, 59.6,67, 59.6,84, 53,87.5, 46,82, 42,70]],
  ["tricepsLateral", [29.5,61.5, 32.5,62.5, 32,83.5, 29.5,83.5, 27.5,72.5]],
  ["tricepsLong", [32.5,62.5, 35,63, 38,72, 35.5,83.5, 32,83.5]],
  ["forearmExtensors", [28,85, 35,85, 35.5,94, 32.5,107, 27,107, 25,96]],
  ["base", [27,108.5, 32.5,108.5, 33.5,117, 29.5,122, 25,116]],
  ["lowerBack", [53.5,88.5, 59.6,85.5, 59.6,99, 53,99, 47,96, 46.5,86]],
  ["gluteMed", [44.5,99.5, 52,99, 49,104.5, 43.5,107]],
  ["gluteMax", [49,104.5, 52,99, 59.6,100.5, 59.6,114, 53,119, 46,116, 43.5,107]],
  ["hamstringOuter", [43.5,117.5, 50,120, 50,149.5, 47,149.5, 43,137]],
  ["hamstringInner", [50,120, 52.5,121, 58,119, 56.5,140, 53.5,149.5, 50,149.5]],
  ["base", [47,151, 53.5,151, 54,157, 47,157]],
  ["gastrocnemius", [45,158.5, 54.5,158.5, 56,171, 53,178, 47.5,178, 44,172]],
  ["soleus", [44,172, 47.5,178, 53,178, 56,171, 53,191, 48,191]],
  ["base", [47.5,193, 53,193, 54.5,201, 46,201]],
];

// The body in your skin's colour (it used to stay blue in every skin): the lines, the parts without a muscle, and
// steps = untrained, then four steps up to a full week. rest = recovery: fresh, recovering, tired. The System's own
// blues were picked by hand; a skin mixes them from its background and accent.
const REST = { recovering: "#8C6A3C", tired: "#F6B45A" };
const SYSTEM = { line: "#070D1B", base: "#1B2849", steps: ["#1C2A4D", "#22406E", "#3D6DB0", "#6FA8EE", "#CFE4FF"], rest: { fresh: "#22406E", ...REST } };
const cache = {};
export function useBodyTones() {
  const { color, skinId } = useTheme();
  if (!skinId || skinId === "system") return SYSTEM;
  return (cache[skinId] ??= {
    line: mix(color.bg, color.accent, 0.05), base: mix(color.bg, color.accent, 0.17),
    steps: [...[0.19, 0.34, 0.58, 0.84].map((f) => mix(color.bg, color.accent, f)), color.hi],
    rest: { fresh: mix(color.bg, color.accent, 0.34), ...REST },
  });
}
export const stepColor = (v, tones) => tones.steps[v <= 0 ? 0 : v < 0.34 ? 1 : v < 0.67 ? 2 : v < 1 ? 3 : 4];
export const restColor = (v, tones) => tones.rest[recoveryState(v ?? 0)];

const stepOf = (v) => (v <= 0 ? 0 : v < 0.34 ? 1 : v < 0.67 ? 2 : v < 1 ? 3 : 4);

const pairs = (flat) => {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
};
const pts = (p) => p.map(([x, y]) => `${x},${y}`).join(" ");
const mirror = (p) => p.map(([x, y]) => [120 - x, y]);

function shapes(regions) {
  const out = [];
  regions.forEach(([m, flat, centred], i) => {
    const p = pairs(flat);
    (centred ? [p] : [p, mirror(p)]).forEach((q, k) => out.push({ key: `${i}-${k}`, m, points: pts(q) }));
  });
  return out;
}
const HEAD_PTS = pts(pairs(HEAD));
const SIDES = { front: shapes(FRONT), back: shapes(BACK) };
// A whole figure as one path: for its glow and for the water in it.
const WHOLE = Object.fromEntries(Object.entries(SIDES).map(([k, list]) => [k, [HEAD_PTS, ...list.map((x) => x.points)].map((x) => `M${x.split(" ").join("L")}Z`).join("")]));
const WATER = "#5CCBF2"; // a shade greener than the training blue, so the two don't mix up

// One light for everything: each colour runs from its light side (top left) to its shade (bottom right).
function BodyDefs({ id, tones }) {
  const all = { base: tones.base, s0: tones.steps[0], s1: tones.steps[1], s2: tones.steps[2], s3: tones.steps[3], s4: tones.steps[4], rfresh: tones.rest.fresh, rrecovering: tones.rest.recovering, rtired: tones.rest.tired };
  return (
    <Defs>
      {Object.entries(all).map(([k, c]) => (
        <LinearGradient key={k} id={`${id}${k}`} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor={mix(c, "#FFFFFF", k === "s4" ? 0.55 : 0.2)} />
          <Stop offset="0.5" stopColor={c} />
          <Stop offset="1" stopColor={mix(c, "#000000", k === "s4" ? 0.2 : 0.34)} />
        </LinearGradient>
      ))}
      <LinearGradient id={`${id}rim`} x1="0" y1="0" x2="0.75" y2="0.9">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
        <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
      </LinearGradient>
    </Defs>
  );
}

const HALO = [[10, 0.04], [6, 0.07], [3, 0.16]];
// One side, drawn in its own 120 × 206 box. load / fatigue decide the colour of a muscle.
const Figure = memo(function Figure({ side, id, tones, load, mode, fatigue, onMuscle, selected, glow }) {
  const keyOf = (m) => (m === "base" ? "base" : mode === "rest" ? `r${recoveryState(fatigue?.[m] ?? 0)}` : `s${stepOf(level(load?.[m]))}`);
  const list = SIDES[side];
  // Muscles that had a full week shine.
  const full = mode === "rest" ? [] : list.filter((s) => keyOf(s.m) === "s4");
  return (
    <>
      {HALO.map(([w, o]) => <Path key={w} d={WHOLE[side]} fill="none" stroke={glow} strokeOpacity={o} strokeWidth={w} strokeLinejoin="round" />)}
      <Polygon points={HEAD_PTS} fill={`url(#${id}base)`} stroke={tones.line} strokeWidth={1.1} strokeLinejoin="round" />
      <Polygon points={HEAD_PTS} fill="none" stroke={`url(#${id}rim)`} strokeWidth={0.8} strokeLinejoin="round" />
      {list.map((s) => (
        <Polygon key={s.key} points={s.points} strokeLinejoin="round" fill={`url(#${id}${keyOf(s.m)})`}
          stroke={tones.line} strokeWidth={1.1} onPress={onMuscle && s.m !== "base" ? () => onMuscle(s.m) : undefined} />
      ))}
      {full.length ? [[5, 0.14], [2.4, 0.26]].map(([w, o]) => <G key={w}>{full.map((s) => <Polygon key={s.key} points={s.points} fill="none" stroke={tones.steps[4]} strokeOpacity={o} strokeWidth={w} strokeLinejoin="round" pointerEvents="none" />)}</G>) : null}
      {/* The edge the light catches. */}
      {list.map((s) => <Polygon key={`r${s.key}`} points={s.points} fill="none" stroke={`url(#${id}rim)`} strokeOpacity={s.m === "base" ? 0.5 : 1} strokeWidth={0.7} strokeLinejoin="round" pointerEvents="none" />)}
      {side === "front" ? [72, 80, 88].map((y) => <Line key={y} x1={52.5} y1={y} x2={67.5} y2={y} stroke={tones.line} strokeWidth={1} />) : null}
      {selected ? list.filter((s) => s.m === selected).map((s) => <Polygon key={`x${s.key}`} points={s.points} fill="none" stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" pointerEvents="none" />) : null}
    </>
  );
});

// The muscles you just trained, beating softly.
function usePulse(on) {
  const still = useStill();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return undefined;
    if (still) { pulse.setValue(1); return undefined; }
    pulse.setValue(0);
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }),
      Animated.timing(pulse, { toValue: 0.25, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [on, pulse, still]);
  return pulse;
}
const Hits = ({ side, hit }) => SIDES[side].filter((s) => hit[s.m]).map((s) => <Polygon key={s.key} points={s.points} fill="rgba(234,244,255,0.35)" stroke="#FFFFFF" strokeWidth={1.2} strokeLinejoin="round" />);
const useSvgId = (p) => `${p}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

// Front and back side by side.
// load: { muscle: n } for the week. hit: muscles to pulse (just trained).
// mode "rest" colours by fatigue instead ({ muscle: 0–2 } in fatigue). onMuscle: tap a muscle.
// water (0–1): how far today's water has filled the body, drawn as a rising blue level.
export default function BodyMap({ load = {}, hit = null, width = 300, mode = "week", fatigue = {}, onMuscle, selected, water = 0 }) {
  const { color } = useTheme();
  const tones = useBodyTones();
  const id = useSvgId("bm");
  const clipId = useSvgId("wl");
  const waterY = 206 * (1 - Math.max(0, Math.min(1, water)));
  const height = Math.round((width * 206) / 240);
  const pulse = usePulse(!!hit);
  const part = { id, tones, load, mode, fatigue, onMuscle, selected, glow: color.accent };
  return (
    <View style={{ width, height }} accessibilityRole="image">
      <Svg width={width} height={height} viewBox="0 0 240 206">
        <BodyDefs id={id} tones={tones} />
        <Figure side="front" {...part} />
        <G transform="translate(120 0)"><Figure side="back" {...part} /></G>
        {water > 0 ? (
          <>
            <Defs><ClipPath id={clipId}><Rect x={0} y={waterY} width={240} height={206 - waterY} /></ClipPath></Defs>
            <G clipPath={`url(#${clipId})`} pointerEvents="none">
              <Path d={WHOLE.front} fill={WATER} fillOpacity={0.32} />
              <G transform="translate(120 0)"><Path d={WHOLE.back} fill={WATER} fillOpacity={0.32} /></G>
            </G>
          </>
        ) : null}
      </Svg>
      {hit ? (
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: pulse }}>
          <Svg width={width} height={height} viewBox="0 0 240 206"><Hits side="front" hit={hit} /><G transform="translate(120 0)"><Hits side="back" hit={hit} /></G></Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

// ---- One figure on a turntable ----

const TICKS = Array.from({ length: 72 }, (_, i) => { const a = (i * 5 * Math.PI) / 180; const l = i % 6 ? 1.055 : 1.11; return `M${(52 * Math.cos(a)).toFixed(2)} ${(12.5 * Math.sin(a)).toFixed(2)}L${(52 * l * Math.cos(a)).toFixed(2)} ${(12.5 * l * Math.sin(a)).toFixed(2)}`; }).join("");
// The lit plate under the feet: a pool of light, two rings and the marks of a dial.
const Plate = memo(function Plate({ k }) {
  const { color } = useTheme();
  const id = useSvgId("pl");
  return (
    <Svg width={132 * k} height={44 * k} viewBox="-66 -22 132 44">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color.hi} stopOpacity={0.55} /><Stop offset="0.4" stopColor={color.accent} stopOpacity={0.24} /><Stop offset="1" stopColor={color.accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={0} cy={0} rx={64} ry={17} fill={`url(#${id})`} />
      <Ellipse cx={0} cy={0} rx={47} ry={11.3} fill="none" stroke={color.accent} strokeOpacity={0.55} strokeWidth={0.9} />
      <Path d={TICKS} stroke={color.accent} strokeOpacity={0.6} strokeWidth={0.7} />
      <Ellipse cx={0} cy={0} rx={60} ry={14.6} fill="none" stroke={color.accent} strokeOpacity={0.24} strokeWidth={0.7} />
    </Svg>
  );
});

// The water in the figure: it rises when you drink, with its brightest part at the surface.
const Water = memo(function Water({ side, k, water }) {
  const id = useSvgId("wa");
  const H = 206 * k;
  const still = useStill();
  const [up] = useState(() => new Animated.Value(water));
  useEffect(() => {
    if (still) { up.setValue(water); return; }
    Animated.timing(up, { toValue: water, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [up, water, still]);
  const top = 206 * (1 - water);
  const range = (a, b) => up.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: 120 * k, height: H, overflow: "hidden", transform: [{ translateY: range(H, 0) }] }}>
      <Animated.View style={{ transform: [{ translateY: range(-H, 0) }] }}>
        <Svg width={120 * k} height={H} viewBox="0 0 120 206">
          <Defs><LinearGradient id={id} x1={0} y1={top} x2={0} y2={Math.min(206, top + 30)} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={mix(WATER, "#FFFFFF", 0.45)} stopOpacity={0.62} /><Stop offset="0.12" stopColor={WATER} stopOpacity={0.46} /><Stop offset="1" stopColor={WATER} stopOpacity={0.3} /></LinearGradient></Defs>
          <Path d={WHOLE[side]} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
});

// Turning: p runs from 0 (front) to 1 (back). Halfway the figure is as narrow as a body from the side, and the other
// side takes over. Drag it either way, or let it turn by itself every few seconds (auto). Reduce motion: it only
// turns when you ask, at once.
const TURN_EVERY = 6500;
function useTurn(auto, first, onPress, still) {
  const [p] = useState(() => new Animated.Value(first));
  const [side, setSide] = useState(first);
  const st = useRef({ side: first, from: first, touched: 0, still });
  useEffect(() => { st.current.still = still; }, [still]);
  const [turn] = useState(() => (to, ms = 950) => {
    st.current.side = to;
    setSide(to);
    if (st.current.still) { p.stopAnimation(); p.setValue(to); return; }
    Animated.timing(p, { toValue: to, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: nativeDriver }).start();
  });
  useEffect(() => {
    if (!auto) return undefined;
    const id = setInterval(() => { if (Date.now() - st.current.touched > 9000) turn(st.current.side ? 0 : 1); }, TURN_EVERY);
    return () => clearInterval(id);
  }, [auto, turn]);
  // A tap is the caller's (onPress: the card around it would otherwise keep the touch for itself); sideways = turn; up
  // or down stays with the page.
  const tap = useRef(onPress);
  useEffect(() => { tap.current = onPress; });
  const [pan] = useState(() => {
    const sideways = (g) => Math.abs(g.dx) > 7 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3;
    const begin = () => { st.current.drag = true; st.current.touched = Date.now(); st.current.from = st.current.side; p.stopAnimation(); };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !!tap.current,
      onMoveShouldSetPanResponder: (e, g) => sideways(g),
      onPanResponderGrant: (e, g) => { st.current.drag = false; if (sideways(g)) begin(); },
      onPanResponderMove: (e, g) => {
        if (!st.current.drag && sideways(g)) begin();
        if (!st.current.drag || st.current.still) return;
        const d = Math.min(1, Math.abs(g.dx) / 170);
        p.setValue(st.current.from ? 1 - d : d);
      },
      onPanResponderTerminationRequest: () => !st.current.drag,
      onPanResponderRelease: (e, g) => {
        if (!st.current.drag) { if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) tap.current?.(); return; }
        st.current.drag = false; st.current.touched = Date.now();
        turn(Math.abs(g.dx) > 55 || Math.abs(g.vx) > 0.45 ? 1 - st.current.from : st.current.from, 420);
      },
      onPanResponderTerminate: () => { if (st.current.drag) { st.current.drag = false; turn(st.current.from, 300); } },
    });
  });
  const [touch] = useState(() => () => { st.current.touched = Date.now(); });
  return { p, side, turn, touch, pan };
}

// size = the height of the figure. hit: what you just trained (it starts on the side with the most of it, and turns
// when the other side has some too). onPress: a tap on it (a drag turns it).
export function BodyStage({ size = 300, load = {}, hit = null, mode = "week", fatigue = {}, onMuscle, selected, water = 0, auto = true, label, onPress }) {
  const { color, font } = useTheme();
  const tones = useBodyTones();
  const still = useStill();
  const k = size / 206;
  const id = useSvgId("bs");
  const on = useMemo(() => { const n = (s) => (hit ? SIDES[s].filter((x) => hit[x.m]).length : 0); return { front: n("front"), back: n("back") }; }, [hit]);
  const both = !hit || (on.front && on.back);
  const { p, side, turn, touch, pan } = useTurn(auto && !still && !!both, hit && on.back > on.front ? 1 : 0, onPress, still);
  // A muscle picked in the list that's on the other side: turn to it.
  useEffect(() => {
    if (!selected || SIDES[side ? "back" : "front"].some((x) => x.m === selected)) return undefined;
    const id = requestAnimationFrame(() => turn(side ? 0 : 1));
    return () => cancelAnimationFrame(id);
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const pulse = usePulse(!!hit);
  const W = 120 * k;
  const part = { id, tones, load, mode, fatigue, selected, glow: color.accent };
  // From full width to the width of a body seen from the side.
  const face = (i) => (i ? { scaleX: p.interpolate({ inputRange: [0, 0.5, 0.75, 1], outputRange: [0.38, 0.38, 0.76, 1] }), opacity: p.interpolate({ inputRange: [0, 0.48, 0.52, 1], outputRange: [0, 0, 1, 1] }) }
    : { scaleX: p.interpolate({ inputRange: [0, 0.25, 0.5, 1], outputRange: [1, 0.76, 0.38, 0.38] }), opacity: p.interpolate({ inputRange: [0, 0.48, 0.52, 1], outputRange: [1, 1, 0, 0] }) });
  return (
    <View accessible={!onMuscle} accessibilityRole="image" accessibilityLabel={label} style={{ width: 132 * k, height: size + 8 * k + 30 }} {...pan.panHandlers}>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 178 * k }}><Plate k={k} /></View>
      {["front", "back"].map((s, i) => {
        const f = face(i);
        return (
          <Animated.View key={s} pointerEvents={side === i ? "auto" : "none"} style={{ position: "absolute", left: 6 * k, top: 0, width: W, height: size, opacity: f.opacity, transform: [{ scaleX: f.scaleX }] }}>
            <Svg width={W} height={size} viewBox="0 0 120 206">
              <BodyDefs id={id + s} tones={tones} />
              <Figure side={s} {...part} id={id + s} onMuscle={onMuscle} />
            </Svg>
            {water > 0 ? <Water side={s} k={k} water={Math.min(1, water)} /> : null}
            {hit && on[s] ? <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: pulse }}><Svg width={W} height={size} viewBox="0 0 120 206"><Hits side={s} hit={hit} /></Svg></Animated.View> : null}
          </Animated.View>
        );
      })}
      {/* Which side you're looking at; tap it (or drag the figure) to turn. */}
      <Pressable accessibilityRole="button" accessibilityLabel={t.body.turn} onPress={() => { tapFeel(); touch(); turn(side ? 0 : 1); }} hitSlop={{ left: 24, right: 24, bottom: 8 }}
        style={({ pressed }) => ({ position: "absolute", left: 0, right: 0, top: 202 * k + 12 * k, height: 30, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, opacity: pressed ? 0.6 : 1 })}>
        <Svg width={13} height={13} viewBox="0 0 24 24"><Path d="M4.5 9.5A8.2 8.2 0 0 1 19 7.4M19.5 14.5A8.2 8.2 0 0 1 5 16.6M19.6 3.4v4.4h-4.4M4.4 20.6v-4.4h4.4" fill="none" stroke={color.muted} strokeWidth={2} /></Svg>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{side ? t.body.sideBack : t.body.sideFront}</Text>
      </Pressable>
    </View>
  );
}
