// Over the whole app (Dec 26): clearing every main quest plays your name style's light across the screen. The edges
// light up in its colour and its marks (sparks, petals, snow, smoke, gold dust) rise or fall over everything; Thunder
// strikes once. It plays over the quest-clear window. Off in Settings → Progress and effects.
// Reduce motion = only the edges light up and fade. Views + react-native-svg on the native driver (OTA-safe).
import { memo, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { fxLook, tintOf } from "../game/nameStyles";
import { onFx } from "../lib/fx";
import { clearIsOpen, onClearState } from "../lib/popup";
import { Lightning, MARK_OF, Mark } from "./shapes";
import { nativeDriver, useStill } from "./sys";
import { useTheme } from "../theme";

const D = nativeDriver;
const rnd = (k, j) => { const x = Math.sin(k * 91.7 + j * 271.3 + 3.1) * 43758.5453; return x - Math.floor(x); };
const RISES = { embers: true, motes: true, smoke: true, sparkles: true };
const COUNT = { smoke: 9, petals: 16, snow: 26, embers: 26, motes: 24, sparkles: 18 };
const DUR = { smoke: [2600, 700], petals: [3200, 900], snow: [2900, 800], embers: [2100, 700], motes: [2600, 800], sparkles: [2200, 700] };

export default function ScreenFx({ player }) {
  const { color } = useTheme();
  const still = useStill();
  const live = useRef(player);
  live.current = player;
  const [run, setRun] = useState(null);
  useEffect(() => {
    let timer = null;
    let waiting = false;
    const play = () => {
      waiting = false;
      const p = live.current;
      setRun({ key: Date.now(), ...fxLook(p?.nameEffect, tintOf(p), color.accent) });
    };
    // It plays together with the quest-clear window ("DAILY QUESTS COMPLETE"), over it: that window opens right after
    // the quest is saved (or ~1 s later for training counted by the day check). No window: it plays after a moment.
    const offFx = onFx((kind) => {
      if (kind !== "cleared") return;
      waiting = true;
      clearTimeout(timer);
      timer = setTimeout(play, clearIsOpen() ? 150 : 1600);
    });
    const offClear = onClearState((open) => {
      if (!waiting || !open) return;
      clearTimeout(timer);
      timer = setTimeout(play, 150);
    });
    return () => { offFx(); offClear(); clearTimeout(timer); };
  }, [color.accent]);
  if (!run) return null;
  return <Effect key={run.key} look={run} still={still} onDone={() => setRun(null)} />;
}

function Effect({ look, still, onDone }) {
  const { width: W, height: H } = useWindowDimensions();
  const a = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const vals = useRef(Array.from({ length: 26 }, () => new Animated.Value(0))).current;
  const n = still ? 0 : COUNT[look.kind];
  useEffect(() => {
    const edges = Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: D }),
      Animated.delay(still ? 900 : 1300),
      Animated.timing(a, { toValue: 0, duration: 1500, easing: Easing.in(Easing.quad), useNativeDriver: D }),
    ]);
    const parts = vals.slice(0, n).map((v, k) => {
      const [base, spread] = DUR[look.kind];
      return Animated.sequence([Animated.delay(Math.round(rnd(k, 1) * 900)), Animated.timing(v, { toValue: 1, duration: base + Math.round(rnd(k, 2) * spread), easing: Easing.linear, useNativeDriver: D })]);
    });
    const strike = look.strike && !still ? Animated.sequence([Animated.delay(260), Animated.timing(flash, { toValue: 1, duration: 60, useNativeDriver: D }), Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: D })]) : null;
    const all = Animated.parallel([edges, ...parts, ...(strike ? [strike] : [])]);
    all.start(({ finished }) => { if (finished) onDone(); });
    return () => all.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: a }]}>
        <Edges W={W} H={H} color={look.edge} />
      </Animated.View>
      {vals.slice(0, n).map((v, k) => <Piece key={k} v={v} k={k} kind={look.kind} color={look.mark} W={W} H={H} />)}
      {look.strike && !still ? (
        <Animated.View style={{ position: "absolute", left: W * 0.18, top: 0, opacity: flash }}>
          <Lightning w={W * 0.64} h={H * 0.55} seed={7} branches={2} width={2.2} />
        </Animated.View>
      ) : null}
    </View>
  );
}

// The screen's edges light up: an oval clear in the middle, the colour strongest in the corners.
const Edges = memo(function Edges({ W, H, color }) {
  return (
    <Svg width={W} height={H}>
      <Defs>
        <RadialGradient id="fxEdge" cx="50%" cy="50%" r="60%">
          <Stop offset="0" stopColor={color} stopOpacity="0" />
          <Stop offset="0.68" stopColor={color} stopOpacity="0" />
          <Stop offset="0.88" stopColor={color} stopOpacity="0.26" />
          <Stop offset="1" stopColor={color} stopOpacity="0.54" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={W} height={H} fill="url(#fxEdge)" />
    </Svg>
  );
});

// One mark crossing the screen: sparks, dust and smoke rise from the bottom, petals and snow fall from the top.
function Piece({ v, k, kind, color, W, H }) {
  const r = (j) => rnd(k, j);
  const io = (x, y) => v.interpolate({ inputRange: x, outputRange: y });
  const rises = RISES[kind];
  const size = kind === "smoke" ? 120 + r(4) * 120 : kind === "petals" ? 11 + r(4) * 8 : kind === "sparkles" ? 9 + r(4) * 7 : 3 + r(4) * 3.5;
  const x0 = r(3) * W - size / 2;
  const sway = (kind === "petals" ? 60 : kind === "smoke" ? 30 : 14) * (r(5) - 0.5) * 2;
  const [y0, y1] = rises ? [H + size * 0.2, H * (0.15 + r(6) * 0.4) - size] : [-size, H * (0.55 + r(6) * 0.45)];
  const tf = [
    { translateX: io([0, 0.35, 0.7, 1], [x0, x0 + sway, x0 - sway * 0.5, x0 + sway * 0.4]) },
    { translateY: io([0, 1], [y0, y1]) },
    ...(kind === "petals" ? [{ rotate: io([0, 1], ["0deg", `${r(7) > 0.5 ? 300 : -300}deg`]) }, { scaleX: io([0, 0.25, 0.5, 0.75, 1], [1, 0.35, 1, 0.35, 1]) }] : []),
    ...(kind === "smoke" ? [{ scale: io([0, 1], [0.6, 1.5]) }] : []),
  ];
  const op = io([0, 0.12, 0.7, 1], [0, kind === "smoke" ? 0.5 : 1, kind === "smoke" ? 0.3 : 0.85, 0]);
  const mark = MARK_OF[kind] ?? "dot";
  return (
    <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: op, transform: tf }}>
      {mark === "dot" ? (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <View style={{ position: "absolute", width: size * 3.2, height: size * 3.2, borderRadius: size * 1.6, backgroundColor: color, opacity: 0.2 }} />
          <Mark kind="dot" size={size} color={color} />
        </View>
      ) : <Mark kind={mark} size={size} color={color} opacity={kind === "smoke" ? 0.85 : 1} />}
    </Animated.View>
  );
}
