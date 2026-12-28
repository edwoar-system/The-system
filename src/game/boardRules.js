// The board's rules in one place: what a situation takes off today's board and what it puts on.
// lib/day.js `newDay` picks the usual board (your skills, goals, gym day, duties, comeback…) and then runs it
// through these, in this order. Each rule that changed something leaves a note (day.rules) so the board can
// say why it looks the way it does.
//   1. sick        recovery quests, or the board without what hurts and at most 2 (game/sick.js); a side quest
//                  and programs only when you're not resting
//   2. injuries    no quests that load an injured part; gentle mobility for it on top (game/injury.js);
//                  a bad one keeps the rest to 2
//   3. challenge   only the challenge, what supports it, your duties and rehab (game/challenges.js)
//   3b. autopilot  the work you set in its interview (game/autopilot.js), plus duties, rehab, your own plans and a
//                  challenge's items; sick and away days step it aside, an injury takes out the work it rules out
//   4. easy start  new players: at most 3 quests, shown as their small 2-minute version first, no side quest,
//                  until they've had EASY_DAYS days with every main quest done
//   5. small       "Small quests" in Settings, or a rough morning (check-in 1–2): small versions first
//   Low battery (game/battery.js) runs after the injuries and takes the place of 1b and 3–5: what an injury needs
//                  plus a few short things for your mind, picked for you
// Pure: `getQuest` comes in through ctx (lib/day.js), so nothing here touches the database.
import { backEasy, hurts, injuredMuscles, noSport, sickMains, sickNow } from "./sick";
import { activeInjuries, injuryEasy, injuryLoad, rehabIds } from "./injury";
import { awayBoard } from "./away";
import { activeChallenge, challengeDay, challengeIds } from "./challenges";
import { dayNum } from "./skills";
import { skillById } from "./guild";
import { batteryOn, batteryPicks, batterySettings } from "./battery";
import { apComeback, apDayN, apIds, apToday } from "./autopilot";

// Rest days: muscles grow while you rest. After strength training on each of the last REST_AFTER days, today's
// strength main quests become mobility, a walk or stretching (one note on the board). Not during a challenge.
export const REST_AFTER = 6;
export function needsRest(player, date) {
  const today = dayNum(date);
  const trained = new Set();
  for (const [id, e] of Object.entries(player?.skills ?? {})) {
    if (skillById[id]?.stat !== "STR") continue;
    for (const d of e?.days ?? []) if (d < today && d >= today - REST_AFTER) trained.add(d);
  }
  return trained.size >= REST_AFTER;
}
const REST_SWAPS = ["g:mobility", "g:stretch", "g:walk"];
// Quests almost any injury allows, to fill a board an injury emptied (after your own skills).
const SAFE_FILL = ["walk", "reading", "meditation", "journal", "breath", "study"];

export const EASY_DAYS = 5; // full days (every main done) before the easy start ends
export const EASY_MAINS = 3;
// Taster quests in the easy start: with fewer than 3 skills picked, one quest a day is something new that fits
// what the player wants (profile.aim, asked on the first quests). Liked it? "Allow quests" keeps it.
export const AIM_SKILLS = {
  school: ["study", "reading", "walk", "journal", "meditation", "stretch"],
  health: ["walk", "stretch", "water", "sleep", "meditation", "cook"],
  fit: ["pushups", "running", "core", "stretch", "walk", "pullups"],
  skills: ["juggling", "cube", "chess", "japanese", "music", "cook"],
  all: ["walk", "reading", "pushups", "juggling", "meditation", "cook"],
};
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

// New players start easy: profile.start = "easy" (set on the first quests), until EASY_DAYS full days.
export const easyStartOn = (player) => player?.profile?.start === "easy" && (player?.easyDays ?? 0) < EASY_DAYS;
export const smallOn = (player, day) => easyStartOn(player) || !!player?.profile?.small || !!day?.small;

// board = { mains: [ids], side: id | null, guild: [ids], programs: [ids] } → the same, plus notes.
export function applyBoardRules(board, { player, date, getQuest }) {
  const q = (id) => getQuest(id, player);
  const notes = [];
  let { mains, side, guild, programs } = board;

  // 1. Sick
  const sick = sickNow(player) ? player.sick : null;
  const recovery = sickMains(sick);
  const sore = injuredMuscles(sick?.where);
  const okSick = (id) => !hurts(q(id), sore) && !(noSport(sick) && ["STR", "AGI"].includes(q(id)?.stat));
  if (recovery) { mains = recovery; notes.push({ id: "sick" }); }
  else if (sick || backEasy(player, date)) {
    const m = mains.filter(okSick).slice(0, 2);
    mains = m.length ? m : ["g:water"];
    notes.push({ id: sick ? "sick" : "back" });
  }
  if (sick) side = null;
  guild = guild.filter((id) => !recovery && okSick(id));
  if (recovery || noSport(sick)) programs = [];

  // Autopilot (game/autopilot.js): a run shapes today unless you're sick or away (worked out after "away" below).
  // Low battery (game/battery.js): its own calm board, made after the injuries below; during a run the run's own
  // bad-day setting shrinks the work instead.
  const apBase = !sick ? apToday(player, date) : null;
  const bat = !recovery && batteryOn(player, date) && !apBase;

  // 1b. Away (game/away.js): a travel day, a holiday or the morning after a night out has its own board.
  const aw = recovery || bat ? null : awayBoard({ mains, side, guild, programs }, { player, date, getQuest });
  if (aw) { ({ mains, side, guild, programs } = aw); notes.push(aw.note); }
  const apr = aw ? null : apBase;

  // 2. Injuries (while not resting sick): what loads it is off; what it needs today comes first (game/injury.js:
  // mobility for soft tissue after the first days, only your own hospital exercises for a broken bone, a calm walk
  // after a concussion). "No sport for now" keeps every training quest off except walking.
  const inj = recovery ? [] : activeInjuries(player);
  let injOk = () => true;
  if (inj.length) {
    const parts = [...new Set(inj.map((x) => x.part))];
    const load = injuryLoad(inj);
    const training = (x) => ["STR", "AGI"].includes(x?.stat) && x?.skill !== "walk";
    const ok = (id) => id.startsWith("rh:") || (!hurts(q(id), load) && !(load.rest && training(q(id))));
    const kept = mains.filter(ok);
    const removed = mains.length - kept.length;
    const bad = inj.some((x) => x.level === "bad");
    const easy = injuryEasy(player);
    const rehab = rehabIds(inj, date).filter((id) => !kept.includes(id));
    // Staying disciplined: what the injury took off comes back as something it allows, from your own skills first
    // (a broken collarbone shouldn't leave you with one quest). Taking it easy or a bad one: at most 2.
    const want = bad || easy ? Math.min(2, mains.length) : mains.length;
    if (!easy && kept.length < want) {
      const mine = [...(player?.profile?.picked ?? []), ...SAFE_FILL].map((sk) => `g:${sk}`);
      const used = new Set([...mains, ...kept, side, ...guild].filter(Boolean));
      for (const id of [...new Set(mine)]) {
        if (kept.length >= want) break;
        if (!used.has(id) && q(id) && ok(id)) { kept.push(id); used.add(id); }
      }
    }
    let rest = bad || easy ? kept.slice(0, 2) : kept;
    if (!rehab.length && !rest.length) rest = ["g:walk"].filter((id) => q(id));
    mains = [...rehab, ...rest];
    if (side && (!ok(side) || easy)) side = null;
    guild = guild.filter(ok);
    programs = programs.filter(ok);
    injOk = ok;
    notes.push({ id: "injury", parts, removed, bad, ...(easy ? { easy: true } : {}), ...(load.rest ? { rest: true } : {}), ...(rehab.length ? {} : { noRehab: true }) });
  }

  // 2b. Rest day after a week of strength training every day.
  if (!recovery && !aw && !bat && !apr && !activeChallenge(player, date) && needsRest(player, date)) {
    const swaps = REST_SWAPS.filter((id) => q(id) && !mains.includes(id) && injOk(id));
    let k = 0;
    const before = mains;
    mains = mains.map((id) => (q(id)?.stat === "STR" && swaps[k] ? swaps[k++] : id));
    if (k) { notes.push({ id: "rest" }); guild = guild.filter((id) => q(id)?.stat !== "STR"); }
    else mains = before;
  }

  // 2c. Low battery: what an injury needs, a phone-free hour you promised, a plan you made, then a few short
  // things for your mind, picked for you (no choosing). Nothing else: no side quest, extras or programs.
  if (bat) {
    const keep = mains.filter((id) => id.startsWith("rh:") || id === "nophone" || id.startsWith("pl:"));
    const picks = batteryPicks(player, date, (id) => !!q(id) && injOk(id)).filter((id) => !keep.includes(id));
    mains = [...keep, ...picks];
    if (!mains.length) mains = ["g:reading"].filter((id) => q(id));
    side = null;
    guild = [];
    programs = [];
    notes.push({ id: "battery", n: picks.length, min: batterySettings(player)?.min ?? 15 });
  }

  // 3. Challenge
  const ch = recovery || aw || bat ? null : activeChallenge(player, date);
  if (ch) {
    const load = injuryLoad(inj);
    const items = challengeIds(ch).filter((id) => !hurts(q(id), load) && !(load.rest && ["STR", "AGI"].includes(q(id)?.stat)));
    const keep = mains.filter((id) => id.startsWith("d:") || id.startsWith("rh:"));
    mains = [...items, ...keep.filter((id) => !items.includes(id))];
    side = null;
    programs = [];
    notes.push({ id: "challenge", name: ch.name, day: challengeDay(ch, date), of: ch.days });
  }

  // 3b. Autopilot: your work for the day is the board (at planned times, game/autopilot.js apTimes). Duties, rehab,
  // the phone-free hour, your own plans and a challenge's items stay; work an injury rules out steps aside.
  if (apr) {
    const all = apIds(apr, date).filter((id) => !!q(id));
    const work = all.filter((id) => injOk(id));
    const keep = mains.filter((id) => /^(d|rh|pl|ch|chs):/.test(id) || id === "nophone");
    mains = [...work, ...keep.filter((id) => !work.includes(id))];
    side = null;
    notes.push({ id: "autopilot", day: apDayN(apr, date), of: apr.days, ...(work.length < all.length ? { off: all.length - work.length } : {}), ...(apComeback(apr, player, date) ? { comeback: true } : {}) });
  }

  // 4. Easy start (new players), 5. small quests (Settings)
  const easy = !recovery && !aw && !ch && !bat && !apr && easyStartOn(player);
  const small = !recovery && !aw && !ch && !bat && !apr && !easy && !!player?.profile?.small;
  if (easy || small) {
    mains = mains.slice(0, EASY_MAINS);
    if (easy) side = null;
    notes.push({ id: easy ? "easy" : "small", left: easy ? EASY_DAYS - (player?.easyDays ?? 0) : null });
    const picked = player?.profile?.picked ?? [];
    const pool = (AIM_SKILLS[player?.profile?.aim] ?? AIM_SKILLS.all).filter((k) => !picked.includes(k) && q(`g:${k}`) && !mains.includes(`g:${k}`));
    if (easy && picked.length < 3 && pool.length) {
      const taster = `g:${pool[hash(`${date}:${player?.easyDays ?? 0}`) % pool.length]}`;
      mains = mains.length >= EASY_MAINS ? [...mains.slice(0, EASY_MAINS - 1), taster] : [...mains, taster];
      notes.push({ id: "taster", quest: taster });
    }
  }

  return { mains, side, guild, programs, notes, small: easy || small };
}

// Many small quests feel lighter than one big one: a quest of 30 minutes or more is done in parts of about
// 15 minutes (at most 4), ticked one by one (day.parts[questId] = parts done); the last part completes it.
// Not for timed tests, gym days, program sessions, challenges or anything you planned yourself.
export function partsOf(q) {
  if (!q || q.trial || q.own || q.type === "challenge" || q.support) return 1;
  if (String(q.id ?? "").match(/^(gs|p|t|d|did|wk|todo|rh|ch|chs|ap):/)) return 1;
  const m = q.minutes ?? 0;
  return m >= 30 ? Math.min(4, Math.round(m / 15)) : 1;
}
export const partMinutes = (q) => Math.round((q?.minutes ?? 0) / partsOf(q));
