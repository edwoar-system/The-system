// Small marks for moving things (name styles and skins): a sakura petal with its notch, a four-point sparkle,
// a lightning bolt, an ice shard. Plain react-native-svg, so they work over the air on every build.
import { memo, useRef } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

let gid = 0;

const PATHS = {
  // A petal: round at the bottom, a small notch at the top (that's what makes it sakura).
  petal: (s) => `M${s * 0.5} ${s * 0.96} C${s * 0.08} ${s * 0.78} ${s * 0.02} ${s * 0.3} ${s * 0.3} ${s * 0.08} L${s * 0.5} ${s * 0.24} L${s * 0.7} ${s * 0.08} C${s * 0.98} ${s * 0.3} ${s * 0.92} ${s * 0.78} ${s * 0.5} ${s * 0.96} Z`,
  sparkle: (s) => `M${s * 0.5} 0 Q${s * 0.56} ${s * 0.44} ${s} ${s * 0.5} Q${s * 0.56} ${s * 0.56} ${s * 0.5} ${s} Q${s * 0.44} ${s * 0.56} 0 ${s * 0.5} Q${s * 0.44} ${s * 0.44} ${s * 0.5} 0 Z`,
  bolt: (s) => `M${s * 0.58} 0 L${s * 0.16} ${s * 0.56} L${s * 0.46} ${s * 0.56} L${s * 0.32} ${s} L${s * 0.86} ${s * 0.38} L${s * 0.56} ${s * 0.38} L${s * 0.74} 0 Z`,
  shard: (s) => `M${s * 0.5} 0 L${s * 0.62} ${s * 0.5} L${s * 0.5} ${s} L${s * 0.38} ${s * 0.5} Z`,
};

// One mark. "dot" is a plain round View (cheaper than an Svg); "soft" is a puff that fades out to its edge (smoke);
// the rest are paths.
export const Mark = memo(function Mark({ kind, size, color, opacity = 1 }) {
  if (kind === "dot") return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity }} />;
  if (kind === "soft") return <Puff size={size} color={color} opacity={opacity} />;
  const d = (PATHS[kind] ?? PATHS.sparkle)(size);
  return (
    <Svg width={size} height={size} style={{ opacity }}>
      <Path d={d} fill={color} />
    </Svg>
  );
});

function Puff({ size, color, opacity }) {
  const id = useRef(`pf${++gid}`).current;
  const r = size / 2;
  return (
    <Svg width={size} height={size} style={{ opacity }}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity="0.9" />
          <Stop offset="0.55" stopColor={color} stopOpacity="0.35" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
    </Svg>
  );
}

// The mark each particle kind uses.
export const MARK_OF = { embers: "dot", motes: "dot", snow: "dot", smoke: "soft", sparkles: "sparkle", petals: "petal", bolts: "bolt", shards: "shard", glitch: "dot" };
