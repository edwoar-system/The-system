// The whole screen breaks like a hit phone screen when the seal breaks (Unlock.js). Geometry and motion:
// game/shatter.js. First the cracks race out from the seal: each one a thin pale line with a dark line beside it
// (that's how a crack in glass looks: light caught on one side, shadow on the other), a crushed white spot at the
// impact. Then each piece (with its part of the seal, if it covered it) lets go on its own and drops, turning a
// little. No coloured light, no glow: neutral white on black, like real glass.
// `progress` (0 → 1, native driver) runs the fall; the crack race has its own short JS-driven value (an SVG clip
// can't run on the native driver).
import { memo, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Polygon, Stop } from "react-native-svg";
import { SealBroken, S } from "./sealArt";
import { CRACK_END, seeded, shatter } from "../game/shatter";

const SCREEN = "#01040A"; // the unlock screen's colour (Unlock.js)
const ACircle = Animated.createAnimatedComponent(Circle);
const pathOf = (pts) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L")}`;

function Piece({ s, i, id, seal, progress, frame, purple }) {
  const covers = seal && s.x < seal.x + S && s.x + s.w > seal.x && s.y < seal.y + S && s.y + s.h > seal.y;
  const a = (s.tilt * Math.PI) / 180;
  const g = { x1: 0.5 - Math.cos(a) / 2, y1: 0.5 - Math.sin(a) / 2, x2: 0.5 + Math.cos(a) / 2, y2: 0.5 + Math.sin(a) / 2 };
  const go = s.delay;
  const turn = (deg) => progress.interpolate({ inputRange: [0, go, 1], outputRange: ["0deg", "0deg", `${deg}deg`] });
  // The face catches the light once while it turns (a quick brightening), then it's gone.
  const glintAt = Math.min(0.97, go + 0.12 + s.glint * 0.2);
  return (
    <Animated.View pointerEvents="none" style={{
      position: "absolute", left: s.x, top: s.y, width: s.w, height: s.h,
      opacity: progress.interpolate({ inputRange: [0, s.fadeAt, 1], outputRange: [1, 1, 0] }),
      transform: [
        { perspective: 700 },
        { translateX: progress.interpolate({ inputRange: s.input, outputRange: s.tx }) },
        { translateY: progress.interpolate({ inputRange: s.input, outputRange: s.ty }) },
        { rotateX: turn(s.rx) },
        { rotateY: turn(s.ry) },
        { rotateZ: turn(s.rz) },
        { scale: progress.interpolate({ inputRange: [0, go, 1], outputRange: [1, 1, s.scale] }) },
      ],
    }}>
      <Svg width={s.w} height={s.h}>
        <Defs>
          {covers ? <ClipPath id={`${id}c${i}`}><Polygon points={s.pts} /></ClipPath> : null}
        </Defs>
        <Polygon points={s.pts} fill={SCREEN} />
        {covers ? (
          <G clipPath={`url(#${id}c${i})`}>
            <G transform={`translate(${seal.x - s.x} ${seal.y - s.y})`}><SealBroken frame={frame} purple={purple} /></G>
          </G>
        ) : null}
        {/* The broken edge: a hairline, brighter on some pieces than others. */}
        <Polygon points={s.pts} fill="none" stroke="#FFFFFF" strokeOpacity={0.05 + 0.2 * s.glint} strokeWidth={0.6} strokeLinejoin="miter" />
      </Svg>
      {/* Once it moves, the piece's face shows a little (a faint sheen across it); still, it's one black screen. */}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: s.w, height: s.h, opacity: progress.interpolate({ inputRange: [0, go, Math.min(1, go + 0.08), 1], outputRange: [0, 0, 1, 1] }) }}>
        <Svg width={s.w} height={s.h}>
          <Defs>
            <LinearGradient id={`${id}g${i}`} x1={String(g.x1)} y1={String(g.y1)} x2={String(g.x2)} y2={String(g.y2)}>
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.03 + 0.06 * s.glint} />
              <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.01} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
          <Polygon points={s.pts} fill={`url(#${id}g${i})`} />
        </Svg>
      </Animated.View>
      {/* The glint while it turns (on the bigger pieces that catch it). */}
      {s.glint > 0.7 && s.w * s.h > 900 ? <Animated.View style={{ position: "absolute", left: 0, top: 0, width: s.w, height: s.h,
        opacity: progress.interpolate({ inputRange: [0, Math.max(go, glintAt - 0.06), glintAt, Math.min(1, glintAt + 0.07), 1], outputRange: [0, 0, 0.35 * s.glint, 0, 0] }) }}>
        <Svg width={s.w} height={s.h}><Polygon points={s.pts} fill="#FFFFFF" fillOpacity={0.22} /></Svg>
      </Animated.View> : null}
    </Animated.View>
  );
}

// w, h: the screen; cx, cy: where it breaks; seal: { x, y } of the seal's box on the screen (or null).
// run: true when it breaks (the cracks race out then).
function GlassShatter({ w, h, cx, cy, seal = null, progress, run = false, frame, purple, seed = 7, ms = 2000 }) {
  const { shards, cracks, far } = useMemo(() => shatter({ w, h, cx, cy, seed }), [w, h, cx, cy, seed]);
  const id = `gs${seed}`;
  const crushed = useMemo(() => {
    const rnd = seeded(seed * 31 + 5);
    return Array.from({ length: 28 }, () => {
      const a = rnd() * Math.PI * 2;
      const r0 = rnd() * 10;
      const r1 = r0 + 3 + rnd() * 12;
      const b = a + (rnd() - 0.5) * 0.9;
      return `M${(cx + Math.cos(a) * r0).toFixed(1)} ${(cy + Math.sin(a) * r0).toFixed(1)} L${(cx + Math.cos(b) * r1).toFixed(1)} ${(cy + Math.sin(b) * r1).toFixed(1)}`;
    });
  }, [cx, cy, seed]);
  // The crack race: a clip circle growing from the impact, then the lines fade as the pieces go.
  const race = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!run) return;
    race.setValue(0);
    fade.setValue(1);
    Animated.sequence([
      Animated.timing(race, { toValue: 1, duration: Math.round(ms * CRACK_END), easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(fade, { toValue: 0, duration: 420, delay: 120, useNativeDriver: false }),
    ]).start();
  }, [run, race, fade, ms]);
  const radius = race.interpolate({ inputRange: [0, 1], outputRange: [0, far] });
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
      {shards.map((s, i) => <Piece key={i} s={s} i={i} id={id} seal={seal} progress={progress} frame={frame} purple={purple} />)}
      {/* The cracks racing out from the impact (over the pieces, before they move). */}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: fade }}>
        <Svg width={w} height={h}>
          <Defs>
            <ClipPath id={`${id}race`}><ACircle cx={cx} cy={cy} r={radius} /></ClipPath>
          </Defs>
          <G clipPath={`url(#${id}race)`}>
            {cracks.map((c, i) => (
              <G key={i}>
                <Path d={pathOf(c.pts)} transform="translate(0.7 0.6)" stroke="#000000" strokeOpacity={0.7} strokeWidth={1.4} fill="none" strokeLinejoin="miter" />
                <Path d={pathOf(c.pts)} stroke="#FFFFFF" strokeOpacity={0.3 + ((i * 7) % 5) * 0.1} strokeWidth={0.5 + ((i * 3) % 4) * 0.2} fill="none" strokeLinejoin="miter" />
              </G>
            ))}
            {/* The crushed spot: short white splinters around the impact. */}
            {crushed.map((d, i) => <Path key={`k${i}`} d={d} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.6} fill="none" />)}
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

export default memo(GlassShatter);
