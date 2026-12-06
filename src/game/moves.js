// Moves and tricks inside a skill: "a few minutes of flare", "180s and rails on the snowboard".
// Logged with "I did something" (day.did[].moves = { id: minutes }), progress per move in
// players.moves[skill][id] = { min, n, stage: "learning" | "landed" | "clean", first, last, landedOn }.
// Your own moves: players.myMoves[skill] = [{ id: "own_…", name }]. Pure data and rules.
import { GUIDES } from "./guides";

// [id, name, group, extra search words]
const RAW = {
  breakdance: [
    ["ccs", "CCs", "Footwork", "cc"], ["threestep", "Three-step", "Footwork", "3 step"], ["twostep", "Two-step", "Footwork", ""], ["sweeps", "Sweeps", "Footwork", ""],
    ["coffeegrinder", "Coffee grinder", "Footwork", "helicopter"], ["kickout", "Kick-outs", "Footwork", ""], ["zulu", "Zulu spin", "Footwork", ""],
    ["salsarock", "Salsa rock", "Toprock", ""], ["crossstep", "Cross step", "Toprock", ""], ["goDown", "Go-downs", "Toprock", "drops"],
    ["headstand", "Headstand freeze", "Freeze", ""], ["airchair", "Air chair", "Freeze", "airchair"], ["airbaby", "Air baby", "Freeze", ""], ["hollowback", "Hollowback", "Freeze", ""], ["elbowfreeze", "Elbow freeze", "Freeze", ""],
    ["swipe", "Swipes", "Power", "swipe"], ["halo", "Halos", "Power", ""], ["jackhammer", "Jackhammer", "Power", ""], ["munchmill", "Munch mills", "Power", ""], ["babymill", "Baby mills", "Power", ""], ["ufo", "UFO", "Power", ""],
    ["kipup", "Kip-up", "Tricks", "kick up"], ["butterfly", "Butterfly kick", "Tricks", "b kick"], ["webster", "Webster", "Tricks", "flip"], ["backflip", "Backflip", "Tricks", "flip"],
    ["threads", "Threads", "Style", "threading"], ["blowup", "Blow-ups", "Style", "combo"], ["sets", "A full set (round)", "Style", "battle round"], ["musicality", "Musicality drills", "Style", "music"],
  ],
  snowboard: [
    ["linked", "Linked turns", "Riding", "turns heelside toeside"], ["carving", "Carving", "Riding", "carve"], ["switch", "Riding switch", "Riding", "fakie"], ["powder", "Powder", "Riding", "off piste offpiste"], ["steeps", "Steep runs", "Riding", "black"],
    ["ollie", "Ollie", "Tricks", "pop"], ["nollie", "Nollie", "Tricks", "pop"], ["butter", "Butters", "Tricks", "press nose tail"], ["presses", "Nose and tail presses", "Tricks", "manual"],
    ["fs180", "Frontside 180", "Spins", "180 spin"], ["bs180", "Backside 180", "Spins", "180 spin"], ["fs360", "Frontside 360", "Spins", "360 spin"], ["bs360", "Backside 360", "Spins", "360 spin"], ["540", "540", "Spins", "spin"], ["720", "720", "Spins", "spin"],
    ["straightair", "Straight airs", "Park", "jump kicker"], ["grabs", "Grabs (indy, melon, mute)", "Park", "indy melon mute method grab"], ["method", "Method", "Park", "grab"],
    ["box", "Boxes", "Rails and boxes", "box 50-50 boardslide"], ["rails", "Rails", "Rails and boxes", "rail 50-50 boardslide lipslide jib"], ["boardslide", "Boardslide", "Rails and boxes", "rail box"],
    ["halfpipe", "Halfpipe", "Park", "pipe"],
  ],
  ski: [
    ["parallel", "Parallel turns", "Riding", "turns"], ["carving", "Carving", "Riding", "carve"], ["moguls", "Moguls", "Riding", "bumps"], ["powder", "Powder", "Riding", "off piste offpiste"], ["steeps", "Steep runs", "Riding", "black"], ["switch", "Skiing switch", "Riding", "backwards"],
    ["straightair", "Straight airs", "Park", "jump"], ["180", "180", "Park", "spin"], ["360", "360", "Park", "spin"], ["grabs", "Grabs", "Park", "grab"], ["rails", "Rails and boxes", "Park", "rail box"],
  ],
  skate: [
    ["pushing", "Pushing and balance", "Basics", "push"], ["kickturn", "Kickturns", "Basics", ""], ["manual", "Manuals", "Basics", "wheelie"], ["dropin", "Drop in", "Ramps", "ramp"], ["pump", "Pumping on a ramp", "Ramps", "ramp bowl"],
    ["ollie", "Ollie", "Flat", "pop"], ["nollie", "Nollie", "Flat", ""], ["shuvit", "Shuvit", "Flat", "shove it"], ["popshuvit", "Pop shuvit", "Flat", "shove it"], ["360shuvit", "360 shuvit", "Flat", "shove it"],
    ["fs180", "Frontside 180", "Flat", "180"], ["bs180", "Backside 180", "Flat", "180"], ["kickflip", "Kickflip", "Flip tricks", "flip"], ["heelflip", "Heelflip", "Flip tricks", "flip"], ["varialflip", "Varial flip", "Flip tricks", "flip"], ["treflip", "Tre flip", "Flip tricks", "360 flip"],
    ["5050", "50-50 grind", "Grinds and slides", "grind rail ledge"], ["boardslide", "Boardslide", "Grinds and slides", "slide rail"], ["5-0", "5-0 grind", "Grinds and slides", "grind"],
  ],
  surf: [
    ["popup", "Pop-up", "Basics", "pop up"], ["paddle", "Paddling", "Basics", ""], ["duckdive", "Duck dive", "Basics", ""], ["green", "Catching green waves", "Basics", "unbroken"], ["trim", "Trimming", "Riding", ""],
    ["bottomturn", "Bottom turn", "Turns", ""], ["cutback", "Cutback", "Turns", ""], ["topturn", "Top turn", "Turns", "snap"], ["floater", "Floater", "Tricks", ""], ["tube", "Tube", "Tricks", "barrel"],
  ],
  windsurf: [
    ["uphaul", "Uphauling", "Basics", ""], ["tack", "Tacking", "Basics", "tack"], ["beachstart", "Beach start", "Basics", ""], ["waterstart", "Waterstart", "Basics", "water start"],
    ["harness", "Harness", "Planing", ""], ["footstraps", "Footstraps", "Planing", "straps"], ["planing", "Planing", "Planing", "speed"], ["carvegybe", "Carve gybe", "Turns", "jibe gybe"], ["duckgybe", "Duck gybe", "Turns", "jibe"],
    ["chop", "Chop hops", "Jumps", "jump"], ["jump", "Jumps", "Jumps", ""], ["forward", "Forward loop", "Jumps", "loop"], ["waves", "Wave riding", "Waves", "wave"],
  ],
  juggling: [
    ["cascade3", "3-ball cascade", "Patterns", "3 ball"], ["reverse", "Reverse cascade", "Patterns", ""], ["columns", "Columns", "Patterns", ""], ["shower", "Shower", "Patterns", ""], ["tennis", "Tennis", "Patterns", ""],
    ["millsmess", "Mills mess", "Patterns", ""], ["underleg", "Under the leg", "Tricks", ""], ["behindback", "Behind the back", "Tricks", ""], ["fountain4", "4-ball fountain", "More balls", "4 ball"], ["cascade5", "5-ball cascade", "More balls", "5 ball"],
  ],
  handstand: [
    ["chestwall", "Chest-to-wall hold", "Holds", "wall"], ["backwall", "Back-to-wall hold", "Holds", "wall"], ["kickup", "Kick-up", "Entries", "kick up"], ["tuckup", "Tuck up", "Entries", ""], ["press", "Press to handstand", "Entries", "straddle press"],
    ["free", "Freestanding hold", "Holds", "free"], ["shapes", "Shapes (straddle, tuck)", "Holds", "straddle tuck"], ["walk", "Handstand walk", "Moving", "walking"], ["pirouette", "Pirouette", "Moving", ""], ["oneArm", "One-arm prep", "Advanced", "one arm"],
  ],
  planche: [["lean", "Planche lean", "Progressions", ""], ["frog", "Frog stand", "Progressions", "crow"], ["tuck", "Tuck planche", "Progressions", ""], ["advtuck", "Advanced tuck", "Progressions", ""], ["straddle", "Straddle planche", "Progressions", ""], ["full", "Full planche", "Progressions", ""], ["pushup", "Planche push-ups", "Strength", "push up"]],
  frontlever: [["tuck", "Tuck front lever", "Progressions", ""], ["advtuck", "Advanced tuck", "Progressions", ""], ["oneleg", "One-leg lever", "Progressions", "one leg"], ["straddle", "Straddle lever", "Progressions", ""], ["full", "Full front lever", "Progressions", ""], ["raises", "Lever raises", "Strength", ""], ["pulls", "Lever pull-ups", "Strength", "rows"]],
  boulder: [
    ["footwork", "Silent feet", "Technique", "footwork feet"], ["flagging", "Flagging", "Technique", "flag"], ["dropknee", "Drop knee", "Technique", ""], ["heelhook", "Heel hooks", "Technique", "heel"], ["toehook", "Toe hooks", "Technique", "toe"],
    ["dyno", "Dynos", "Moves", "jump"], ["deadpoint", "Deadpoints", "Moves", ""], ["slab", "Slab", "Wall", "balance"], ["overhang", "Overhang", "Wall", "roof steep"], ["crimps", "Crimps", "Holds", "crimp"], ["slopers", "Slopers", "Holds", "sloper"], ["pinches", "Pinches", "Holds", "pinch"],
    ["project", "Working a project", "Sessions", "project"], ["volume", "Volume (many easy climbs)", "Sessions", "mileage"],
  ],
  golf: [["driver", "Driving", "Long game", "drive range"], ["irons", "Irons", "Long game", "iron"], ["wedges", "Wedges", "Short game", ""], ["chipping", "Chipping", "Short game", "chip"], ["pitching", "Pitching", "Short game", "pitch"], ["bunker", "Bunker shots", "Short game", "sand"], ["putting", "Putting", "Short game", "putt"], ["round", "Playing a round", "Course", "holes"]],
  tennis: [["forehand", "Forehand", "Strokes", ""], ["backhand", "Backhand", "Strokes", ""], ["serve", "Serve", "Strokes", "serving"], ["return", "Return", "Strokes", ""], ["volley", "Volleys", "Net", "net"], ["slice", "Slice", "Strokes", ""], ["footwork", "Footwork", "Movement", "feet"], ["match", "Match play", "Games", "match"]],
  football: [["firsttouch", "First touch", "Ball skills", "control"], ["dribbling", "Dribbling", "Ball skills", ""], ["keepups", "Keepie-uppies", "Ball skills", "juggling keep ups"], ["passing", "Passing", "Ball skills", "pass"], ["shooting", "Shooting", "Finishing", "shoot"], ["weakfoot", "Weak foot", "Ball skills", "left right"], ["headers", "Headers", "Finishing", "heading"], ["freekicks", "Free kicks", "Finishing", "free kick"], ["skills", "Skill moves", "Ball skills", "step over rainbow elastico"], ["match", "A match", "Games", "game"]],
  hockey: [["dribble", "Dribbling", "Stick skills", "dribble indian"], ["reverse", "Reverse stick", "Stick skills", "backhand"], ["receive", "Receiving", "Stick skills", "trap control"], ["push", "Push pass", "Passing", "pass"], ["hit", "Hit", "Passing", "drive"], ["slap", "Slap", "Passing", ""], ["aerial", "Aerial", "Passing", "lift overhead"], ["shooting", "Shooting", "Finishing", "shot goal"], ["flick", "Flick", "Finishing", ""], ["dragflick", "Drag flick", "Finishing", "penalty corner"], ["tackle", "Tackling", "Defence", "block channel"], ["match", "A match", "Games", "game"]],
  basketball: [["freethrows", "Free throws", "Shooting", "free throw"], ["jumpshot", "Jump shots", "Shooting", ""], ["threes", "Three-pointers", "Shooting", "3"], ["layups", "Lay-ups", "Finishing", "layup"], ["dribbling", "Dribbling", "Handles", "crossover"], ["defense", "Defence", "Games", "defense"], ["pickup", "A pick-up game", "Games", "game"]],
  boxing: [["jab", "Jab", "Punches", ""], ["cross", "Cross", "Punches", ""], ["hook", "Hooks", "Punches", ""], ["uppercut", "Uppercuts", "Punches", ""], ["combos", "Combinations", "Punches", "combo"], ["footwork", "Footwork", "Movement", "feet"], ["slips", "Slips and rolls", "Defence", "slip roll defense"], ["bag", "Heavy bag", "Training", "bag"], ["pads", "Pad work", "Training", "mitts"], ["sparring", "Sparring", "Training", "spar"], ["kicks", "Kicks", "Kickboxing", "kick"]],
  dance: [["groove", "Grooves", "Hip-hop", "hiphop bounce"], ["popping", "Popping", "Styles", ""], ["locking", "Locking", "Styles", ""], ["house", "House steps", "Styles", ""], ["salsa", "Salsa basics", "Partner", ""], ["bachata", "Bachata", "Partner", ""], ["choreo", "Choreography", "Routines", "routine"], ["freestyle", "Freestyle", "Routines", ""]],
  martial: [["breakfalls", "Breakfalls", "Basics", "falling ukemi"], ["stance", "Stance and footwork", "Basics", ""], ["throws", "Throws", "Judo", "osoto seoi nage"], ["guard", "Guard work", "BJJ", "closed guard"], ["sweeps", "Sweeps", "BJJ", ""], ["submissions", "Submissions", "BJJ", "armbar choke"], ["escapes", "Escapes", "BJJ", "mount side control"], ["kata", "Kata / forms", "Karate", "form"], ["kicks", "Kicks", "Striking", "roundhouse front kick"], ["combos", "Combinations", "Striking", "combo"], ["sparring", "Sparring / rolling", "Training", "spar roll randori"]],
  volleyball: [["pass", "Passing (bump)", "Basics", "bump forearm"], ["set", "Setting", "Basics", ""], ["serveUnder", "Underhand serve", "Serve", ""], ["serveOver", "Overhand serve", "Serve", "float"], ["jumpserve", "Jump serve", "Serve", ""], ["spike", "Spike", "Attack", "attack hit"], ["block", "Block", "Defence", ""], ["dig", "Digging", "Defence", "dive"]],
  parkour: [["landing", "Landings", "Basics", "land"], ["roll", "Safety roll", "Basics", ""], ["precision", "Precision jumps", "Jumps", "precision"], ["safety", "Safety vault", "Vaults", "vault"], ["speed", "Speed vault", "Vaults", "vault"], ["kong", "Kong vault", "Vaults", "monkey"], ["tictac", "Tic-tac / wall run", "Walls", "wall run"], ["catleap", "Cat leap", "Walls", "arm jump"], ["climbup", "Climb-up", "Walls", "muscle up wall"], ["flow", "Flow line", "Flow", "run"]],
  debate: [["case", "Building a case", "Prep", "arguments"], ["rebuttal", "Rebuttals", "Live", "counter"], ["poi", "Points of information", "Live", "questions"], ["delivery", "Delivery and voice", "Style", "speaking"], ["research", "Research", "Prep", "evidence"]],
  cube: [["cross", "Cross", "Method", ""], ["f2l", "F2L", "Method", "first two layers"], ["oll", "OLL", "Method", ""], ["pll", "PLL", "Method", ""], ["lookahead", "Look-ahead", "Speed", ""], ["oh", "One-handed", "Variants", "one hand"], ["blind", "Blindfolded", "Variants", "bld"]],
  chess: [["openings", "Openings", "Study", "opening"], ["tactics", "Tactics puzzles", "Study", "puzzles"], ["endgames", "Endgames", "Study", "endgame"], ["analysis", "Analysing my games", "Study", "review"], ["rapid", "Rapid games", "Play", "game"], ["blitz", "Blitz games", "Play", "game"]],
  yoga: [["sun", "Sun salutations", "Flows", "surya"], ["warrior", "Warrior poses", "Poses", ""], ["crow", "Crow pose", "Balances", "bakasana"], ["headstand", "Headstand", "Inversions", "sirsasana"], ["wheel", "Wheel", "Backbends", "bridge"], ["hips", "Hip openers", "Flexibility", "pigeon"]],
  stretch: [["frontL", "Front split (left)", "Splits", "split"], ["frontR", "Front split (right)", "Splits", "split"], ["middle", "Middle split", "Splits", "split straddle"], ["pike", "Pike", "Flexibility", "hamstrings"], ["pancake", "Pancake", "Flexibility", ""], ["bridge", "Bridge", "Flexibility", "backbend"], ["shoulders", "Shoulder mobility", "Mobility", ""]],
  japanese: [["hiragana", "Hiragana", "Writing", "kana"], ["katakana", "Katakana", "Writing", "kana"], ["kanji", "Kanji", "Writing", ""], ["vocab", "Vocabulary", "Words", "anki words"], ["grammar", "Grammar", "Study", ""], ["listening", "Listening", "Skills", "anime podcast"], ["speaking", "Speaking", "Skills", "conversation"], ["reading", "Reading", "Skills", "manga"]],
  running: [["easy", "Easy run", "Runs", "zone 2"], ["tempo", "Tempo run", "Runs", ""], ["intervals", "Intervals", "Runs", "track"], ["long", "Long run", "Runs", ""], ["hills", "Hill repeats", "Runs", "hill"], ["strides", "Strides", "Drills", ""], ["drills", "Running drills", "Drills", "form"]],
  swim: [["freestyle", "Freestyle", "Strokes", "crawl front"], ["breast", "Breaststroke", "Strokes", ""], ["back", "Backstroke", "Strokes", ""], ["fly", "Butterfly", "Strokes", ""], ["turns", "Flip turns", "Technique", "turn"], ["drills", "Drills", "Technique", "kick"], ["openwater", "Open water", "Swims", "lake sea"]],
  kettlebell: [["swing", "Swings", "Ballistics", "swing"], ["clean", "Cleans", "Ballistics", ""], ["snatch", "Snatches", "Ballistics", ""], ["tgu", "Turkish get-up", "Grinds", "get up"], ["press", "Presses", "Grinds", ""], ["goblet", "Goblet squats", "Grinds", "squat"]],
  music: [["scales", "Scales", "Technique", ""], ["chords", "Chords", "Technique", ""], ["song", "Learning a song", "Songs", ""], ["sight", "Sight-reading", "Reading", "notes"], ["improv", "Improvising", "Creating", "jam"], ["writing", "Writing music", "Creating", "compose"]],
  photo: [["light", "Light", "Ideas", "golden hour"], ["portraits", "Portraits", "Subjects", "people"], ["street", "Street", "Subjects", ""], ["landscape", "Landscape", "Subjects", "nature"], ["manual", "Manual settings", "Technique", "shutter aperture iso"], ["editing", "Editing", "After", "edit lightroom"]],
};

// Breakdance: the guide's move library first, then the extra moves above.
const GUIDE_BREAK = (GUIDES.breakdance?.moves ?? []).map((m) => [m.id, m.name, m.kind, ""]);

export const MOVES = Object.fromEntries(Object.entries(RAW).map(([skill, list]) => {
  const all = skill === "breakdance" ? [...GUIDE_BREAK, ...list.filter(([id]) => !GUIDE_BREAK.some(([g]) => g === id))] : list;
  return [skill, all.map(([id, name, group, words]) => ({ id, name, group, words }))];
}));

export const STAGES = ["learning", "landed", "clean"];
export const DEFAULT_MOVE_MIN = 5;
export const OWN_MAX = 30;

// The moves you can pick for a skill: your own first, then the ones you trained most recently, then the rest.
export function movesFor(skill, player) {
  const own = (player?.myMoves?.[skill] ?? []).map((m) => ({ ...m, group: "Yours", words: "", own: true }));
  const base = MOVES[skill] ?? [];
  const prog = player?.moves?.[skill] ?? {};
  const seen = (m) => prog[m.id]?.last ?? "";
  return [...own, ...[...base].sort((a, b) => (seen(b) > seen(a) ? 1 : seen(b) < seen(a) ? -1 : 0))];
}
export const hasMoves = (skill, player) => !!MOVES[skill]?.length || !!player?.myMoves?.[skill]?.length;
export const moveName = (skill, id, player) => movesFor(skill, player).find((m) => m.id === id)?.name ?? id;

const norm = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
export function searchMoves(skill, q, player) {
  const w = norm(q).trim();
  if (!w) return movesFor(skill, player);
  return movesFor(skill, player).filter((m) => norm(`${m.name} ${m.group} ${m.words}`).includes(w));
}

// All moves of all skills, for the "I did something" search ("flare" → breakdance, flare).
export function searchAllMoves(q) {
  const w = norm(q).trim();
  if (w.length < 3) return [];
  const out = [];
  for (const [skill, list] of Object.entries(MOVES)) {
    for (const m of list) {
      const name = norm(m.name);
      const score = name.startsWith(w) ? 0 : name.split(/[^a-z0-9]+/).some((x) => x.startsWith(w)) ? 1 : norm(m.words).split(/\s+/).some((x) => x.startsWith(w)) ? 2 : null;
      if (score != null) out.push({ skill, move: m, score });
    }
  }
  return out.sort((a, b) => a.score - b.score);
}

// A logged session: sel = { id: { min, stage? } }. Returns the new players.moves[skill] and what's new
// (firsts = moves you landed or got clean for the first time).
export function applyMoves(prev = {}, sel = {}, today) {
  const next = { ...prev };
  const firsts = [];
  for (const [id, v] of Object.entries(sel)) {
    const old = prev[id] ?? { min: 0, n: 0, stage: "learning", first: today };
    const stage = v.stage && STAGES.indexOf(v.stage) > STAGES.indexOf(old.stage) ? v.stage : old.stage;
    if (stage !== old.stage) firsts.push({ id, stage });
    next[id] = {
      ...old, min: Math.round(((old.min ?? 0) + Math.max(0, Number(v.min) || 0)) * 10) / 10, n: (old.n ?? 0) + 1, stage, last: today,
      ...(stage !== old.stage ? { [`${stage}On`]: today } : {}),
    };
  }
  return { next, firsts };
}

export const ownMoveId = (name) => `own_${norm(name).replace(/[^a-z0-9]+/g, "").slice(0, 20) || Date.now().toString(36)}`;
