// Effects over the whole app (components/ScreenFx.js in Shell): clearing every main quest, a level up.
const subs = new Set();
export function playFx(kind, data = {}) { subs.forEach((f) => { try { f(kind, data); } catch { /* one listener failing shouldn't stop the rest */ } }); }
export function onFx(f) { subs.add(f); return () => subs.delete(f); }
