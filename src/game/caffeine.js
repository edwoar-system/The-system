// Caffeine over the day (Jan 1, from a reel Edward sent: your cups on a curve, and what's left when you go to bed).
// A cup is taken up within the hour and then halves about every five hours. That differs a lot from person to person
// (two to eight hours, EFSA 2015), so this is a good guess and never a measurement: the app says "about".
// Milligrams per glass of 250 ml, from the lists of Harvard's Nutrition Source and the Mayo Clinic: filter coffee,
// black tea, cola, energy drink. Herbal tea and clear soda have none.
// Pure: components/Caffeine.js draws it. Cups come from game/drinks.js glassesToday: [{ kind, at }].
export const CAFFEINE_MG = { coffee: 95, tea: 47, soda: 28, energy: 80 };
export const HALF_LIFE = 5; // hours
const KE = Math.LN2 / HALF_LIFE;
const KA = 5; // per hour: the top comes about 45 minutes after the cup

// How much of one cup is at work, so many hours after it.
export const leftOf = (mg, hours) => (hours <= 0 ? 0 : (mg * KA * (Math.exp(-KE * hours) - Math.exp(-KA * hours))) / (KA - KE));

// Today's cups with caffeine in them. A cup without a time (logged before times were kept) counts from an hour after
// waking up. wake in hours.
export const cupsOf = (glasses, wake = 7.5) => glasses.filter((g) => CAFFEINE_MG[g.kind])
  .map((g) => ({ kind: g.kind, mg: CAFFEINE_MG[g.kind], at: g.at ?? Math.round((wake + 1) * 60), known: g.at != null }))
  .sort((a, b) => a.at - b.at);

// Everything together at a minute of the day (minutes after midnight; past midnight = more than 1440).
export const caffeineAt = (cups, minute) => cups.reduce((n, c) => n + leftOf(c.mg, (minute - c.at) / 60), 0);
export const totalOf = (cups) => cups.reduce((n, c) => n + c.mg, 0);

// The curve between two minutes: [[minute, mg], …].
export function curveOf(cups, from, to, step = 12) {
  const out = [];
  for (let m = from; m < to; m += step) out.push([m, caffeineAt(cups, m)]);
  out.push([to, caffeineAt(cups, to)]);
  return out;
}

// What's left at bedtime, as part of a cup of coffee: the id of a text (t.caffeine.like).
export function likeCup(mg) {
  const part = mg / CAFFEINE_MG.coffee;
  if (part < 0.13) return "none";
  if (part < 0.37) return "quarter";
  if (part < 0.63) return "half";
  if (part < 0.88) return "most";
  return part < 1.25 ? "cup" : "more";
}

// A day's amount above which EFSA says to be careful: 400 mg for adults, 3 mg per kilo under 18.
export function dayGuide(profile) {
  const age = Number(profile?.age);
  const weight = Number(profile?.weight);
  if (!(age < 18)) return 400;
  return Math.round(((weight >= 25 && weight <= 200 ? weight : 60) * 3) / 10) * 10;
}
