// Breaking glass: the whole screen as one pane, hit at one point (the seal). Pure geometry and motion, no React:
// components/GlassShatter.js draws it.
//
// The pane is cut like real safety glass: cracks run straight out from the impact (rays), rings of cracks cross
// them closer together near the centre, and the bigger outer pieces sometimes split once more. The pieces tile the
// screen exactly (neighbours share their corners), so at the first moment it looks like one cracked screen.
// Then each piece moves on its own: the ones near the impact blow out towards you, the rest hang for a moment
// (the crack travels outwards) and drop with gravity, turning.

// A small seeded random (mulberry32), so the same seed always breaks the same way.
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
// Where a piece is at τ (0 → 1 of its own motion): out from the impact with a fading push, a kick up near the
// centre, then gravity.
export const SAMPLES = [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1];

// { w, h } screen, { cx, cy } impact. Returns { far, shards: [...] }, each shard:
//   x, y, w, h   its box on the screen (it's drawn in a view of that size)
//   pts          its corners inside the box ("x,y x,y …")
//   poly         its corners on the screen ([[x, y], …], for tests)
//   d            distance from the impact to its middle
//   input, tx, ty  the motion path (Animated interpolation: progress → translate)
//   rot, scale, fadeAt, tilt (direction of the light on it, degrees), glint (0–1: how much light it catches)
// pad = extra room around each piece's box, so its edge lines aren't cut off.
export function shatter({ w, h, cx, cy, seed = 7, rays = 15, rings = 7, pad = 2 }) {
  const rnd = seeded(seed);
  const D = Math.hypot(w, h);
  const corner = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy));
  // The outer ring has to cover the corners even between two rays (the widest gap is 1.7× the average).
  const far = (corner + 30) / Math.cos(Math.min(1.2, (0.85 * TAU) / rays));
  const start = rnd() * TAU;
  const angles = Array.from({ length: rays }, (_, i) => start + ((i + (rnd() - 0.5) * 0.7) * TAU) / rays);
  const r0 = Math.max(10, Math.min(22, D * 0.018));
  const radii = Array.from({ length: rings }, (_, k) => r0 * (far / r0) ** (k / (rings - 1)));
  // Corners along each ray: jittered radii, always moving outwards; the last ring stays at `far`.
  const P = angles.map((a) => {
    let last = 0;
    return radii.map((r, k) => {
      let rr = k === rings - 1 ? r : r * (1 + (rnd() - 0.5) * 0.3);
      rr = Math.max(rr, last * 1.12 + 2);
      last = rr;
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    });
  });
  const polys = [];
  for (let i = 0; i < rays; i++) {
    const j = (i + 1) % rays;
    polys.push([[cx, cy], P[i][0], P[j][0]]);
    for (let k = 0; k < rings - 1; k++) {
      const quad = [P[i][k], P[j][k], P[j][k + 1], P[i][k + 1]];
      // Bigger pieces sometimes break once more, along one of their diagonals.
      if (k >= 2 && rnd() < 0.5) {
        if (rnd() < 0.5) polys.push([quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]);
        else polys.push([quad[0], quad[1], quad[3]], [quad[1], quad[2], quad[3]]);
      } else polys.push(quad);
    }
  }
  const shards = [];
  for (const poly of polys) {
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const x0 = Math.floor(Math.min(...xs)) - pad;
    const y0 = Math.floor(Math.min(...ys)) - pad;
    const x1 = Math.ceil(Math.max(...xs)) + pad;
    const y1 = Math.ceil(Math.max(...ys)) + pad;
    if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue; // off the screen
    const gx = xs.reduce((a, b) => a + b, 0) / poly.length;
    const gy = ys.reduce((a, b) => a + b, 0) / poly.length;
    const d = Math.hypot(gx - cx, gy - cy);
    const ux = d > 0.5 ? (gx - cx) / d : 0;
    const uy = d > 0.5 ? (gy - cy) / d : 1;
    const near = Math.max(0, 1 - d / (D * 0.55)); // 1 at the impact, 0 far away
    const delay = 0.015 + Math.min(1, d / D) * 0.2 + rnd() * 0.04; // the crack travels outwards
    const push = near ** 2 * 230 + 20 + rnd() * 30;
    const kick = -near * 110 - rnd() * 20;
    const fall = h * (0.85 + rnd() * 0.45) + Math.max(0, -uy) * push - kick; // even the ones thrown up come down
    const input = [0, ...SAMPLES.map((s) => delay + s * (1 - delay))];
    const ease = (s) => 1 - (1 - s) ** 2;
    const tx = [0, ...SAMPLES.map((s) => ux * push * ease(s) + (rnd() - 0.5) * 6 * s)];
    const ty = [0, ...SAMPLES.map((s) => uy * push * ease(s) + kick * s + fall * s * s)];
    shards.push({
      x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0),
      pts: poly.map((p) => `${(p[0] - x0).toFixed(1)},${(p[1] - y0).toFixed(1)}`).join(" "),
      poly, d, input, tx, ty,
      rot: (rnd() < 0.5 ? -1 : 1) * (30 + rnd() * 250) * (0.6 + 0.7 * near),
      scale: near > 0.6 ? 1.06 + rnd() * 0.12 : 0.9 + rnd() * 0.1,
      fadeAt: 0.62 + rnd() * 0.2,
      tilt: Math.round(rnd() * 360),
      glint: rnd(),
    });
  }
  // The pieces near the impact last in the list, so they're drawn on top as they fly out towards you.
  shards.sort((a, b) => b.d - a.d);
  return { far, shards };
}

// Is the point inside the polygon? (ray casting; for tests)
export function inside([px, py], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
