// The toolbox (Dec 26, Edward: "the Japanese 9x9 thingy… those kind of exercises… like an Easter egg, not something
// everybody needs to do… research similar things"). Thinking tools that help you plan and change things, tucked
// away in Learn › Toolbox. Pure.
//   chart   The 9×9 goal chart (Harada method / mandala chart; the one Shohei Ohtani filled in at 16): one goal in
//           the middle, the 8 things it takes around it, and for each of those 8 small actions: 81 boxes.
//   woop    Wish, Outcome, Obstacle, Plan (Gabriele Oettingen's mental contrasting with an if-then plan; a
//           meta-analysis of 21 studies found a small-to-medium effect on reaching goals, g ≈ 0.34).
//   wheel   The wheel of life: rate 8 parts of your life 1–10, see the shape, start with the weakest.
//   whys    The 5 whys (Toyota): ask "why?" five times to get from a problem to what's really behind it.
//   ikigai  What you love, what you're good at, what the world needs, what you can be paid for. (The four-circle
//           picture is a Western drawing from 2014; in Japan ikigai is simpler: what makes you get up in the
//           morning, often something small.)
// players.tools = { chart: { goal, pillars[8], actions[8][8] }, woop: [...], wheel: [...], whys: [...], ikigai: {...} }
export const TOOLS = ["chart", "woop", "wheel", "whys", "ikigai"];
// Words that find a tool in Learn's search (the toolbox is easy to miss on purpose).
export const TOOL_WORDS = {
  chart: ["mandala", "harada", "ohtani", "9x9", "9×9", "goal chart", "open window", "64 chart", "goals"],
  woop: ["woop", "wish", "obstacle", "oettingen", "mental contrasting", "if-then"],
  wheel: ["wheel", "balance", "life areas", "wheel of life"],
  whys: ["5 whys", "five whys", "root cause", "toyota", "why"],
  ikigai: ["ikigai", "purpose", "career", "meaning", "reason"],
};

// ---- The 9×9 chart ----
// The 8 places around a 3×3 block, clockwise from the top left: [row, col].
export const AROUND = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
const clip = (s, n = 60) => String(s ?? "").slice(0, n);
export const emptyChart = () => ({ goal: "", pillars: Array(8).fill(""), actions: Array.from({ length: 8 }, () => Array(8).fill("")) });
export function cleanChart(c) {
  const e = emptyChart();
  return {
    goal: clip(c?.goal, 60),
    pillars: e.pillars.map((_, k) => clip(c?.pillars?.[k], 40)),
    actions: e.actions.map((row, k) => row.map((__, j) => clip(c?.actions?.[k]?.[j], 50))),
  };
}
// The whole sheet as 9×9 cells: the middle block holds the goal and the 8 pillars; each outer block holds its pillar
// in its own middle (copied over by itself) and that pillar's 8 actions around it.
export function chartGrid(chart) {
  const c = cleanChart(chart);
  const grid = Array.from({ length: 9 }, () => Array(9).fill(null));
  // block (br, bc): the middle one is (1, 1); outer block k sits at AROUND[k].
  const put = (br, bc, r, cc, cell) => { grid[br * 3 + r][bc * 3 + cc] = cell; };
  put(1, 1, 1, 1, { kind: "goal", text: c.goal });
  AROUND.forEach(([r, cc], k) => {
    put(1, 1, r, cc, { kind: "pillar", k, text: c.pillars[k] });
    const [br, bc] = AROUND[k];
    put(br, bc, 1, 1, { kind: "copy", k, text: c.pillars[k] });
    AROUND.forEach(([ar, ac], j) => put(br, bc, ar, ac, { kind: "action", k, j, text: c.actions[k][j] }));
  });
  return grid;
}
export function chartCount(chart) {
  const c = cleanChart(chart);
  return { goal: !!c.goal.trim(), pillars: c.pillars.filter((x) => x.trim()).length, actions: c.actions.flat().filter((x) => x.trim()).length };
}
// Set one box (the goal, a pillar, an action): returns the new chart.
export function setChartBox(chart, where, text) {
  const c = cleanChart(chart);
  if (where.kind === "goal") c.goal = clip(text, 60);
  else if (where.kind === "pillar" || where.kind === "copy") c.pillars[where.k] = clip(text, 40);
  else if (where.kind === "action") c.actions[where.k][where.j] = clip(text, 50);
  return c;
}
// Ideas for the 8 things around a goal, for a blank page (the chart is yours; these only get you started).
export const PILLAR_IDEAS = ["Body", "Sleep", "Focus", "Skill", "Mind", "People", "Time", "Luck"];

// ---- The wheel of life ----
export const WHEEL = ["school", "health", "fitness", "friends", "family", "fun", "mind", "money"];
export const WHEEL_KEEP = 12;
export function addWheel(list, scores, date) {
  const s = Object.fromEntries(WHEEL.map((k) => [k, Math.max(1, Math.min(10, Math.round(Number(scores?.[k]) || 5)))]));
  return [...(list ?? []).filter((x) => x.date !== date), { date, s }].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-WHEEL_KEEP);
}
// The weakest part (to start with) and what changed since last time.
export function wheelRead(list) {
  const last = (list ?? [])[list?.length - 1];
  if (!last) return null;
  const prev = (list ?? [])[list.length - 2] ?? null;
  const low = [...WHEEL].sort((a, b) => last.s[a] - last.s[b])[0];
  return { last, prev, low, change: prev ? Object.fromEntries(WHEEL.map((k) => [k, last.s[k] - prev.s[k]])) : null };
}

// ---- Lists of saved ones (WOOP, 5 whys): newest first, at most 10 each ----
export const LIST_MAX = 10;
export function addEntry(list, entry, id = `e${Date.now().toString(36)}`) {
  return [{ ...entry, id, at: Date.now() }, ...(list ?? [])].slice(0, LIST_MAX);
}
export const removeEntry = (list, id) => (list ?? []).filter((x) => x.id !== id);
export const cleanWoop = (w) => ({ wish: clip(w?.wish, 120), outcome: clip(w?.outcome, 200), obstacle: clip(w?.obstacle, 200), plan: clip(w?.plan, 200) });
export const cleanWhys = (w) => ({ problem: clip(w?.problem, 120), whys: (w?.whys ?? []).slice(0, 5).map((x) => clip(x, 160)), fix: clip(w?.fix, 200) });
export const IKIGAI = ["love", "good", "need", "paid"];
export const cleanIkigai = (x) => ({ ...Object.fromEntries(IKIGAI.map((k) => [k, clip(x?.[k], 300)])), note: clip(x?.note, 300) });
