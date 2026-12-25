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

// ---- Other ways to break (Dec 2026, game/breakStyles.js) ----
// The same screen, cut into tiles (hexagons, triangles, squares) instead of glass, and other motions for the glass
// pieces (a burst, melting heat, sliding ice). Every piece keeps the fields Piece (GlassShatter.js) draws, plus
// optional ends: turnEnd (turning done by then), scaleEnd, fadeEnd (gone by then).
const box = (poly, pad) => {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { x0: Math.floor(Math.min(...xs)) - pad, y0: Math.floor(Math.min(...ys)) - pad, x1: Math.ceil(Math.max(...xs)) + pad, y1: Math.ceil(Math.max(...ys)) + pad,
    gx: xs.reduce((a, b) => a + b, 0) / poly.length, gy: ys.reduce((a, b) => a + b, 0) / poly.length };
};

function tilePolys(shape, w, h, size) {
  const polys = [];
  if (shape === "hex") {
    const R = size;
    const hw = Math.sqrt(3) * R;
    for (let r = -1; r * 1.5 * R < h + R; r++) {
      for (let c = -1; c * hw < w + hw; c++) {
        const x = c * hw + (Math.abs(r) % 2 ? hw / 2 : 0);
        const y = r * 1.5 * R;
        polys.push(Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 180) * (-90 + 60 * k); return [x + R * Math.cos(a), y + R * Math.sin(a)]; }));
      }
    }
  } else if (shape === "tri") {
    const s = size;
    const ht = (s * Math.sqrt(3)) / 2;
    for (let r = 0; r * ht < h; r++) {
      const y0 = r * ht;
      for (let i = -2; (i * s) / 2 < w + s; i++) {
        polys.push((i + r) % 2 === 0
          ? [[(i * s) / 2, y0 + ht], [((i + 2) * s) / 2, y0 + ht], [((i + 1) * s) / 2, y0]]
          : [[(i * s) / 2, y0], [((i + 2) * s) / 2, y0], [((i + 1) * s) / 2, y0 + ht]]);
      }
    }
  } else {
    const q = size;
    for (let y = 0; y < h; y += q) for (let x = 0; x < w; x += q) polys.push([[x, y], [x + q, y], [x + q, y + q], [x, y + q]]);
  }
  return polys;
}

// A piece's way out, for each motion. q = how far from the impact (0 → 1).
function motionOf(kind, s, ctx, rnd) {
  const { h, D, far } = ctx;
  const q = Math.min(1, s.d / far);
  const sign = () => (rnd() < 0.5 ? -1 : 1);
  const at = (delay) => [0, ...SAMPLES.map((x) => delay + x * (1 - delay))];
  const ease3 = (x) => 1 - (1 - x) ** 3;
  if (kind === "burst") {
    // Blown out from the impact all at once, spinning, gone fast.
    const delay = 0.02 + q * 0.05 + rnd() * 0.02;
    const dist = D * (0.5 + rnd() * 0.45) * (1.15 - q * 0.4);
    return { delay, input: at(delay), tx: [0, ...SAMPLES.map((x) => s.ux * dist * ease3(x))], ty: [0, ...SAMPLES.map((x) => s.uy * dist * ease3(x) + 140 * x * x)],
      rz: sign() * (60 + rnd() * 220), rx: sign() * (40 + rnd() * 140), ry: sign() * (40 + rnd() * 140), scale: 1.15 + rnd() * 0.35,
      fadeAt: Math.min(0.85, delay + 0.28 + rnd() * 0.2), turnEnd: Math.min(1, delay + 0.6) };
  }
  if (kind === "melt") {
    // Heat: the cracks glow, each piece heats up, then sags, shrinks and drips away.
    const delay = 0.12 + q * 0.42 + rnd() * 0.08;
    const drop = h * (0.22 + rnd() * 0.3);
    return { delay, input: at(delay), tx: [0, ...SAMPLES.map((x) => (rnd() - 0.5) * 8 * x)], ty: [0, ...SAMPLES.map((x) => drop * x ** 2.2)],
      rz: sign() * (2 + rnd() * 8), rx: 0, ry: 0, scale: 0.55 + rnd() * 0.2, fadeAt: Math.min(0.9, delay + 0.22 + rnd() * 0.15) };
  }
  if (kind === "slide") {
    // Ice: big frozen slabs slide down, barely turning; the top lets go last.
    const delay = 0.12 + (1 - Math.min(1, s.gy / h)) * 0.22 + rnd() * 0.18;
    const fall = h * (0.95 + rnd() * 0.4);
    return { delay, input: at(delay), tx: [0, ...SAMPLES.map((x) => (rnd() - 0.5) * 18 * x)], ty: [0, ...SAMPLES.map((x) => fall * x * x)],
      rz: sign() * (2 + rnd() * 9), rx: sign() * (6 + rnd() * 14), ry: sign() * (3 + rnd() * 8), scale: 1, fadeAt: Math.min(0.92, delay + 0.45 + rnd() * 0.2) };
  }
  if (kind === "flip") {
    // Tiles: a wave runs out from the impact; each tile turns edge-on and is gone.
    const delay = 0.05 + q * 0.55 + rnd() * 0.05;
    const end = Math.min(0.98, delay + 0.14 + rnd() * 0.04);
    return { delay, input: at(delay), tx: [0, ...SAMPLES.map((x) => s.ux * 6 * x)], ty: [0, ...SAMPLES.map((x) => s.uy * 6 * x)],
      rz: 0, rx: sign() * (rnd() * 20), ry: sign() * 90, scale: 0.8, fadeAt: Math.min(end - 0.02, delay + 0.08), fadeEnd: end, turnEnd: end, scaleEnd: end };
  }
  if (kind === "wave") {
    // Triangles: the wave knocks each one loose; it falls, turning.
    const delay = 0.05 + q * 0.5 + rnd() * 0.08;
    const fall = h * (0.6 + rnd() * 0.5);
    return { delay, input: at(delay), tx: [0, ...SAMPLES.map((x) => s.ux * 40 * x)], ty: [0, ...SAMPLES.map((x) => s.uy * 20 * x + fall * x * x)],
      rz: sign() * (30 + rnd() * 150), rx: sign() * (20 + rnd() * 60), ry: sign() * (20 + rnd() * 60), scale: 0.85, fadeAt: Math.min(0.9, delay + 0.3 + rnd() * 0.15) };
  }
  // dissolve: squares wink out, a ragged hole growing from the impact; what's left drifts up like ash.
  const delay = 0.04 + q * 0.5 + rnd() * 0.18;
  const end = Math.min(0.98, delay + 0.1 + rnd() * 0.05);
  return { delay, input: at(delay), tx: [0, ...SAMPLES.map((x) => (rnd() - 0.5) * 10 * x)], ty: [0, ...SAMPLES.map((x) => -24 * x)],
    rz: sign() * rnd() * 30, rx: 0, ry: 0, scale: 0.15, fadeAt: Math.min(end - 0.02, delay + 0.03), fadeEnd: end, scaleEnd: end, turnEnd: end };
}

// The screen broken in a given way. geo "shards" = the glass cut (shatter), else tiles of `shape`.
export function breakScreen({ w, h, cx, cy, seed = 7, geo = "shards", shape = "hex", size = 30, motion = "fall" }) {
  const D = Math.hypot(w, h);
  if (geo === "shards") {
    const out = shatter({ w, h, cx, cy, seed });
    if (motion === "fall") return out;
    const rnd = seeded(seed * 7 + 3);
    const ctx = { w, h, D, far: out.far };
    const shards = out.shards.map((s) => {
      const b = box(s.poly, 0);
      const ux = s.d > 0.5 ? (b.gx - cx) / s.d : 0;
      const uy = s.d > 0.5 ? (b.gy - cy) / s.d : 1;
      return { ...s, ...motionOf(motion, { ...s, ux, uy, gy: b.gy }, ctx, rnd) };
    });
    return { ...out, shards };
  }
  const rnd = seeded(seed * 11 + 5);
  const corner = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy));
  const ctx = { w, h, D, far: corner };
  const shards = [];
  for (const poly of tilePolys(shape, w, h, size)) {
    const b = box(poly, 1);
    if (b.x1 < 0 || b.y1 < 0 || b.x0 > w || b.y0 > h) continue;
    const d = Math.hypot(b.gx - cx, b.gy - cy);
    const ux = d > 0.5 ? (b.gx - cx) / d : 0;
    const uy = d > 0.5 ? (b.gy - cy) / d : 1;
    const base = { x: b.x0, y: b.y0, w: Math.max(1, b.x1 - b.x0), h: Math.max(1, b.y1 - b.y0),
      pts: poly.map((p) => `${(p[0] - b.x0).toFixed(1)},${(p[1] - b.y0).toFixed(1)}`).join(" "), poly, d, tilt: Math.round(rnd() * 360), glint: rnd() };
    shards.push({ ...base, ...motionOf(motion, { ...base, ux, uy, gy: b.gy }, ctx, rnd) });
  }
  shards.sort((a, b) => b.d - a.d);
  return { far: corner, cracks: [], shards };
}
