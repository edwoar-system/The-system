// The glass in "What did you drink?" (Jan 1, from a reel where water is poured into a drawn glass and the number runs
// up): what you drank today, one layer per drink in the order you drank it, up to the mark where you have enough.
// A new drink is poured in from above. The level, the waves and the stream only move with transforms, so the phone
// draws them by itself. Reduce motion: the level is simply there.
import { memo, useEffect, useId, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { nativeDriver, useStill } from "./sys";
import { alpha, mix, useTheme } from "../theme";

const MARK = 0.88; // where on the glass the day's goal is
const RIM = 7; // the opening, seen a little from above
const BASE = 9; // the thick bottom
const DROP = 18; // how far above the rim a drink starts to fall

export const levelOf = (n, goal) => (!goal || !n ? 0 : n <= goal ? (MARK * n) / goal : Math.min(0.96, MARK + 0.02 * (n - goal)));

// The liquid: each glass its own share of the height, with a soft edge where one drink lies on another. Above the top
// it goes on in the colour of the last drink, so the level can move without the drawing changing.
const Liquid = memo(function Liquid({ tones, level, w, h }) {
  const id = `liq${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const each = tones.length ? level / tones.length : 0;
  const stops = [];
  tones.forEach((c, i) => {
    const from = each * i;
    const last = i === tones.length - 1;
    if (!i || tones[i - 1] !== c) stops.push([i ? from + 0.012 : 0, c]);
    if (last || tones[i + 1] !== c) stops.push([last ? 1 : from + each - 0.012, c]);
  });
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">{stops.map(([o, c], i) => <Stop key={i} offset={Math.max(0, Math.min(1, o))} stopColor={c} />)}</LinearGradient>
        {/* Darker at the walls, a light from the left. */}
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000000" stopOpacity="0.34" /><Stop offset="0.24" stopColor="#FFFFFF" stopOpacity="0.16" /><Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" /><Stop offset="1" stopColor="#000000" stopOpacity="0.36" />
        </LinearGradient>
      </Defs>
      {tones.length ? <><Rect width={w} height={h} fill={`url(#${id})`} /><Rect width={w} height={h} fill={`url(#${id}s)`} /></> : null}
    </Svg>
  );
});

// Two waves on top of the liquid, sliding past each other.
const wavePath = (w, a, h) => { const q = w / 4; let d = `M0 ${a}`; for (let i = 0; i < 4; i++) d += `q${q / 2} ${i % 2 ? a : -a} ${q} 0`; return `${d}V${h}H0z`; };
function Wave({ w, tone, speed, back = false }) {
  const still = useStill();
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return undefined;
    const a = Animated.loop(Animated.timing(x, { toValue: 1, duration: speed, easing: Easing.linear, useNativeDriver: nativeDriver }));
    a.start();
    return () => a.stop();
  }, [x, speed, still]);
  const a = 3;
  // Two lengths wide, so sliding one length along ends where it began.
  return (
    <Animated.View style={{ position: "absolute", left: 0, top: 0, width: w * 2, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: back ? [-w, 0] : [0, -w] }) }] }}>
      <Svg width={w * 2} height={9}><Path d={wavePath(w, a, 9)} fill={tone} /><G x={w}><Path d={wavePath(w, a, 9)} fill={tone} /></G></Svg>
    </Animated.View>
  );
}

// tones = the colour of every glass today, first to last. pour = { n, tone }: a new n lets that drink fall in.
export default function PourGlass({ tones, goal, pour, ground, w = 104, h = 148 }) {
  const { color } = useTheme();
  const still = useStill();
  const n = tones.length;
  const level = levelOf(n, goal);
  const full = n >= goal;
  const inner = h - BASE - RIM; // the height the liquid can take
  const [lev] = useState(() => new Animated.Value(0));
  const [rough] = useState(() => new Animated.Value(0.45)); // how high the waves go
  const [fall] = useState(() => new Animated.Value(0));
  const opened = useRef(false);

  useEffect(() => {
    if (still) { lev.setValue(level); return undefined; }
    const first = !opened.current;
    opened.current = true;
    const a = Animated.parallel([
      Animated.timing(lev, { toValue: level, duration: first ? 950 : 640, delay: first ? 160 : 90, easing: first ? Easing.out(Easing.cubic) : Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
      Animated.sequence([
        Animated.timing(rough, { toValue: 1.5, duration: 200, useNativeDriver: nativeDriver }),
        Animated.timing(rough, { toValue: 0.45, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }),
      ]),
    ]);
    a.start();
    return () => a.stop();
  }, [level, lev, rough, still]);

  const poured = pour?.n ?? 0;
  useEffect(() => {
    if (!poured || still) return undefined;
    fall.setValue(0);
    const a = Animated.sequence([
      Animated.timing(fall, { toValue: 1, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: nativeDriver }),
      Animated.delay(470),
      Animated.timing(fall, { toValue: 2, duration: 230, easing: Easing.in(Easing.quad), useNativeDriver: nativeDriver }),
    ]);
    a.start();
    return () => a.stop();
  }, [poured, fall, still]);

  const down = lev.interpolate({ inputRange: [0, 1], outputRange: [inner, 0] });
  const up = lev.interpolate({ inputRange: [0, 1], outputRange: [-inner, 0] });
  const top = tones[n - 1] ?? color.accent;
  const slope = w * 0.1; // the glass gets narrower towards the bottom
  const streamH = inner + RIM + DROP;
  const wall = alpha(color.text, 0.62);
  const edge = full ? color.accent : wall;
  const body = `M1.5 ${RIM}L${slope} ${h - 5}Q${slope + 0.6} ${h - 1} ${slope + 5} ${h - 1}H${w - slope - 5}Q${w - slope - 0.6} ${h - 1} ${w - slope} ${h - 5}L${w - 1.5} ${RIM}`;
  const wallX = (y, side) => { const k = (y - RIM) / (h - 5 - RIM); const x = 1.5 + (slope - 1.5) * k; return side ? w - x : x; };

  return (
    <View accessible={false} style={{ width: w, height: h }}>
      {/* What falls in, behind the liquid, so it ends at the surface. */}
      <View pointerEvents="none" style={{ position: "absolute", left: w / 2 - 8, top: -DROP, width: 16, height: streamH, overflow: "hidden" }}>
        {poured ? (
          <Animated.View style={{ transform: [{ translateY: fall.interpolate({ inputRange: [0, 1, 2], outputRange: [-streamH, 0, streamH] }) }] }}>
            <Svg width={16} height={streamH}>
              <Defs><LinearGradient id="stream" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="16"><Stop offset="0" stopColor={pour.tone} stopOpacity="0" /><Stop offset="1" stopColor={pour.tone} /></LinearGradient></Defs>
              <Path d={`M3.5 0Q4 ${streamH / 2} 5 ${streamH}H11Q12 ${streamH / 2} 12.5 0z`} fill="url(#stream)" />
              <Path d={`M6.1 14Q6.4 ${streamH / 2} 6.8 ${streamH}`} stroke={mix(pour.tone, "#FFFFFF", 0.5)} strokeOpacity={0.7} strokeWidth={1.4} fill="none" />
            </Svg>
          </Animated.View>
        ) : null}
      </View>

      <View pointerEvents="none" style={{ position: "absolute", left: 0, top: RIM, width: w, height: inner, overflow: "hidden" }}>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, width: w, height: inner, overflow: "hidden", transform: [{ translateY: down }] }}>
          <Animated.View style={{ transform: [{ translateY: up }] }}><Liquid tones={tones} level={level} w={w} h={inner} /></Animated.View>
        </Animated.View>
        {n ? (
          <Animated.View style={{ position: "absolute", left: 0, top: -6, width: w, height: 9, transform: [{ translateY: down }] }}>
            <Animated.View style={{ height: 9, transform: [{ scaleY: rough }] }}>
              <View style={{ opacity: 0.5 }}><Wave w={w} tone={mix(top, "#FFFFFF", 0.34)} speed={2900} back /></View>
              <Wave w={w} tone={mix(top, "#000000", 0.06)} speed={2100} />
            </Animated.View>
          </Animated.View>
        ) : null}
      </View>

      {/* The glass itself: what sticks out past its walls is covered in the colour of the sheet. */}
      <Svg pointerEvents="none" width={w + 12} height={h + 8} viewBox={`-6 -2 ${w + 12} ${h + 8}`} style={{ position: "absolute", left: -6, top: -2 }}>
        <Path d={`M-6 ${RIM}H1.5L${slope} ${h - 5}Q${slope + 0.6} ${h - 1} ${slope + 5} ${h - 1}H${w - slope - 5}Q${w - slope - 0.6} ${h - 1} ${w - slope} ${h - 5}L${w - 1.5} ${RIM}H${w + 6}V${h + 6}H-6z`} fill={ground} />
        {full ? [9, 5, 2.6].map((sw, i) => <Path key={sw} d={body} fill="none" stroke={color.accent} strokeOpacity={[0.06, 0.1, 0.18][i]} strokeWidth={sw} strokeLinejoin="round" />) : null}
        {/* The thick bottom, and the light along the walls. */}
        <Path d={`M${wallX(h - BASE, 0) + 1.2} ${h - BASE}H${wallX(h - BASE, 1) - 1.2}L${w - slope - 1} ${h - 5}Q${w - slope - 1.4} ${h - 2} ${w - slope - 5} ${h - 2}H${slope + 5}Q${slope + 1.4} ${h - 2} ${slope + 1} ${h - 5}z`} fill={alpha(color.text, 0.14)} />
        <Path d={`M${wallX(h - BASE, 0) + 6} ${h - 4.5}H${wallX(h - BASE, 1) - 18}`} stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1} />
        <Path d={`M8 ${RIM + 12}L${slope + 5.4} ${h - BASE - 12}`} stroke="#FFFFFF" strokeOpacity={0.34} strokeWidth={2.6} strokeLinecap="round" />
        <Path d={`M13.4 ${RIM + 18}L${slope + 9} ${h * 0.5}`} stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={1.4} strokeLinecap="round" />
        {/* One mark per glass, a longer one where you have enough. */}
        {Array.from({ length: goal }, (_, i) => {
          const y = RIM + inner * (1 - (MARK * (i + 1)) / goal);
          const last = i === goal - 1;
          const x = wallX(y, 1) - 1.5;
          return <Line key={i} x1={x} y1={y} x2={x - (last ? 15 : 6)} y2={y} stroke={last ? color.hi : color.text} strokeOpacity={last ? 0.95 : 0.5} strokeWidth={last ? 1.6 : 1} />;
        })}
        <Path d={body} fill="none" stroke={edge} strokeWidth={1.6} strokeLinejoin="round" />
        <Ellipse cx={w / 2} cy={RIM} rx={w / 2 - 1.5} ry={RIM - 1.6} fill={alpha("#FFFFFF", 0.03)} stroke={edge} strokeWidth={1.4} />
      </Svg>
    </View>
  );
}
