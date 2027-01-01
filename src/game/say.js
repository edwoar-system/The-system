// "Type it how you'd say it" (Jan 1, from a reel with one line for everything): reads a line like "45 min Japanese,
// 2 coffees, call opa tomorrow" and says what it made of it. Pure: components/SayIt.js shows that while you type,
// lib/say.js saves it, and the to-do field uses sayTodo for the day.
//
//   say(text, { aliases, today, wake, player, mine }) → { late, items }     late = it was yesterday; mine = your skills
//   { kind: "did", skill, act, level, minutes, about, own, ex } — about: you gave no time, so it's the usual one
//   { kind: "drink", drink, n, at }   at = minutes after midnight, when you said it
//   { kind: "sleep", bed, wake, hours, about } — about: only the hours were given, your usual time to get up is used
//   { kind: "todo", title, date }
//   { kind: "unknown", text, minutes }
//
// Everyday words go through WORDS first (the search below it is made for picking from a list: "ran" finds "Ran
// intervals" there). Dutch works too: who types fast types the way they talk.
import { activityById, exerciseSkill, searchDid } from "./activities";
import { DID_LEVELS, cleanOwn } from "./didit";
import { exerciseById } from "./gym";
import { effortMinutes, setsMinutes } from "./routines";
import { skillById } from "./guild";

// ── Words ─────────────────────────────────────────────────────────────────────
// What you say → an activity (game/activities.js) or "s:<skill>". Longest phrase first; weight: 3 = this is surely
// what it's about (a language, an instrument), 2 = what you did, 1 = only a hint (a school subject).
const W = (weight, target, phrases) => phrases.split(",").map((p) => [p.trim(), target, weight]);
const WORDS = [
  ...W(3, "s:japanese", "japanese,japans,kanji,hiragana,katakana,wanikani,genki,nihongo"), ...W(3, "s:latin", "latin,latijn"), ...W(3, "s:spanish", "spanish,spaans"), ...W(3, "s:french", "french,frans"),
  ...W(3, "s:german", "german,duits"), ...W(3, "s:italian", "italian,italiaans"), ...W(3, "s:swedish", "swedish,zweeds"), ...W(3, "s:norwegian", "norwegian,noors"), ...W(3, "s:danish", "danish,deens"),
  ...W(3, "s:korean", "korean,koreaans"), ...W(3, "s:mandarin", "mandarin,chinese,chinees"), ...W(3, "s:russian", "russian,russisch"), ...W(3, "s:arabic", "arabic,arabisch"), ...W(3, "s:greek", "greek,grieks"),
  ...W(3, "s:turkish", "turkish,turks"), ...W(3, "s:polish", "polish,pools"), ...W(3, "s:portuguese", "portuguese,portugees"), ...W(3, "s:typing", "typing,touch typing"), ...W(3, "s:deepwork", "deep work"),
  ...W(3, "philo", "philosophy,filosofie,stoics,stoicism,taoism,seneca,marcus aurelius,epictetus,camus,nietzsche"), ...W(3, "played", "guitar,gitaar,piano,drums,violin,viool,cello,bass,ukulele,keyboard,saxophone,trumpet,flute"),
  ...W(3, "chessed", "chess,schaken,geschaakt"), ...W(3, "maths_done", "maths practice,math practice"), ...W(3, "memorised", "by heart,uit mijn hoofd"),
  ...W(2, "run", "run,ran,running,hardlopen,hardgelopen,gerend,rennen"), ...W(2, "jog", "jog,jogged,jogging"), ...W(2, "longrun", "long run,duurloop"), ...W(2, "intervals", "intervals,interval,interval training,tempo run,intervaltraining"), ...W(2, "sprinted", "sprints,sprint,sprinted,sprinten"),
  ...W(2, "walked", "walk,walked,walking,stroll,strolled,wandelen,gewandeld,wandeling,gelopen"), ...W(2, "dogwalk", "walked dog,dog walk,hond uitgelaten"), ...W(2, "hiked", "hike,hiked,hiking"),
  ...W(2, "ride", "cycled,cycling,biked,biking,bike ride,bike,rode my bike,fietsen,gefietst,mtb,mountain bike"), ...W(2, "bikeschool", "biked school,cycled school,school gefietst,biked work,cycled work"), ...W(2, "walkschool", "walked school,walked work"),
  ...W(2, "swam", "swim,swam,swimming,zwemmen,gezwommen,laps"), ...W(2, "climbed", "climb,climbed,climbing,boulder,bouldered,bouldering,klimmen,geklommen,boulderen,geboulderd,klimhal"), ...W(2, "ropeclimb", "rope climbing,lead climbing,top rope"),
  ...W(2, "gymdone", "gym,weights,lifted,lifting,weight training,leg day,push day,pull day,chest day,back day,sportschool,krachttraining,fitness"), ...W(2, "homeworkout", "workout,worked out,work out,exercise,exercised,gesport"), ...W(2, "calisthenics", "calisthenics"),
  ...W(2, "pushdone", "pushups,push ups,pushup,push up,press ups,opdrukken,opgedrukt"), ...W(2, "pulldone", "pullups,pull ups,pullup,pull up,chin ups,chinups,optrekken,opgetrokken"), ...W(2, "abs", "abs,core,buikspieren"), ...W(2, "situps", "situps,sit ups"), ...W(2, "squats", "squats,squatted"),
  ...W(2, "plankdone", "plank,planks,planking,planken"), ...W(2, "handstanded", "handstand,handstands,handstanden"), ...W(2, "planched", "planche"), ...W(2, "levered", "front lever"), ...W(2, "deadhang", "dead hang,dead hangs,hanging"), ...W(2, "hangboard", "hangboard,hangboarding,fingerboard"),
  ...W(2, "stretched", "stretch,stretched,stretching,mobility,rekken,gerekt,stretchen"), ...W(2, "yogadone", "yoga"), ...W(2, "pilates", "pilates"), ...W(2, "foamroll", "foam rolled,foam rolling,foam roller"),
  ...W(2, "golfed", "golf,golfed,golfing,driving range,holes,golfen,gegolft"), ...W(2, "putting", "putting"), ...W(2, "footballed", "football,soccer,voetbal,voetballen,gevoetbald"), ...W(2, "tennised", "tennis,tennissen,getennist"), ...W(2, "padel", "padel"), ...W(2, "basket", "basketball,basketballen"),
  ...W(2, "hockey", "hockey training,hockeytraining,hockey"), ...W(2, "hockeymatch", "hockey match,hockeywedstrijd"), ...W(2, "boxed", "boxing,boxed,boksen,gebokst"), ...W(2, "kickbox", "kickboxing,kickboksen"), ...W(2, "volleyball", "volleyball,volleybal"),
  ...W(2, "skied", "ski,skied,skiing,skien,geskied"), ...W(2, "snowboarded", "snowboard,snowboarded,snowboarding,snowboarden"), ...W(2, "surfed", "surf,surfed,surfing,surfen,gesurft"), ...W(2, "windsurfed", "windsurf,windsurfed,windsurfing,windsurfen"), ...W(2, "sailing", "sailing,sailed,zeilen,gezeild"), ...W(2, "skated", "skated,skating,skateboarding,skateboarded,skaten,geskatet"), ...W(2, "iceskate", "ice skating,schaatsen,geschaatst"),
  ...W(2, "danced", "dance,danced,dancing,dansen,gedanst"), ...W(2, "breaked", "breakdance,breakdancing,breakdanced,breaking"), ...W(2, "juggled", "juggle,juggled,juggling,jongleren"), ...W(2, "skiproped", "jump rope,jumped rope,skipping,touwtje springen"),
  ...W(2, "readbook", "read,reading,gelezen,lezen,las,read book,finished book,pages"), ...W(2, "studied", "study,studied,studying,revised,revising,revision,geleerd,leren,gestudeerd,studeren,exam,toets"), ...W(2, "homework", "homework,huiswerk,assignment,opdracht"), ...W(2, "flashcards", "flashcards,anki,quizlet"),
  ...W(1, "studied", "physics,natuurkunde,biology,biologie,chemistry,scheikunde,maths,math,wiskunde,history,geschiedenis,geography,aardrijkskunde,economics,economie,english,engels,dutch,nederlands,school"), ...W(1, "readbook", "chapter,chapters,hoofdstuk"), ...W(1, "edited", "video,videos,reel,reels,instagram"),
  ...W(2, "coded", "code,coded,coding,programmed,programming,programmeren,geprogrammeerd,website,app"), ...W(2, "podcast", "podcast,podcasts"), ...W(2, "documentary", "documentary,documentaire,lecture,ted talk"), ...W(2, "cubed", "rubiks cube,rubik cube,cubing"), ...W(2, "puzzle", "puzzle,sudoku,crossword,puzzel"),
  ...W(2, "meditated", "meditate,meditated,meditation,meditating,mediteren,gemediteerd,mindfulness"), ...W(2, "breathed", "breathing,breathwork,box breathing,ademhaling"), ...W(2, "journaled", "journal,journaled,journaling,diary,dagboek"), ...W(2, "grateful", "gratitude,grateful,dankbaar"),
  ...W(2, "cooked", "cook,cooked,cooking,made dinner,made lunch,koken,gekookt"), ...W(2, "baked", "bake,baked,baking,bakken,gebakken"), ...W(2, "breakfast", "made breakfast,ontbijt gemaakt"), ...W(2, "mealprep", "meal prep,meal prepped"),
  ...W(2, "dishes", "dishes,washed up,washing up,afwas,afgewassen"), ...W(2, "dishwasher", "dishwasher,vaatwasser"), ...W(2, "laundry", "laundry,de was gedaan,wasje"), ...W(2, "vacuum", "vacuum,vacuumed,vacuuming,hoover,hoovered,stofzuigen,gestofzuigd"), ...W(2, "room", "cleaned room,tidied room,clean room,tidy room,tidied,tidied up,cleaned up,kamer opgeruimd,opgeruimd,opruimen"),
  ...W(2, "bedmade", "made bed,bed opgemaakt"), ...W(2, "bedtime", "went to bed,to bed on time,in bed on time,bed on time,naar bed,op tijd in bed"), ...W(2, "desk", "cleaned desk,tidied desk,cleared desk,bureau opgeruimd"), ...W(2, "groceries", "groceries,grocery shopping,supermarket,boodschappen"), ...W(2, "trash", "trash,garbage,rubbish,bins,vuilnis,afval"), ...W(2, "plants", "watered plants,plants,planten,planten water"), ...W(2, "iron", "ironed,ironing,gestreken"),
  ...W(2, "coldshowered", "cold shower,cold showers,koude douche,koud gedoucht"), ...W(2, "icebath", "ice bath,ijsbad"), ...W(2, "sauna", "sauna"), ...W(2, "nap", "nap,napped,power nap,dutje"), ...W(2, "nophoned", "without my phone,without phone,no phone,zonder telefoon,phone free"),
  ...W(2, "drew", "draw,drew,drawing,sketch,sketched,sketching,tekenen,getekend"), ...W(2, "painted", "paint,painted,painting,schilderen,geschilderd"), ...W(2, "wrote", "write,wrote,writing,essay,schrijven,geschreven"), ...W(2, "poem", "poem,poetry,gedicht"), ...W(2, "sang", "sing,sang,singing,zingen,gezongen"), ...W(2, "photos", "photos,photography,fotos"), ...W(2, "letter", "letter,brief,kerstbrief"),
  ...W(2, "called", "called,phoned,facetimed,call with,gebeld,bellen"), ...W(2, "metfriend", "met up,hung out,hang out,afgesproken,met friend,met friends,coffee with,tea with,lunch with,drinks with,koffie met,thee met,lunch met"), ...W(2, "visited", "visited,bezocht,op bezoek"), ...W(2, "boardgame", "board game,board games,card game,cards,bordspel"), ...W(2, "dinnerout", "had dinner,dinner with,uit eten"), ...W(2, "family", "family time,time with family"),
  ...W(2, "satout", "sat outside,fresh air,buiten gezeten"), ...W(2, "museum", "museum"), ...W(2, "concert", "concert"), ...W(2, "debated", "debate,debated,debating,debat"), ...W(2, "presented", "presentation,presented,presentatie"), ...W(2, "focusblock", "deep work block,focus block"),
];
const PHRASES = WORDS.map(([p, to, weight], i) => ({ words: p.split(" "), to, weight, i }));

// The exercise behind a name people use, for "3x10 squats" (kg = with a weight it's the barbell one).
const EX_WORDS = { pushup: "pushup", pressup: "pushup", opdrukken: "pushup", pullup: "pullup", optrekken: "pullup", chinup: "chinup", situp: "crunch", crunch: "crunch", squat: "bwSquat", dip: "dips", burpee: "burpee", lunge: "lunge", plank: "plank", deadhang: "deadHang", lsit: "lSit", muscleup: "muscleUp", curl: "curl", bench: "bench", benched: "bench", benchpress: "bench", deadlift: "deadlift", deadlifted: "deadlift", row: "row", ohp: "ohp", pulldown: "latPull", legpress: "legPress", jumpingjack: "jumpingJack", handstand: "wallHandstand", wallsit: "wallSit", calfraise: "calfRaiseBw", mountainclimber: "mountainClimber" };
const EX_KG = { bwSquat: "squat", pullup: "weightedPullup", lunge: "lunge" };

const DRINK_WORDS = {
  water: "water", waters: "water", tea: "tea", teas: "tea", thee: "tea", theetje: "tea", matcha: "tea", chai: "tea",
  coffee: "coffee", coffees: "coffee", koffie: "coffee", koffies: "coffee", koffietje: "coffee", espresso: "coffee", espressos: "coffee", cappuccino: "coffee", cappuccinos: "coffee", latte: "coffee", lattes: "coffee", americano: "coffee", cortado: "coffee", macchiato: "coffee",
  milk: "milk", melk: "milk", chocomel: "milk", cocoa: "milk", cola: "soda", colas: "soda", coke: "soda", cokes: "soda", soda: "soda", sodas: "soda", pepsi: "soda", fanta: "soda", sprite: "soda", cassis: "soda", frisdrank: "soda", lemonade: "soda", limonade: "soda",
  juice: "juice", juices: "juice", sap: "juice", sapje: "juice", jus: "juice", shake: "shake", shakes: "shake", smoothie: "shake", smoothies: "shake", milkshake: "shake", redbull: "energy", monster: "energy", energydrink: "energy", energydrinks: "energy",
};
const DRINK_AROUND = new Set("glass glasses cup cups mug mugs bottle bottles can cans pint glas glazen kop koppen kopje kopjes mok mokken fles flessen flesje blikje blikjes big large small more another extra orange apple green black white iced hot fresh protein chocolate peppermint mint herbal ginger drank drink drunk drinks dronk gedronken gehad van de het een just also flat red bull energy sugarfree zero diet".split(" "));
const BOTTLES = new Set(["bottle", "bottles", "fles", "flessen"]); // half a litre each

const NUM = { one: 1, een: 1, two: 2, twee: 2, three: 3, drie: 3, four: 4, vier: 4, five: 5, vijf: 5, six: 6, zes: 6, seven: 7, zeven: 7, eight: 8, acht: 8, nine: 9, negen: 9, ten: 10, tien: 10, twelve: 12, fifteen: 15, vijftien: 15, twenty: 20, twintig: 20, thirty: 30, dertig: 30, forty: 40, veertig: 40, fifty: 50, vijftig: 50, sixty: 60, ninety: 90, couple: 2, few: 3, paar: 2 };
const NUMS = Object.keys(NUM).filter((k) => !["couple", "few", "paar"].includes(k)).join("|");
const FILL = new Set("i i've ive a an the my some for with and did do done went go had have was been on in at of to from it just also today this morning afternoon evening after before then than really very about around roughly so again got made make played play practised practiced practice practise practicing training trained session bit little new few more ik heb ben gedaan gegaan met een de het mijn wat ook naar op in van voor na vandaag nog even goed lekker good nice lot learned learnt learning learn min mins minutes hour hours minuten uur time me we".split(" "));

// ── Reading numbers ───────────────────────────────────────────────────────────
const plain = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'");
const num = (s) => { const k = plain(s); return NUM[k] ?? Number(k.replace(",", ".")); };
const mark = (m) => ` ⟦${Math.max(1, Math.min(1440, Math.round(m)))}⟧ `;
const N = `(\\d+(?:[.,]\\d+)?|${NUMS})`;
const HOUR = "(?:hours?|hrs?|uur|uren|h|u)";
const MIN = "(?:minutes?|mins?|minuten|minuutjes|minuut|m)";
const TIMES = [
  [new RegExp(`\\b${N}\\s+and\\s+a\\s+half\\s+${HOUR}\\b`, "gi"), (m, a) => mark(num(a) * 60 + 30)],
  [/\b(?:an?\s+hour\s+and\s+a\s+half|anderhalf\s+uur)\b/gi, () => mark(90)],
  [/\b(?:three\s+quarters\s+of\s+an\s+hour|driekwartier|drie\s+kwartier)\b/gi, () => mark(45)],
  [/\b(?:half\s+an\s+hour|half\s+hour|(?:een\s+)?half\s*uur(?:tje)?)\b/gi, () => mark(30)],
  [/\b(?:(?:a\s+)?quarter\s+(?:of\s+an\s+)?hour|(?:een\s+)?kwartier(?:tje)?)\b/gi, () => mark(15)],
  [/\b(?:an|een)\s+(?=hour|uur)/gi, () => "1 "],
  [/\b(\d{1,2})h(\d{2})\b/gi, (m, a, b) => mark(a * 60 + Number(b))],
  [/\b(\d{1,2}):(\d{2})\s*(?:hours?|hrs?|uur|h)\b/gi, (m, a, b) => mark(a * 60 + Number(b))],
  [new RegExp(`\\b${N}\\s*${HOUR}\\s*(?:and|en)?\\s*${N}\\s*${MIN}\\b`, "gi"), (m, a, b) => mark(num(a) * 60 + num(b))],
  [new RegExp(`\\b${N}\\s*${HOUR}\\b`, "gi"), (m, a) => mark(num(a) * 60)],
  [new RegExp(`\\b${N}\\s*(?:minutes?|mins?|minuten|minuutjes|minuut)\\b`, "gi"), (m, a) => mark(num(a))],
  [/\b(\d{1,3})['′](?!\w)/g, (m, a) => mark(Number(a))],
  // "30m" is minutes, "500 m" and a "100m" sprint or swim are metres.
  [/\b(\d{1,3})m\b(?!\s*(?:sprint|swim|dash|freestyle|row|vrije))/gi, (m, a) => (Number(a) <= 180 ? mark(Number(a)) : m)],
];
const RANGE = /\b(?:from\s+|van\s+|between\s+|tussen\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|to|until|till|tot|and|en)\s*(\d{1,2})(?:[:.](\d{2}))?(?!\s*(?:sets?|reps?|x|×|kg|km))\b/i;
const MARK = /⟦(\d+)⟧/;

function readRange(s) {
  const m = s.match(RANGE);
  if (!m || (m[2] == null && m[4] == null)) return null; // "3-4" isn't a time; "9:00 to 10" is
  const from = Number(m[1]) + Number(m[2] ?? 0) / 60;
  const to = Number(m[3]) + Number(m[4] ?? 0) / 60;
  if (from >= 24 || to > 24) return null;
  const hours = (to - from + 24) % 24;
  return hours ? { from, to: to % 24, hours, text: m[0] } : null;
}

// ── To-dos ────────────────────────────────────────────────────────────────────
const addDays = (key, n) => { const [y, m, d] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const weekdayOf = (key) => { const [y, m, d] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const DAYS = { sunday: 0, zondag: 0, monday: 1, maandag: 1, tuesday: 2, dinsdag: 2, wednesday: 3, woensdag: 3, thursday: 4, donderdag: 4, friday: 5, vrijdag: 5, saturday: 6, zaterdag: 6 };
const DAY_RE = new RegExp(`\\b(?:on\\s+|this\\s+|next\\s+|coming\\s+|op\\s+|komende\\s+|aanstaande\\s+|before\\s+|by\\s+|voor\\s+)?(${Object.keys(DAYS).join("|")})\\b`, "i");
const CUE = /^\s*(?:and\s+|en\s+|i\s+|ik\s+)?(?:still\s+)?(?:to-?\s?do\s*:?|remind\s+me\s+(?:to|of|about)?|remember\s+to|(?:don'?t|do\s+not)\s+forget\s+(?:to|about)?|(?:need|have|got|want)\s+to|gotta|must|should|moet\s+(?:nog|ik)?|niet\s+vergeten\s*(?:om\s+te|:)?|herinner\s+me\s+(?:aan)?)\s+/i;
const long = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : m === 60 ? "1 hour" : `${m / 60} hours`);
const tidy = (s) => { const x = s.replace(/⟦(\d+)⟧/g, (m, a) => long(Number(a))).replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim(); return x ? x[0].toUpperCase() + x.slice(1) : ""; };

// "call opa tomorrow" → { title: "Call opa", date }. said: you named a day yourself.
export function sayTodo(text, today) {
  let s = String(text ?? "");
  let date = today;
  let said = false;
  const take = (re, n) => { if (said || !re.test(s)) return; s = s.replace(re, " "); date = addDays(today, n); said = true; };
  take(/\b(?:the\s+day\s+after\s+tomorrow|overmorgen)\b/i, 2);
  take(/\btomorrow(?:\s+(?:morning|afternoon|evening|night))?\b|\bmorgen(?:ochtend|middag|avond)?\b/i, 1);
  take(/\b(?:today|tonight|vandaag|vanavond)\b/i, 0);
  const inDays = s.match(new RegExp(`\\b(?:in|over)\\s+${N}\\s+(?:days?|dagen)\\b`, "i"));
  if (inDays) take(/\b(?:in|over)\s+\S+\s+(?:days?|dagen)\b/i, Math.min(60, num(inDays[1])));
  take(/\b(?:next\s+week|volgende\s+week)\b/i, 7);
  const wd = s.match(DAY_RE);
  if (wd) take(DAY_RE, ((DAYS[wd[1].toLowerCase()] - weekdayOf(today) + 6) % 7) + 1); // today's own weekday = next week
  s = s.replace(CUE, " ").replace(/^\s*(?:to|om)\s+/i, "");
  return { title: tidy(s).slice(0, 80), date, said };
}
const FUTURE = /\b(?:tomorrow|overmorgen|morgen|next\s+week|volgende\s+week|(?:in|over)\s+\w+\s+(?:days|dagen))\b/i;
// "Packed my bag for tomorrow" is something you did.
const DONE = /^\s*(?:i\s+|i've\s+|ik\s+heb\s+)?(?:[a-z]{2,}ed|made|did|went|wrote|got|took|had|bought|ran|swam|rode|slept|drew|sang|drank|ate|met|saw|ge[a-z]{3,}(?:d|t|en))\b/i;
const isTodo = (s) => CUE.test(s) || (!DONE.test(s) && (FUTURE.test(s) || (DAY_RE.test(s) && !MARK.test(s))));

// ── One part of the line ──────────────────────────────────────────────────────
const tokensOf = (s) => plain(s).replace(/⟦\d+⟧/g, " ").replace(/rubik'?s/g, "rubiks").split(/[^a-z0-9']+/).map((w) => w.replace(/^'+|'+$/g, "").replace(/'s$/, "")).filter(Boolean);
const isNum = (w) => /^\d+([.,]\d+)?$/.test(w);

function readDrink(part) {
  let s = plain(part);
  const at = s.match(/\b(?:at|om)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|uur)?\b/);
  if (at) s = s.replace(at[0], " ");
  s = s.replace(/energy\s*drinks?|red\s*bulls?/g, "redbull").replace(/ice(?:d)?\s*tea|ijsthee/g, "fanta").replace(/flat\s*whites?/g, "latte").replace(/hot\s+choco(?:late)?|warme\s+chocolademelk/g, "cocoa");
  let amount = null;
  s = s.replace(/\bhalf\s+(?:a\s+)?(?:litre|liter|l)\b|\b(?:een\s+)?halve\s+liter\b/, () => { amount = 500; return " "; });
  s = s.replace(new RegExp(`\\b(${NUMS}|an?|\\d+(?:[.,]\\d+)?)\\s*(litres?|liters?|ml|cl|dl|l)\\b`), (m, a, u) => { amount = (a === "a" || a === "an" ? 1 : num(a)) * (u === "ml" ? 1 : u === "cl" ? 10 : u === "dl" ? 100 : 1000); return " "; });
  const words = tokensOf(s);
  const kind = words.map((w) => DRINK_WORDS[w]).find(Boolean);
  if (!kind || MARK.test(part)) return null;
  let n = null;
  for (const w of words) {
    if (DRINK_WORDS[w] || DRINK_AROUND.has(w) || FILL.has(w)) { if (NUM[w] && n == null && w !== "een") n = NUM[w]; continue; }
    if (isNum(w) && n == null) { n = Number(w); continue; }
    if (NUM[w] && n == null) { n = NUM[w]; continue; }
    return null; // another word: "watered the plants", "tea with Sophie"
  }
  const glasses = amount != null ? Math.round(amount / 250) : (n ?? 1) * (words.some((w) => BOTTLES.has(w)) ? 2 : 1);
  const hour = at ? Number(at[1]) + (at[3] === "pm" && Number(at[1]) < 12 ? 12 : 0) : null;
  return { kind: "drink", drink: kind, n: Math.max(1, Math.min(12, Math.round(glasses))), ...(hour != null && hour < 24 ? { at: hour * 60 + Number(at[2] ?? 0) } : {}) };
}

const SLEEP = /\b(?:slept|sleep|geslapen|sliep|slaap)\b/i;
function readSleep(part, wake) {
  if (!SLEEP.test(part)) return null;
  const r = readRange(part);
  if (r && r.hours >= 3 && r.hours <= 15) return { kind: "sleep", bed: r.from, wake: r.to, hours: Math.round(r.hours * 10) / 10 };
  const m = part.match(MARK);
  const hours = m ? Number(m[1]) / 60 : 0;
  if (hours < 3 || hours > 15) return null;
  return { kind: "sleep", bed: (wake - hours + 24) % 24, wake, hours: Math.round(hours * 10) / 10, about: true };
}

// The words of a phrase in this order, close together ("cleaned my room" → cleaned, room). long: only phrases of two
// words and more.
function findPhrase(tokens, long = false) {
  let best = null;
  for (const p of PHRASES) {
    if (long && p.words.length < 2) continue;
    let i = 0;
    const used = [];
    for (let k = 0; k < tokens.length && i < p.words.length; k++) if (tokens[k] === p.words[i]) { used.push(k); i++; }
    if (i < p.words.length || used.at(-1) - used[0] > p.words.length) continue;
    const score = [p.weight, p.words.length, -used[0]];
    if (!best || score[0] > best.score[0] || (score[0] === best.score[0] && (score[1] > best.score[1] || (score[1] === best.score[1] && score[2] > best.score[2])))) best = { to: p.to, used: p.words, score };
  }
  return best;
}
// Verbs that say nothing about what it was ("studied Japanese" is Japanese).
const VERBS = new Set("studied study studying learned learning practised practiced practising practicing geleerd leren gestudeerd".split(" "));
// Too common to mean anything on their own.
const LOOSE = new Set("watched looked took made played went worked finished started visited saw tried helped spent ate walked cleaned wrote read talked learned home work friend friends family something nothing stuff things thing long short hard easy great with".split(" "));
const from = (r, covered) => (r.kind === "act" ? { act: r.id, skill: r.skill, covered } : r.kind === "ex" ? { exId: r.id, skill: r.skill, covered } : { skill: r.skill, covered });

// What the words are about: { act | exId | skill, covered: the words it explains }. all = with the small words still in
// ("had dinner", "coffee with"). Two things fit as well: the one you do yourself (mine).
function findWhat(tokens, all, aliases, mine) {
  if (!tokens.length) return null;
  const top = (words, max) => {
    const list = searchDid(words.join(" "), aliases, 40).filter((r) => r.kind !== "move" && skillById[r.skill]);
    const first = list.find((r) => r.score === list[0].score && mine.has(r.skill)) ?? list[0];
    return first && first.score <= max ? first : null;
  };
  const named = (p) => (p.to.startsWith("s:") ? { skill: p.to.slice(2), covered: p.used } : activityById[p.to] ? { act: p.to, skill: activityById[p.to].skill, covered: p.used } : null);
  const long = findPhrase(all, true);
  if (long) return named(long);
  // Every word fits the name or the words of one thing: that's it.
  const whole = tokens.length > 1 ? top(tokens, 2) : null;
  if (whole) return from(whole, tokens);
  const p = findPhrase(tokens);
  if (p) return named(p);
  const any = top(tokens, 9);
  if (any) return from(any, tokens);
  // Otherwise the longest run of words that means something.
  for (let len = tokens.length - 1; len >= 1; len--) {
    let best = null;
    for (let i = 0; i + len <= tokens.length; i++) {
      const run = tokens.slice(i, i + len);
      if (len === 1 && (LOOSE.has(run[0]) || run[0].length < 3)) continue;
      const r = top(run, 2);
      if (r && (!best || r.score < best.r.score)) best = { r, run };
    }
    if (best) return from(best.r, best.run);
  }
  return null;
}

const PACE = { running: 6, walk: 12, hike: 15, cycle: 3, swim: 25, rowing: 5, skate: 5 }; // minutes per km
const HARD = /\b(?:hard|heavy|intense|brutal|all[- ]out|(?:to|at|pushed)\s+my\s+limit|to\s+failure|zwaar|zware|kapot)\b/i;
const SOFT = /\b(?:a\s+bit\s+of|played\s+around\s+with|messed\s+around\s+with|a\s+little|een\s+beetje|quick)\b/i;

const HOLDS = new Set(["plank", "wallSit", "deadHang", "lSit"]); // "plank 2 min" is one hold, "handstand 10 min" is practice
function readDid(raw, aliases, player, mine) {
  let s = raw;
  const range = readRange(s);
  let minutes = null;
  if (range && range.hours <= 10) { minutes = Math.round(range.hours * 60); s = s.replace(range.text, " "); }
  const marks = [...s.matchAll(/⟦(\d+)⟧/g)];
  if (minutes == null && marks.length) minutes = marks.reduce((n, m) => n + Number(m[1]), 0);
  s = s.replace(/⟦\d+⟧/g, " ");
  const hard = HARD.test(s);
  const soft = SOFT.test(s);
  s = s.replace(HARD, " ").replace(SOFT, " ").replace(/\b(?:yesterday|gisteren)\b/gi, " ");
  // Your own words keep what the rest takes out: "Ran 5k", "Read 20 pages".
  const words = s;
  let km = null; let pages = null; let kg = null; let sets = null; let reps = null; let secs = null;
  s = s.replace(/\b(\d+(?:[.,]\d+)?)\s*(?:km|k|kilomet(?:er|re)s?)\b/i, (m, a) => { km = num(a); return " "; });
  s = s.replace(/@?\s*\b(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?)\b/i, (m, a) => { kg = num(a); return " "; });
  s = s.replace(/\b(\d+)\s*(?:pages?|pagina'?s?|blz|bladzijden?|chapters?|hoofdstuk(?:ken)?)\b/i, (m, a) => { pages = num(a); return " pages "; });
  s = s.replace(new RegExp(`\\b${N}\\s*(?:x|×|sets?\\s+(?:of|van)|sets?\\s*x|keer)\\s*(\\d{1,3})\\b`, "i"), (m, a, b) => { sets = num(a); reps = Number(b); return " "; });
  s = s.replace(new RegExp(`\\b${N}\\s*(?:sets?)\\b`, "i"), (m, a) => { sets ??= num(a); return " "; });
  s = s.replace(/\b(\d{1,3})\s*(?:seconds?|secs?|sec|s|seconden)\b/i, (m, a) => { secs = Number(a); return " "; });
  s = s.replace(/\b(\d+)\s*(?:m|met(?:er|re)s?|reps?|times|kcal|calories)\b/gi, (m, a) => { if (/rep/i.test(m)) reps = Number(a); else if (/\dm$|\sm|met/i.test(m) && Number(a) >= 200) km ??= Number(a) / 1000; return " "; });
  const tokens = tokensOf(s);
  const bare = tokens.find(isNum);
  const content = tokens.filter((w) => !isNum(w) && !FILL.has(w));
  const names = content.length ? content : tokens.filter((w) => !isNum(w) && w.length > 2 && !["min", "the", "and", "for"].includes(w));
  if (!names.length) return minutes != null ? { kind: "time", minutes } : null;

  // Reps: "3x10 squats", "20 push-ups", "plank 60 s".
  const join = names.join("");
  const exId = [join, join.replace(/s$/, ""), ...names.map((w) => w.replace(/s$/, "")), ...names].map((w) => EX_WORDS[w]).find(Boolean) ?? null;
  const counted = sets != null || reps != null || secs != null || kg != null || (bare != null && minutes == null);
  if (counted || (HOLDS.has(exId) && minutes != null && minutes <= 5)) {
    let id = exId;
    if (!id) { const r = searchDid(names.join(" "), aliases, 14).find((x) => x.kind === "ex"); if (r && r.score <= 2.3) id = r.id; }
    if (id && kg && EX_KG[id]) id = EX_KG[id];
    const e = exerciseById[id];
    if (e) {
      const each = e.unit === "secs" ? secs ?? (minutes != null && minutes <= 5 ? minutes * 60 : reps ?? (bare ? Number(bare) : e.reps)) : reps ?? (bare ? Number(bare) : e.reps);
      const v = { sets: Math.max(1, Math.min(20, Math.round(sets ?? 1))), reps: Math.max(1, Math.min(500, each)) };
      const list = { [id]: { ...v, ...(kg ? { kg: Array.from({ length: v.sets }, () => String(kg)) } : {}) } };
      const m = Math.max(1, Math.min(240, minutes ?? Math.max(setsMinutes(list), effortMinutes(list, player))));
      return { kind: "did", skill: exerciseSkill(e), act: null, level: hard ? "push" : "train", minutes: m, about: minutes == null, own: null, ex: list };
    }
  }

  const what = findWhat(names, tokens.filter((w) => !isNum(w)), aliases, mine);
  if (!what) return null;
  const act = what.act ? activityById[what.act] : null;
  // "japanese 45": a number at the end, or in front of a skill, is minutes.
  if (minutes == null && bare != null && Number(bare) >= 5 && Number(bare) <= 240 && (isNum(tokens.at(-1)) || (!act && names.length === 1 && isNum(tokens[0])))) minutes = Number(bare);
  const given = minutes != null;
  if (!given && km && PACE[what.skill]) minutes = Math.round(km * PACE[what.skill]);
  if (!given && pages && ["reading", "philosophy"].includes(what.skill)) minutes = Math.round((pages * 1.8) / 5) * 5;
  const level = hard ? "push" : soft ? "play" : act ? act.level : given && minutes < 15 ? "play" : "train";
  minutes = Math.max(1, Math.min(240, minutes ?? act?.minutes ?? DID_LEVELS[level].def));
  const extra = names.some((w) => !what.covered.includes(w) && !VERBS.has(w)) || km || pages || (bare != null && !given && !isNum(tokens.at(-1)));
  const own = extra ? cleanOwn(tidy(words.replace(/^\s*(?:and|en|then|i've|ive|i|ik|heb|ben)\s+/i, "").replace(/\s+(?:for|in|from|about|around|van|voor|ongeveer|of)\s*$/i, "").replace(/^\s*(?:of|for)\s+/i, ""))) : null;
  return { kind: "did", skill: what.skill, act: act?.id ?? null, level, minutes, about: !given, own: own || null, ex: null };
}

// ── The line ──────────────────────────────────────────────────────────────────
export const SAY_MAX = 8;
export function say(text, { aliases = () => "", today, wake = 7.5, player = null, mine = [] } = {}) {
  const own = new Set(mine);
  let s = ` ${String(text ?? "").replace(/[’`]/g, "'").replace(/½/g, ".5").slice(0, 300)} `;
  const late = /\b(?:yesterday|gisteren)\b/i.test(s);
  for (const [re, to] of TIMES) s = s.replace(re, to);
  // "3.5 hours" and "1,5 uur" are read by now: a comma left over splits.
  const parts = [];
  const pieces = s.split(/[;\n]|,(?!\d)|\.(?=\s)|\s\+\s|\s&\s|\b(?:and\s+then|and|then|plus|en|daarna|toen)\b(?!\s*(?:\d{1,2}[:.]\d{2}))/i);
  for (const piece of pieces) {
    if (!piece.trim()) continue;
    // From a to-do on, everything up to the next comma or line belongs to it ("buy milk and eggs tomorrow").
    parts.push(piece.trim());
  }
  const items = [];
  for (let i = 0; i < parts.length && items.length < SAY_MAX; i++) {
    const p = parts[i];
    if (isTodo(p)) { const x = sayTodo(p, today); if (x.title) items.push({ kind: "todo", title: x.title, date: x.date }); continue; }
    const r = (late ? null : readSleep(p, wake)) ?? readDrink(p) ?? readDid(p, aliases, player, own);
    if (r?.kind === "time") {
      // "Japanese, 45 min": the time belongs to what came before it.
      const last = items.at(-1);
      if (last?.kind === "did" && last.about && !last.ex) { last.minutes = Math.min(240, r.minutes); last.about = false; if (!last.act && last.level === "train" && last.minutes < 15) last.level = "play"; }
      continue;
    }
    if (r && late && r.kind === "drink") { items.push({ kind: "unknown", text: tidy(p), why: "late" }); continue; }
    if (r) { items.push(r); continue; }
    // Not in any list: your own words name it, and you say what it counts for.
    const m = p.match(MARK);
    const text = cleanOwn(tidy(p.replace(/⟦\d+⟧/g, " ").replace(/\s+(?:for|in|about|around|ongeveer)\s*$/i, "").replace(/^\s*(?:i've|i|ik|heb|ben)\s+/i, "")));
    if (text.length > 1) items.push({ kind: "unknown", text, minutes: m ? Math.min(240, Number(m[1])) : null });
  }
  // The same drink twice in one line is one row.
  const out = [];
  for (const x of items) {
    const same = x.kind === "drink" ? out.find((y) => y.kind === "drink" && y.drink === x.drink && y.at === x.at) : null;
    if (same) same.n = Math.min(12, same.n + x.n); else out.push(x);
  }
  return { late, items: out };
}

// What you do most these two weeks, as something to tap instead of type: ["45 min Studying", "20 min Japanese"]. Only
// what say() reads back as the same skill.
const NOT_TYPED = new Set(["water", "sleep", "light", "posture", "winddown"]);
export function usualLines(player, opts, max = 3) {
  return Object.entries(player?.skills ?? {}).filter(([id]) => skillById[id] && !NOT_TYPED.has(id)).map(([id, e]) => {
    const mins = Object.values(e?.recent ?? {}).filter((m) => m > 0).sort((a, b) => a - b);
    const mid = mins[Math.floor(mins.length / 2)] ?? 0;
    return { id, n: mins.length, text: `${mid < 10 ? Math.max(1, Math.round(mid)) : Math.round(mid / 5) * 5} min ${skillById[id].name}` };
  }).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n || a.text.localeCompare(b.text)).filter((x) => {
    const r = say(x.text, opts).items;
    return r.length === 1 && r[0].kind === "did" && r[0].skill === x.id;
  }).slice(0, max).map((x) => x.text);
}
