// Breaking glass: the whole screen as one pane, hit at one point (the seal). Pure geometry and motion, no React:
// components/GlassShatter.js draws it.
//
// Cut like a real phone screen that's been hit, not like a spider web: a crushed spot of tiny bits at the impact,
// cracks running out from it at uneven angles and wandering a little, and cross-cracks that join two neighbouring
// cracks at their own distance (never full rings), so the pieces get longer and bigger further out. Neighbouring
// pieces share their corners, so at the first moment it is one cracked screen.
// Motion: the cracks race outwards first, then the pieces let go one by one (unevenly, the lower ones a bit
// sooner, not in a neat wave) and drop with a little turn (no flying or big tumbles); the bits at the impact are
// knocked loose a little. Edges are jagged: cracks kink every step and cross-cracks kink in between.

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
// Where a piece is at τ (0 → 1 of its own fall).
export const SAMPLES = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
export const CRACK_END = 0.08; // of the whole run: the cracks have reached the edges
export const LET_GO = 0.12; // the first pieces go

// Crack angles: uneven gaps (a few close together, some wide).
function crackAngles(rnd, n) {
  const w = Array.from({ length: n }, () => 0.5 + rnd() ** 1.6 * 1.8);
  const sum = w.reduce((a, b) => a + b, 0);
  let a = rnd() * TAU;
  return w.map((x) => { const out = a; a += (x / sum) * TAU; return out; });
}

// { w, h } screen, { cx, cy } impact. Returns { far, cracks, shards }:
//   cracks: [{ pts: [[x, y], …] }] on the screen (drawn racing outwards before anything falls)
//   shards: { x, y, w, h (its box), pts (corners inside the box), poly (on the screen), d, delay, input, tx, ty,
//             rz, rx, ry (degrees by the end), scale, fadeAt, tilt, glint }
export function shatter({ w, h, cx, cy, seed = 7, cracks: n = 17, pad = 2 }) {
  const rnd = seeded(seed);
  const D = Math.hypot(w, h);
  const corner = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy));
  const angles = crackAngles(rnd, n);
  // The widest gap decides how far out the last points go, so the outer pieces cover the corners.
  const gaps = angles.map((a, i) => (i === n - 1 ? angles[0] + TAU - a : angles[i + 1] - a));
  const far = (corner + 40) / Math.cos(Math.min(1.3, Math.max(...gaps) / 2 + 0.1));
  const crush = Math.max(9, Math.min(18, D * 0.014)); // the crushed spot at the impact

  // Each crack: points from the crushed spot outwards, steps growing with distance, the line wandering a little.
  const rays = angles.map((a0, i) => {
    const room = Math.min(gaps[i], gaps[(i + n - 1) % n]) - 0.08; // the angle to the nearest neighbour, minus drift
    const pts = [];
    let r = crush * (0.7 + rnd() * 0.6);
    let drift = 0;
    while (r < far) {
      // A real crack isn't smooth: every step kinks a little sideways (a few px, less near the impact where the
      // cracks are close together), so the edges come out jagged.
      const kink = (rnd() - 0.5) * 2 * Math.max(0, Math.min(2, r * 0.02, r * room * 0.3));
      pts.push({ r, a: a0 + drift, k: kink });
      r *= 1.1 + rnd() * 0.32;
      drift = Math.max(-0.035, Math.min(0.035, drift + (rnd() - 0.5) * 0.04)); // never far enough to cross a neighbour
    }
    pts.push({ r: far, a: a0 + drift, k: 0 });
    return pts.map((p) => ({ ...p, x: cx + Math.cos(p.a) * p.r - Math.sin(p.a) * p.k, y: cy + Math.sin(p.a) * p.r + Math.cos(p.a) * p.k }));
  });
  // A cross-crack isn't a straight cut either: one or two kinked points between its ends, shared by both pieces.
  const kinked = (P, Q) => {
    const len = Math.hypot(Q.x - P.x, Q.y - P.y);
    const k = len > 40 ? 2 : len > 14 ? 1 : 0;
    const nx = -(Q.y - P.y) / (len || 1);
    const ny = (Q.x - P.x) / (len || 1);
    return Array.from({ length: k }, (_, j) => {
      const f = (j + 1) / (k + 1) + (rnd() - 0.5) * 0.12;
      const off = (rnd() - 0.5) * 2 * Math.min(3, len * 0.05);
      return { x: P.x + (Q.x - P.x) * f + nx * off, y: P.y + (Q.y - P.y) * f + ny * off };
    });
  };

  const polys = [];
  const C = { x: cx, y: cy };
  for (let i = 0; i < n; i++) {
    const A = rays[i];
    const B = rays[(i + 1) % n];
    // Cross-cracks between these two cracks: from a point on A to a point on B at about the same distance,
    // outwards only, more of them near the impact. The outermost points always join (beyond the screen).
    const joins = [];
    let lastB = -1;
    for (let a = 0; a < A.length - 1; a++) {
      const near = Math.max(0, 1 - A[a].r / (D * 0.5));
      if (rnd() > 0.18 + 0.45 * near) continue; // points are dense (kinks): join at fewer of them
      let b = lastB + 1;
      while (b < B.length - 1 && B[b].r < A[a].r * (0.8 + rnd() * 0.25)) b++;
      if (b >= B.length - 1) break;
      joins.push([a, b]);
      lastB = b;
    }
    joins.push([A.length - 1, B.length - 1]);
    // The pieces of this wedge: from the impact (or the last cross-crack) to the next cross-crack.
    let pa = -1;
    let pb = -1;
    let prevMid = [];
    for (const [a, b] of joins) {
      const outer = a === A.length - 1;
      const mid = outer ? [] : kinked(A[a], B[b]); // A[a] → B[b]
      const ring = [];
      if (pa < 0) ring.push(C);
      for (let k = Math.max(0, pa); k <= a; k++) ring.push(A[k]);
      ring.push(...mid);
      for (let k = b; k >= Math.max(0, pb); k--) ring.push(B[k]);
      ring.push(...[...prevMid].reverse()); // the inner cross-crack, walked back B → A
      polys.push(ring.map((p) => [p.x, p.y]));
      pa = a;
      pb = b;
      prevMid = mid;
    }
  }

  const cracks = rays.map((pts) => ({ pts: [[cx, cy], ...pts.map((p) => [p.x, p.y])] }));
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
    const near = Math.max(0, 1 - d / (D * 0.3)); // 1 at the impact
    // Each piece lets go at its own moment: the crushed bits first, then mostly at random, the lower part of the
    // screen a little sooner (nothing holds it up).
    const low = Math.max(0, Math.min(1, gy / h));
    const delay = near > 0.6 ? LET_GO * 0.6 + rnd() * 0.03 : LET_GO + (1 - low) * 0.1 + rnd() * 0.28 * (1 - near * 0.5);
    const pop = near ** 2 * (35 + rnd() * 40); // knocked loose at the impact
    const side = (rnd() - 0.5) * 30 + ux * (6 + pop);
    const fall = h * (0.95 + rnd() * 0.5) - gy * 0.25 + Math.max(0, -uy) * pop;
    const input = [0, ...SAMPLES.map((s) => delay + s * (1 - delay))];
    const tx = [0, ...SAMPLES.map((s) => side * (1 - (1 - s) ** 2))];
    const ty = [0, ...SAMPLES.map((s) => uy * pop * (1 - (1 - s) ** 2) + fall * s * s)];
    const spin = 0.4 + rnd() * 0.8; // glass falls, it doesn't fly: small turns, a few bigger ones
    shards.push({
      x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0),
      pts: poly.map((p) => `${(p[0] - x0).toFixed(1)},${(p[1] - y0).toFixed(1)}`).join(" "),
      poly, d, delay, input, tx, ty,
      rz: (rnd() < 0.5 ? -1 : 1) * (4 + rnd() * 30) * spin,
      rx: (rnd() < 0.5 ? -1 : 1) * (8 + rnd() * 45) * spin,
      ry: (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 35) * spin,
      scale: near > 0.6 ? 1.03 + rnd() * 0.06 : 0.99 + rnd() * 0.02,
      fadeAt: Math.min(0.93, delay + 0.45 + rnd() * 0.25),
      tilt: Math.round(rnd() * 360),
      glint: rnd(),
    });
  }
  // Pieces at the impact drawn last, on top, as they come towards you.
  shards.sort((a, b) => b.d - a.d);
  return { far, cracks, shards };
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
