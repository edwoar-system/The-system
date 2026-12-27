// Small marks for moving things (name styles and skins): a sakura petal with its notch, a four-point sparkle,
// a lightning bolt, an ice shard. Plain react-native-svg, so they work over the air on every build.
import { memo, useMemo, useRef } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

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

// Lightning the way it really looks (Dec 27, v2: the old 7-point zigzag read like an icon). The channel is built by
// midpoint displacement: a straight line, then every half pushed sideways by a random amount that halves at each
// level, six levels deep, so it's jagged at every scale. Branches split off downwards, thinner and dimmer, some with
// a twig of their own; each branch tapers in three steps.
// From top to bottom, or (`across`) from left to right for a small crackle. The same seed always draws the same bolt.
const rng = (seed) => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
function channel(r, a, b, depth, rough) {
  let pts = [a, b];
  let amp = rough * Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const off = (r() - 0.5) * amp;
      next.push([(ax + bx) / 2 - ((by - ay) / len) * off, (ay + by) / 2 + ((bx - ax) / len) * off], pts[i + 1]);
    }
    pts = next;
    amp *= 0.55;
  }
  return pts;
}
// { main: [[x, y]…], branches: [{ pts, level }] } in a w × h box, top to bottom.
export function boltShape(seed, w, h, branches = 2) {
  const r = rng(seed);
  const x0 = w * (0.38 + r() * 0.24);
  const x1 = Math.max(w * 0.08, Math.min(w * 0.92, x0 + (r() - 0.5) * w * 0.7));
  const main = channel(r, [x0, 0], [x1, h], 6, 0.32);
  const out = [];
  for (let k = 0; k < branches; k++) {
    const at = Math.floor(main.length * (0.18 + r() * 0.5));
    const [px, py] = main[at];
    const dir = (k % 2 ? 1 : -1) * (r() > 0.25 ? 1 : -1);
    const len = h * (0.22 + r() * 0.26);
    const end = [Math.max(0, Math.min(w, px + dir * len * (0.45 + r() * 0.5))), Math.min(h, py + len)];
    const pts = channel(r, [px, py], end, 4, 0.38);
    out.push({ pts, level: 1 });
    if (r() > 0.45) {
      const [qx, qy] = pts[Math.floor(pts.length * (0.3 + r() * 0.3))];
      const l2 = len * (0.35 + r() * 0.25);
      out.push({ pts: channel(r, [qx, qy], [Math.max(0, Math.min(w, qx + dir * l2 * 0.8)), Math.min(h, qy + l2)], 3, 0.4), level: 2 });
    }
  }
  return { main, branches: out };
}
const toD = (pts, swap) => pts.map(([x, y], i) => `${i ? "L" : "M"}${(swap ? y : x).toFixed(1)} ${(swap ? x : y).toFixed(1)}`).join(" ");
// A branch in three pieces that get thinner towards the tip.
const thirds = (pts) => { const n = pts.length; const a = Math.floor(n / 3); const b = Math.floor((2 * n) / 3); return [pts.slice(0, a + 1), pts.slice(a, b + 1), pts.slice(b)]; };
// The light falls off smoothly, like a photo's bloom (three wide faint strokes; one strong halo read as an outline),
// under a white core that thins towards the end and fades out there instead of stopping like a cut line (`fade`
// false: it ends on something, like the Thunder name it hits).
const BLOOM = [[16, 0.03], [8, 0.05], [3.6, 0.12]];
const TWIG_BLOOM = [[6, 0.035], [2.6, 0.08]];
const stroke = { fill: "none", strokeLinejoin: "round", strokeLinecap: "round" };
export const Lightning = memo(function Lightning({ w, h, seed = 1, across = false, branches = 1, core = "#FFFFFF", edge = "#9CC2FF", width = 1.6, fade = true }) {
  const shape = useMemo(() => (across ? boltShape(seed, h, w, branches) : boltShape(seed, w, h, branches)), [seed, w, h, across, branches]);
  const id = useRef(`lt${++gid}`).current;
  const main = toD(shape.main, across);
  const grad = (c, k) => (
    <LinearGradient id={`${id}${k}`} x1="0" y1="0" x2={across ? w : 0} y2={across ? 0 : h} gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={c} stopOpacity="1" />
      <Stop offset="0.72" stopColor={c} stopOpacity="1" />
      <Stop offset="1" stopColor={c} stopOpacity={fade ? 0 : 1} />
    </LinearGradient>
  );
  return (
    <Svg width={w} height={h}>
      <Defs>{grad(core, "c")}{grad(edge, "e")}</Defs>
      {BLOOM.map(([k, o]) => <Path key={`m${k}`} d={main} stroke={`url(#${id}e)`} strokeOpacity={o} strokeWidth={width * k} {...stroke} />)}
      {shape.branches.flatMap((b, n) => TWIG_BLOOM.map(([k, o]) => (
        <Path key={`g${n}-${k}`} d={toD(b.pts, across)} stroke={edge} strokeOpacity={o * (b.level === 1 ? 1 : 0.6)} strokeWidth={width * k * (b.level === 1 ? 1 : 0.7)} {...stroke} />
      )))}
      {shape.branches.flatMap((b, n) => thirds(b.pts).map((part, i) => (
        <Path key={`b${n}-${i}`} d={toD(part, across)} stroke={core} strokeOpacity={(b.level === 1 ? 0.8 : 0.55) - i * 0.2} strokeWidth={width * (b.level === 1 ? 0.6 : 0.4) * (1 - i * 0.3)} {...stroke} />
      )))}
      <Path d={main} stroke={`url(#${id}c)`} strokeOpacity={0.3} strokeWidth={width * 1.9} {...stroke} />
      {thirds(shape.main).map((part, i) => <Path key={`c${i}`} d={toD(part, across)} stroke={`url(#${id}c)`} strokeWidth={width * (1.15 - i * 0.22)} {...stroke} />)}
    </Svg>
  );
});

// The mark each particle kind uses.
export const MARK_OF = { embers: "dot", motes: "dot", snow: "dot", smoke: "soft", sparkles: "sparkle", petals: "petal", bolts: "bolt", shards: "shard", glitch: "dot" };
