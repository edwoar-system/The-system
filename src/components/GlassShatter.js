// The whole screen breaks like a hit phone screen when the seal breaks (Unlock.js). Geometry and motion:
// game/shatter.js. First the cracks race out from the seal (thin, bright where they catch the light, not glowing),
// then each piece of dark glass (with its part of the seal, if it covered it) lets go on its own and falls,
// turning in 3D so its face catches the light for a moment. A faint cold light shows through the gaps.
// `progress` (0 → 1, native driver) runs the fall; the crack race has its own short JS-driven value (an SVG clip
// can't run on the native driver).
import { memo, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { SealBroken, S } from "./sealArt";
import { CRACK_END, shatter } from "../game/shatter";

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
          <LinearGradient id={`${id}g${i}`} x1={String(g.x1)} y1={String(g.y1)} x2={String(g.x2)} y2={String(g.y2)}>
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.02 + 0.06 * s.glint} />
            <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#B8CCF0" stopOpacity={0.03} />
          </LinearGradient>
        </Defs>
        <Polygon points={s.pts} fill={SCREEN} />
        {covers ? (
          <G clipPath={`url(#${id}c${i})`}>
            <G transform={`translate(${seal.x - s.x} ${seal.y - s.y})`}><SealBroken frame={frame} purple={purple} /></G>
          </G>
        ) : null}
        <Polygon points={s.pts} fill={`url(#${id}g${i})`} />
        {/* The broken edge: a hairline, brighter on some pieces than others. */}
        <Polygon points={s.pts} fill="none" stroke="#DCE6F5" strokeOpacity={0.12 + 0.3 * s.glint} strokeWidth={0.8} strokeLinejoin="miter" />
      </Svg>
      {/* The glint while it turns (on the bigger pieces that catch it). */}
      {s.glint > 0.45 && s.w * s.h > 700 ? <Animated.View style={{ position: "absolute", left: 0, top: 0, width: s.w, height: s.h,
        opacity: progress.interpolate({ inputRange: [0, Math.max(go, glintAt - 0.06), glintAt, Math.min(1, glintAt + 0.07), 1], outputRange: [0, 0, 0.5 + 0.4 * s.glint, 0, 0] }) }}>
        <Svg width={s.w} height={s.h}><Polygon points={s.pts} fill="#E8F0FF" fillOpacity={0.35} /></Svg>
      </Animated.View> : null}
    </Animated.View>
  );
}

// w, h: the screen; cx, cy: where it breaks; seal: { x, y } of the seal's box on the screen (or null).
// run: true when it breaks (the cracks race out then).
function GlassShatter({ w, h, cx, cy, seal = null, progress, run = false, frame, purple, seed = 7, ms = 2000 }) {
  const { shards, cracks, far } = useMemo(() => shatter({ w, h, cx, cy, seed }), [w, h, cx, cy, seed]);
  const id = `gs${seed}`;
  const D = Math.hypot(w, h);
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
      {/* A faint cold light behind the glass, strongest where it broke. */}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: progress.interpolate({ inputRange: [0, 0.08, 0.5, 1], outputRange: [0, 0.7, 0.45, 0.15] }) }}>
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id={`${id}light`} cx={String(cx)} cy={String(cy)} r={String(D * 0.7)} fx={String(cx)} fy={String(cy)} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#C9D8F5" stopOpacity={0.45} />
              <Stop offset="0.25" stopColor="#5C78B8" stopOpacity={0.22} />
              <Stop offset="1" stopColor={SCREEN} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill={`url(#${id}light)`} />
        </Svg>
      </Animated.View>
      {shards.map((s, i) => <Piece key={i} s={s} i={i} id={id} seal={seal} progress={progress} frame={frame} purple={purple} />)}
      {/* The cracks racing out from the impact (over the pieces, before they move). */}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: fade }}>
        <Svg width={w} height={h}>
          <Defs>
            <ClipPath id={`${id}race`}><ACircle cx={cx} cy={cy} r={radius} /></ClipPath>
          </Defs>
          <G clipPath={`url(#${id}race)`}>
            {cracks.map((c, i) => (
              <Path key={i} d={pathOf(c.pts)} stroke="#F2F6FF" strokeOpacity={0.55 + (i % 3) * 0.15} strokeWidth={i % 4 ? 0.9 : 1.4} fill="none" strokeLinejoin="miter" />
            ))}
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

export default memo(GlassShatter);
