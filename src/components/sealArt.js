// The seal you hold to open an app (Unlock.js), as plain shapes: shared by the live seal and by the pieces of
// glass it breaks into (GlassShatter.js), which carry their part of it as they fall.
import { Circle, G, Line, Path, Polygon } from "react-native-svg";

export const S = 200; // seal size
export const C = 100; // centre
export const R = 92; // charge ring radius
export const CIRC = 2 * Math.PI * R;
// A hexagon around the centre (pointy top).
export const HEX = [[100, 33], [159, 66.5], [159, 133.5], [100, 167], [41, 133.5], [41, 66.5]];
export const HEX_PTS = HEX.map((p) => p.join(",")).join(" ");
export const INNER_PTS = "100,62 128,78 128,122 100,138 72,122 72,78";
// Cracks run out from the centre, each starting at its own point of the charge.
export const CRACKS = [
  { pts: [[100, 100], [86, 80], [78, 58], [64, 44]], at: 0.18 },
  { pts: [[100, 100], [118, 86], [140, 78], [158, 62]], at: 0.32 },
  { pts: [[100, 100], [112, 122], [128, 140], [136, 162]], at: 0.45 },
  { pts: [[100, 100], [82, 116], [62, 128], [44, 136]], at: 0.58 },
  { pts: [[100, 100], [102, 76], [98, 54], [102, 34]], at: 0.7 },
  { pts: [[100, 100], [124, 104], [146, 112], [160, 104]], at: 0.8 },
  { pts: [[100, 100], [94, 126], [100, 148], [96, 166]], at: 0.88 },
];
export const lenOf = (pts) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
export const pathOf = (pts) => `M${pts.map((p) => p.join(" ")).join(" L")}`;

// The seal at the moment it breaks: ring full, the inside lit, every crack open. `frame`/`purple` = theme colours.
export function SealBroken({ frame, purple }) {
  return (
    <G>
      <Circle cx={C} cy={C} r={R} stroke={purple} strokeWidth={4} fill="none" />
      <Polygon points={HEX_PTS} fill="rgba(15,45,102,0.55)" />
      <Polygon points={HEX_PTS} fill="rgba(120,160,255,0.45)" stroke={frame} strokeWidth={1.6} />
      <Polygon points={INNER_PTS} fill="none" stroke="rgba(207,228,255,0.35)" strokeWidth={1} strokeDasharray="3 4" />
      <Path d="M88 98 v-8 a12 12 0 0 1 24 0 v8" stroke={frame} strokeWidth={2.4} fill="none" />
      <Polygon points="84,98 116,98 116,120 84,120" fill={frame} />
      <Line x1={100} y1={106} x2={100} y2={113} stroke="#01040A" strokeWidth={2.4} strokeLinecap="round" />
      {CRACKS.map((k) => <Path key={k.at} d={pathOf(k.pts)} stroke="#FFFFFF" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
    </G>
  );
}
