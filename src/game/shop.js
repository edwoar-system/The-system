// The shop: spend coins on app time. Until app blocking exists, app time is a promise to yourself: use those apps
// only while a session runs. With app blocking, buying time unlocks the apps for real.
//
// One coin a minute, never cheaper for longer. Apps you shouldn't use too much (social media, video, games)
// get more expensive the more you use them in a day: the first hour 1 coin a minute, the second hour 2,
// after that 3. A good day of quests (about 30 coins) is about 30 minutes.
import { dayEndHour } from "./penalty";
import { isHard } from "./hard";

export const APP_KINDS = ["social", "video", "games", "other"];
export const CAPPED = ["social", "video", "games"]; // the ones that get expensive
export const LENGTHS = [15, 30, 60];
export const REFUND_SHARE = 0.5; // ending early gives back half of what the unused minutes cost

export const rateAt = (kind, usedMinutes) => (!CAPPED.includes(kind) ? 1 : usedMinutes < 60 ? 1 : usedMinutes < 120 ? 2 : 3);

// Minutes of each kind bought today (after refunds). appUse = { date, used: { kind: minutes } }.
export const usedToday = (player, kind, today) => (player?.appUse?.date === today ? player.appUse.used?.[kind] ?? 0 : 0);

// After your day ends (an hour before bed) every app minute costs extra: 1 coin more, 2 in Hard mode.
export function lateExtra(player, now = new Date()) {
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < dayEndHour(player?.profile) && h >= 4) return 0;
  return isHard(player, now.getTime()) ? 2 : 1;
}

// The price of `minutes` more of `kind`, given what you already used today. extra: lateExtra().
export function priceFor(kind, minutes, used = 0, extra = 0) {
  let coins = 0;
  for (let i = 0; i < minutes; i++) coins += rateAt(kind, used + i) + extra;
  return coins;
}

// appTime = { kind, start, end, minutes, paid } (ms, total minutes bought, total coins paid).
export function activeAppTime(player, now = Date.now()) {
  const a = player?.appTime;
  return a && a.end > now ? a : null;
}

// Ending early: unused minutes and half their cost back.
export function refundFor(appTime, now = Date.now()) {
  if (!appTime || appTime.end <= now) return { minutes: 0, coins: 0 };
  const minutes = Math.floor((appTime.end - now) / 60000);
  const perMin = (appTime.paid ?? 0) / Math.max(1, appTime.minutes ?? 1);
  return { minutes, coins: Math.floor(minutes * perMin * REFUND_SHARE) };
}

// ---- Other things to buy ----
export const SHIELD_PRICE = 40; // protects your streak for one missed day; you can hold one
export const MAX_SHIELDS = 1;
export const EFFECT_PRICE = 100; // a common name style; rare and legendary cost more (game/nameStyles.js namePrice)
export const NAME_CHANGE_PRICE = 50; // the first change is free
export const swapPrice = (swapsToday) => (swapsToday <= 0 ? 0 : 10 * 2 ** (swapsToday - 1)); // free, 10, 20, 40...

// Skins (themes): how the whole System looks. Cosmetic only. Common ones change the colours; rare and
// legendary ones are full themes: their own background, panels, frame shape and backdrop.
// shape: chamfer (two cut corners) · notch (all four cut) · bracket (square with corner marks) · double (two edges)
// backdrop: glow · embers · grid · stars · petals · runes · rays · snow · storm · aurora (drawn behind the top of each
// screen; every one but glow moves, see sys.js Moving)
export const SKIN_PRICES = { common: 150, rare: 400, legendary: 1000 };
export const RARITIES = ["common", "rare", "legendary"];
// Skins, v2 (Dec 25, Edward: "it looks too AI"). Same rules as the name styles (game/nameStyles.js): colours a bit
// lighter and less saturated for a dark screen, one accent per skin, no purple (purple means progress in this app),
// no glowing colour blob where the skin is about something else (`glow: false`), and every backdrop is one real
// thing: embers, petals, snow, rain, ink wash, shadow rising. Shadow Monarch follows the manhwa: black windows and
// yellow text. Retired skins aren't sold any more; whoever has one keeps it.
export const SKINS = {
  system: { name: "System blue", rarity: "common", color: {} },
  shadow: { name: "Shadow", rarity: "common", button: { label: "#EEF2FA", edge: "#93A6D3", glow: "#3A4C8A" }, color: { frame: "#D5DDEE", accent: "#93A6D3", silver: "#93A6D3", blue: "#6F84B8", glow: "#131A31", line: "rgba(147,166,211,0.17)", hi: "#EEF2FA" } },
  frost: { name: "Frost", rarity: "common", button: { label: "#F0FCFD", edge: "#A3DDE6", glow: "#1C8CA5" }, color: { frame: "#DDF6FA", accent: "#A3DDE6", silver: "#A3DDE6", blue: "#72C0CE", glow: "#073845", line: "rgba(163,221,230,0.17)", hi: "#F0FCFD" } },
  ember: { name: "Ember", rarity: "common", button: { label: "#FFF4EA", edge: "#F2B48A", glow: "#B8551F" }, color: { frame: "#FBE3CF", accent: "#F2B48A", silver: "#F2B48A", blue: "#DA9262", glow: "#40200C", line: "rgba(242,180,138,0.17)", hi: "#FFF4EA" } },
  jade: { name: "Jade", rarity: "common", button: { label: "#EEFAF4", edge: "#93D4B4", glow: "#16815A" }, color: { frame: "#D8F0E4", accent: "#93D4B4", silver: "#93D4B4", blue: "#62B58E", glow: "#0A3626", line: "rgba(147,212,180,0.17)", hi: "#EEFAF4" } },
  mono: { name: "Monochrome", rarity: "common", button: { label: "#FFFFFF", edge: "#D0D0D0", glow: null }, color: { frame: "#F0F0F0", accent: "#D0D0D0", silver: "#D0D0D0", blue: "#B0B0B0", glow: "#23262C", line: "rgba(220,220,220,0.15)", hi: "#FFFFFF" } },
  redgate: {
    name: "Red Gate", rarity: "rare", button: { label: "#FFE9E3", edge: "#EE7A62", glow: "#C93A22", fill: ["#3A1012", "#120304"] }, shape: "double", backdrop: "embers",
    blurb: "A dungeon break: dark red stone and embers drifting up.",
    color: { purple: "#F2A66A", bg: "#070102", surface: "#140406", panelTop: "#24090B", panelBottom: "#0C0203", btnTop: "#381012", btnBottom: "#100304", frame: "#F8D6CF", accent: "#EE7A62", silver: "#EE7A62", blue: "#D0503C", glow: "#3E0B0B", line: "rgba(238,122,98,0.18)", hi: "#FFF0EC", muted: "#C29A93", text: "#F4E6E2", spark: "#F2A66A" },
  },
  association: {
    name: "Hunter Association", rarity: "rare", button: { label: "#F4E6C2", edge: "#E2C277", glow: "#9C7A2E", fill: ["#1C2740", "#080E1A"] }, shape: "bracket", backdrop: "grid",
    blurb: "Official issue: deep navy, gold seals, a clean grid and a scan line passing over it.",
    color: { purple: "#CFD8EA", bg: "#02050C", surface: "#0A1222", panelTop: "#0E1A30", panelBottom: "#060B16", btnTop: "#1C2740", btnBottom: "#080E1A", frame: "#F4E6C2", accent: "#E2C277", silver: "#E2C277", blue: "#BF9A46", glow: "#18223D", line: "rgba(226,194,119,0.16)", hi: "#FFF7E2", muted: "#A8A390", spark: "#E2C277" },
  },
  abyss: {
    name: "Abyss", rarity: "rare", button: { label: "#E3F7F4", edge: "#6FD2BF", glow: "#1D8C80" }, shape: "notch", backdrop: "stars",
    blurb: "The deep sea at night: dark teal water, stars and now and then a shooting star.",
    color: { purple: "#BDF2E8", bg: "#000607", surface: "#03161A", panelTop: "#05242A", panelBottom: "#010B0D", btnTop: "#0A3238", btnBottom: "#020E10", frame: "#D2F5EE", accent: "#6FD2BF", silver: "#6FD2BF", blue: "#3AA697", glow: "#03323A", line: "rgba(111,210,191,0.16)", hi: "#ECFFFB", muted: "#8DB5B0", text: "#E3F7F4", spark: "#BDF2E8" },
  },
  sakura: {
    name: "Night Sakura", rarity: "rare", button: { label: "#FFF3F6", edge: "#F0AFC1", glow: "#B84A72" }, shape: "notch", backdrop: "petals",
    blurb: "A spring night: dark plum-black and pale blossom petals falling and turning.",
    color: { purple: "#FFE1A8", bg: "#090507", surface: "#170A10", panelTop: "#241019", panelBottom: "#0D0508", btnTop: "#341722", btnBottom: "#100508", frame: "#F8E1E7", accent: "#F0AFC1", silver: "#F0AFC1", blue: "#D48BA2", glow: "#2C0C1C", line: "rgba(240,175,193,0.17)", hi: "#FFF3F6", muted: "#BF9DAA", text: "#F5E9ED", spark: "#F6CCD6" },
  },
  snow: {
    name: "First Snow", rarity: "rare", button: { label: "#FFFFFF", edge: "#BFE3FF", glow: "#5E8FC0" }, shape: "chamfer", backdrop: "snow", glow: false,
    blurb: "The first snow of the winter, at night under a street lamp: flakes near and far catch its warm light as they fall, and now and then a gust blows through.",
    color: { purple: "#FFFFFF", bg: "#02060B", surface: "#0A141F", panelTop: "#0F1D2C", panelBottom: "#060C14", btnTop: "#18293C", btnBottom: "#08101A", frame: "#F2F8FF", accent: "#BFE3FF", silver: "#BFE3FF", blue: "#8DB8E0", glow: "#16314F", line: "rgba(191,227,255,0.16)", hi: "#FFFFFF", muted: "#93A6BC", text: "#EAF2FA", spark: "#FFFFFF" },
  },
  storm: {
    name: "Storm", rarity: "rare", button: { label: "#F3F7FF", edge: "#A6BDF2", glow: "#3F63C8" }, shape: "notch", backdrop: "storm", glow: false,
    blurb: "A thunderstorm at night: heavy clouds you only see when lightning lights them from inside, rain bending in the gusts, and now and then a real strike.",
    color: { purple: "#FFE58A", bg: "#03050A", surface: "#0B1018", panelTop: "#121A26", panelBottom: "#070A10", btnTop: "#1B2636", btnBottom: "#090D14", frame: "#E2ECFF", accent: "#A6BDF2", silver: "#A6BDF2", blue: "#7590D6", glow: "#151E36", line: "rgba(166,189,242,0.16)", hi: "#F3F7FF", muted: "#8C98AE", text: "#E4EAF5", spark: "#CFE0FF" },
  },
  monarch: {
    name: "Shadow Monarch", rarity: "legendary", button: { label: "#EDC152", edge: "#EDC152", glow: "#B88A1C", fill: ["#15140F", "#050505"] }, shape: "bracket", backdrop: "shadows", glow: false,
    blurb: "The System as the Shadow Monarch sees it: black windows, yellow text, and shadow rising from below.",
    color: { bg: "#000000", surface: "#0B0B0A", panelTop: "#131311", panelBottom: "#050505", btnTop: "#1D1A12", btnBottom: "#070706", frame: "#F2D98E", accent: "#EDC152", silver: "#EDC152", blue: "#C49B3B", glow: "#000000", line: "rgba(237,193,82,0.16)", hi: "#FFF3CF", muted: "#A39E8E", text: "#ECEAE4", purple: "#F2D98E", spark: "#3B3A35" },
  },
  sovereign: {
    name: "Sovereign", rarity: "legendary", button: { label: "#FFF3CF", edge: "#E9CD82", glow: "#B08A2C", fill: ["#2E2812", "#0C0A04"] }, shape: "bracket", backdrop: "rays",
    blurb: "For an S-rank: white gold on black, a soft light from above and a little gold dust in the air.",
    color: { purple: "#FFFBEA", bg: "#030302", surface: "#121008", panelTop: "#1E1A0E", panelBottom: "#080704", btnTop: "#2E2812", btnBottom: "#0C0A04", frame: "#F7EDD2", accent: "#E9CD82", silver: "#E9CD82", blue: "#CFAA52", glow: "#251E0A", line: "rgba(233,205,130,0.18)", hi: "#FFFBEA", muted: "#B5AC8E", text: "#F7F1DD", reward: "#FFE08A", spark: "#F2DFA6" },
  },
  sumi: {
    name: "Sumi", rarity: "legendary", button: { label: "#F6F1E7", edge: "#E4DCCB", glow: null, fill: ["#1E1B17", "#0D0C0A"], seal: "#C8553A", flat: true }, shape: "double", backdrop: "ink", glow: false,
    blurb: "Ink on paper: black and off-white, mountains in ink wash with mist drifting between them, and one red seal. Progress shows in vermilion, the only colour.",
    color: { bg: "#0D0C0A", surface: "#161412", panelTop: "#1E1B17", panelBottom: "#0A0908", btnTop: "#29251F", btnBottom: "#0D0C0A", frame: "#E9E2D3", accent: "#E4DCCB", silver: "#E4DCCB", blue: "#A79F90", glow: "#000000", line: "rgba(233,226,211,0.14)", hi: "#F6F1E7", muted: "#9D978B", text: "#ECE7DC", purple: "#DA5B3C", spark: "#E9E2D3" },
  },
  aurora: {
    name: "Aurora", rarity: "legendary", button: { label: "#F0FFF9", edge: "#7FE0B5", glow: "#2E9E7A" }, shape: "double", backdrop: "aurora", retired: true,
    blurb: "Northern lights over a dark sky: green curtains of light that slowly move.",
    color: { bg: "#010507", surface: "#06141A", panelTop: "#0A1F26", panelBottom: "#030B0E", btnTop: "#0F2C33", btnBottom: "#041014", frame: "#DCF7EC", accent: "#7FE0B5", silver: "#7FE0B5", blue: "#4FB892", glow: "#082C2A", line: "rgba(127,224,181,0.17)", hi: "#F0FFF9", muted: "#8DB3AA", text: "#E3F7F1", purple: "#BFEFD9", spark: "#A8F0D0" },
  },
};
export const skinPrice = (id) => (id === "system" ? 0 : SKIN_PRICES[SKINS[id]?.rarity] ?? SKIN_PRICES.common);
export const SKIN_IDS = Object.keys(SKINS);
// What the shop sells: everything but the retired ones (unless you own one).
export const shopSkins = (owned = []) => SKIN_IDS.filter((id) => !SKINS[id].retired || owned.includes(id));

// Name styles (how your name looks on Status and to your friends) live in game/nameStyles.js; the old names stay
// for the imports that use them.
export { NAME_STYLES as NAME_EFFECTS, NAME_IDS as EFFECT_IDS } from "./nameStyles";
