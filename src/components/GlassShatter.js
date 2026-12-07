// The whole screen breaks like glass when the seal breaks (Unlock.js). Geometry and motion: game/shatter.js.
// Every piece is a bit of the dark screen (with its part of the seal, if it covered the seal), a sheen that
// catches the light at its own angle, and bright cut edges. Behind the glass a light pours in from where it broke.
// `progress` (0 → 1) drives everything; the parent runs it (about 1.7 s).
import { memo, useMemo } from "react";
import { Animated, View } from "react-native";
import Svg, { ClipPath, Defs, G, LinearGradient, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { SealBroken, S } from "./sealArt";
import { shatter } from "../game/shatter";

const SCREEN = "#01040A"; // the unlock screen's colour (Unlock.js)

function Piece({ s, i, id, seal, progress, frame, purple }) {
  const covers = seal && s.x < seal.x + S && s.x + s.w > seal.x && s.y < seal.y + S && s.y + s.h > seal.y;
  const a = (s.tilt * Math.PI) / 180;
  const g = { x1: 0.5 - Math.cos(a) / 2, y1: 0.5 - Math.sin(a) / 2, x2: 0.5 + Math.cos(a) / 2, y2: 0.5 + Math.sin(a) / 2 };
  const still = s.input[1];
  return (
    <Animated.View pointerEvents="none" style={{
      position: "absolute", left: s.x, top: s.y, width: s.w, height: s.h,
      opacity: progress.interpolate({ inputRange: [0, s.fadeAt, 1], outputRange: [1, 1, 0] }),
      transform: [
        { translateX: progress.interpolate({ inputRange: s.input, outputRange: s.tx }) },
        { translateY: progress.interpolate({ inputRange: s.input, outputRange: s.ty }) },
        { rotate: progress.interpolate({ inputRange: [0, still, 1], outputRange: ["0deg", "0deg", `${s.rot}deg`] }) },
        { scale: progress.interpolate({ inputRange: [0, still, 1], outputRange: [1, 1, s.scale] }) },
      ],
    }}>
      <Svg width={s.w} height={s.h}>
        <Defs>
          {covers ? <ClipPath id={`${id}c${i}`}><Polygon points={s.pts} /></ClipPath> : null}
          <LinearGradient id={`${id}g${i}`} x1={String(g.x1)} y1={String(g.y1)} x2={String(g.x2)} y2={String(g.y2)}>
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.04 + 0.22 * s.glint} />
            <Stop offset="0.45" stopColor="#9FCBFF" stopOpacity={0.05} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={s.glint > 0.7 ? 0.16 : 0.02} />
            <Stop offset="1" stopColor="#CFE0FF" stopOpacity={0.03 + 0.1 * (1 - s.glint)} />
          </LinearGradient>
        </Defs>
        <Polygon points={s.pts} fill={SCREEN} />
        {covers ? (
          <G clipPath={`url(#${id}c${i})`}>
            <G transform={`translate(${seal.x - s.x} ${seal.y - s.y})`}><SealBroken frame={frame} purple={purple} /></G>
          </G>
        ) : null}
        <Polygon points={s.pts} fill={`url(#${id}g${i})`} />
        {/* The cut edge: a soft blue body under a thin bright line, like the thickness of the glass. */}
        <Polygon points={s.pts} fill="none" stroke="#9FCBFF" strokeOpacity={0.3} strokeWidth={3} strokeLinejoin="round" />
        <Polygon points={s.pts} fill="none" stroke="#FFFFFF" strokeOpacity={0.55 + 0.4 * s.glint} strokeWidth={1} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

// w, h: the screen; cx, cy: where it breaks; seal: { x, y } of the seal's box on the screen (or null).
function GlassShatter({ w, h, cx, cy, seal = null, progress, frame, purple, seed = 7 }) {
  const { shards } = useMemo(() => shatter({ w, h, cx, cy, seed }), [w, h, cx, cy, seed]);
  const id = `gs${seed}`;
  const D = Math.hypot(w, h);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
      {/* The light behind the glass: brightest at the impact, fading as the pieces fall away. */}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: progress.interpolate({ inputRange: [0, 0.03, 0.4, 0.8, 1], outputRange: [0, 1, 0.75, 0.25, 0.12] }) }}>
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id={`${id}light`} cx={String(cx)} cy={String(cy)} r={String(D * 0.75)} fx={String(cx)} fy={String(cy)} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
              <Stop offset="0.08" stopColor="#DCEAFF" stopOpacity={0.95} />
              <Stop offset="0.3" stopColor="#7FA6F0" stopOpacity={0.55} />
              <Stop offset="0.65" stopColor="#2A3F8A" stopOpacity={0.25} />
              <Stop offset="1" stopColor={SCREEN} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill={`url(#${id}light)`} />
        </Svg>
      </Animated.View>
      {shards.map((s, i) => <Piece key={i} s={s} i={i} id={id} seal={seal} progress={progress} frame={frame} purple={purple} />)}
    </View>
  );
}

export default memo(GlassShatter);
