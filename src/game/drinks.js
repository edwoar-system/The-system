// What you drink (Dec 31, Edward: "when you drink water, you need to be able to also change what you've drank…
// but not way too many options easily seeable"). One tap is still a glass of water; holding the button, or its
// arrow, opens the other drinks. Pure rules; lib/quick.js writes, components/Drinks.js draws.
//
// Every drink counts as one glass (250 ml): over the first hours water, tea, coffee, cola and juice keep you about
// equally hydrated, and milk a little longer (Maughan et al. 2016, Am J Clin Nutr 103:717, 13 drinks compared).
//
//   players.quick = { date, counts: { water: 6 }, drinks: { tea: 2, milk: 1 } }
//   counts.water = all glasses of today; drinks = the ones that weren't water, so 6 − 3 = 3 of water.
import { quickToday } from "./quick";
import { todayKey } from "./quests";

export const DRINKS = ["water", "tea", "coffee", "milk", "soda", "juice", "shake", "energy"];
export const GLASS_ML = 250;
export const isDrink = (id) => DRINKS.includes(id);

// Only the kinds that weren't water, today: { tea: 2 }.
export const otherDrinks = (player) => (player?.quick?.date === todayKey() ? player.quick.drinks ?? {} : {});

// Today per drink, water included: { water: 3, tea: 2, milk: 1 }.
export function splitDrinks(total, other) {
  const out = {};
  let rest = Math.max(0, Number(total) || 0);
  for (const id of DRINKS) {
    if (id === "water") continue;
    const n = Math.min(rest, Math.max(0, Number(other?.[id]) || 0));
    if (n) { out[id] = n; rest -= n; }
  }
  if (rest) out.water = rest;
  return out;
}
export const drinksToday = (player) => splitDrinks(quickToday(player).water ?? 0, otherDrinks(player));

// One glass more or less of a drink. Returns the new { total, other }, or null when there is none to take back.
// No drink named: a glass of water back, or (all of them were something else) the last kind in the list.
export function addDrink(total, other, drink = "water") {
  const id = isDrink(drink) ? drink : "water";
  return { total: (Number(total) || 0) + 1, other: id === "water" ? { ...(other ?? {}) } : { ...(other ?? {}), [id]: (Number(other?.[id]) || 0) + 1 } };
}
export function takeDrink(total, other, drink = null) {
  const now = splitDrinks(total, other);
  const id = drink ?? (now.water ? "water" : [...DRINKS].reverse().find((d) => now[d]));
  if (!id || !now[id]) return null;
  const next = { ...(other ?? {}) };
  if (id !== "water") next[id] = now[id] - 1;
  return { total: Math.max(0, (Number(total) || 0) - 1), other: Object.fromEntries(Object.entries(next).filter(([, n]) => n > 0)), took: id };
}

// "3 water, 2 tea, 1 milk" (names = t.drinks.small).
export const drinkLine = (now, names) => DRINKS.filter((d) => now?.[d]).map((d) => `${now[d]} ${names[d]}`).join(", ");
