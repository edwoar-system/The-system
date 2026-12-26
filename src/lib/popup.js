// System pop-ups: a window in the System's style for moments worth a little drama (a glass of water and your
// hydration bar, a buff gained, sleep logged). Small things stay small toasts. Any code can call showSystem;
// the window itself lives in the Shell.
const listeners = new Set();
// While a quest-clear window is open, System messages wait (two windows at once is too much), then come one by one.
let clearOpen = false;
const held = [];
export function showSystem(msg) {
  // msg: { title, lines: [string], bar: { value, max, label }, tone: "buff" | "debuff" | "info" }
  const m = { ...msg, key: Date.now() + Math.random() };
  if (clearOpen) { held.push(m); return; }
  listeners.forEach((f) => f(m));
}
// Whether a quest-clear window is open, and a way to hear when one opens or closes (ScreenFx waits for it).
const stateListeners = new Set();
export const clearIsOpen = () => clearOpen;
export function onClearState(f) {
  stateListeners.add(f);
  return () => stateListeners.delete(f);
}
export function clearClosed() {
  clearOpen = false;
  stateListeners.forEach((f) => f(false));
  const out = held.splice(0);
  out.forEach((m, i) => setTimeout(() => listeners.forEach((f) => f(m)), 350 + i * 60));
}
export function onSystem(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}

// The quest-clear window: rewards counting up, the streak when the board is clear, and loot if any dropped.
// data: { title, coins, bonus, xp, streak, allClear, loot }
const clearListeners = new Set();
export function showClear(data) {
  // Nobody listening (shouldn't happen): run what comes next straight away.
  if (!clearListeners.size) { data.then?.(); return; }
  clearOpen = true;
  stateListeners.forEach((f) => f(true));
  clearListeners.forEach((f) => f({ ...data, key: Date.now() + Math.random() }));
}
export function onClear(f) {
  clearListeners.add(f);
  return () => clearListeners.delete(f);
}
