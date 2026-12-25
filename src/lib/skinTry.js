// Try a skin on for a short while (the shop's TRY IT ON): the whole app wears it, nothing is bought or saved.
// Shell reads it (useSkinTry) before the skin you own; it ends by itself.
import { useEffect, useState } from "react";

export const TRY_MS = 30000;
let current = null; // { id, until }
let timer = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f(current));

export function trySkin(id, ms = TRY_MS) {
  clearTimeout(timer);
  current = id ? { id, until: Date.now() + ms } : null;
  if (current) timer = setTimeout(() => { current = null; emit(); }, ms);
  emit();
}
export const stopTry = () => trySkin(null);

export function useSkinTry() {
  const [v, setV] = useState(current);
  useEffect(() => {
    subs.add(setV);
    setV(current);
    return () => { subs.delete(setV); };
  }, []);
  return v;
}
