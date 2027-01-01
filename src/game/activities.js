// Everyday things you can log under "I did something": "did the dishes", "sat outside", "played football".
// Each one counts for a skill (game/guild.js), with a usual level and length you can still change.
// Search finds them by name or by the extra words (synonyms, other ways to say it). Pure data and rules.
import { skillById } from "./guild";
import { EXERCISES } from "./gym";
import { searchAllMoves } from "./moves";

// [id, name, skill, level (p = play, t = train, h = push), minutes, extra words]
const RAW = [
  // Home and chores
  ["dishes", "Did the dishes", "chores", "p", 15, "washing up wash dishwasher plates kitchen"],
  ["dishwasher", "Emptied the dishwasher", "chores", "p", 5, "unload load dishes"],
  ["laundry", "Did the laundry", "chores", "p", 15, "washing clothes washing machine wash"],
  ["hangwash", "Hung up the washing", "chores", "p", 10, "laundry dry clothes drying rack"],
  ["fold", "Folded and put away clothes", "chores", "p", 10, "laundry clothes wardrobe closet"],
  ["iron", "Ironed clothes", "chores", "p", 15, "ironing shirts"],
  ["vacuum", "Vacuumed", "chores", "p", 15, "hoover hoovered vacuuming floor carpet"],
  ["mop", "Mopped the floor", "chores", "p", 15, "mopping floor clean"],
  ["sweep", "Swept the floor", "chores", "p", 10, "sweeping broom"],
  ["dust", "Dusted", "chores", "p", 10, "dusting shelves"],
  ["bathroom", "Cleaned the bathroom", "chores", "t", 20, "toilet shower sink bath scrub clean"],
  ["kitchen", "Cleaned the kitchen", "chores", "t", 20, "counter stove oven fridge clean wipe"],
  ["fridge", "Cleaned out the fridge", "chores", "p", 15, "fridge food old"],
  ["windows", "Cleaned the windows", "chores", "t", 20, "window glass"],
  ["trash", "Took out the trash", "chores", "p", 5, "rubbish garbage bin bins recycling waste"],
  ["recycling", "Sorted the recycling", "chores", "p", 5, "recycle paper glass plastic"],
  ["groceries", "Did the groceries", "chores", "p", 30, "shopping supermarket food shop store grocery"],
  ["putaway", "Put the groceries away", "chores", "p", 5, "shopping unpack"],
  ["sheets", "Changed the bed sheets", "chores", "p", 10, "bed linen bedding duvet pillow"],
  ["deepclean", "Deep cleaned", "chores", "h", 60, "spring clean big clean whole house apartment"],
  ["fix", "Fixed something", "chores", "t", 30, "repair repaired diy tool broken"],
  ["build", "Built furniture", "chores", "t", 45, "ikea assemble assembled diy"],
  ["bike_fix", "Fixed my bike", "chores", "t", 30, "bicycle tyre tire chain repair"],
  ["car", "Washed the car", "chores", "t", 30, "car wash clean"],
  ["pets", "Took care of the pet", "chores", "p", 15, "dog cat feed fed pet litter"],
  ["dogwalk", "Walked the dog", "walk", "p", 20, "dog walk"],
  ["babysit", "Looked after a sibling", "helphome", "t", 60, "babysitting brother sister kids"],
  ["helped", "Helped at home without being asked", "helphome", "p", 15, "helped parents mom mum dad chore unasked"],
  ["cookfam", "Cooked for the family", "cook", "t", 45, "dinner family cooked"],
  ["bedmade", "Made my bed", "tidy", "p", 2, "bed made"],
  ["room", "Cleaned my room", "tidy", "t", 20, "tidy tidied clean room bedroom"],
  ["desk", "Cleared my desk", "tidy", "p", 10, "desk tidy workspace"],
  ["declutter", "Decluttered", "tidy", "t", 30, "throw away give away declutter clutter"],
  ["wardrobe", "Sorted my wardrobe", "tidy", "t", 30, "clothes closet sort"],
  ["bag", "Packed my bag for tomorrow", "tidy", "p", 5, "school bag pack backpack"],
  ["plants", "Watered the plants", "garden", "p", 5, "water plants watering"],
  ["repot", "Repotted a plant", "garden", "p", 15, "repot pot soil"],
  ["weed", "Weeded the garden", "garden", "t", 30, "weeding garden"],
  ["mow", "Mowed the lawn", "garden", "t", 30, "grass lawn mowing"],
  ["plant", "Planted something", "garden", "p", 20, "seeds sow herbs vegetables"],
  ["leaves", "Raked leaves", "garden", "t", 30, "rake leaves autumn yard"],
  ["snow", "Shovelled snow", "garden", "t", 30, "snow shovel shoveled"],

  // Outside and nature
  ["satout", "Sat outside", "outside", "p", 20, "sit sitting outdoors garden balcony bench fresh air"],
  ["park", "Went to the park", "outside", "p", 30, "park green"],
  ["sun", "Sat in the sun", "outside", "p", 15, "sun sunshine sunbathe"],
  ["lunchout", "Ate outside", "outside", "p", 20, "lunch picnic outdoors"],
  ["picnic", "Had a picnic", "outside", "p", 60, "picnic park friends"],
  ["readout", "Read outside", "outside", "p", 30, "reading park bench"],
  ["beach", "Went to the beach", "outside", "p", 60, "sea ocean sand"],
  ["forest", "Walked in the forest", "outside", "t", 45, "woods forest bathing nature trees"],
  ["sunset", "Watched the sunset", "outside", "p", 15, "sunrise sky"],
  ["stars", "Looked at the stars", "outside", "p", 15, "stargazing night sky"],
  ["morninglight", "Got morning light", "light", "p", 10, "daylight sun morning outside"],
  ["camping", "Went camping", "outside", "h", 240, "camp tent night outside"],
  ["fishing", "Went fishing", "outside", "t", 90, "fish fishing rod"],
  ["nophoneout", "Outside without my phone", "outside", "t", 30, "no phone offline"],

  // Walking and moving around
  ["walked", "Went for a walk", "walk", "p", 30, "walk walked stroll"],
  ["walkschool", "Walked to school or work", "walk", "p", 20, "commute walked"],
  ["steps", "Hit my step goal", "walk", "t", 60, "steps 10000 10k"],
  ["stairs", "Took the stairs", "walk", "p", 5, "stairs lift elevator"],
  ["bikeschool", "Cycled to school or work", "cycle", "p", 20, "commute bike biked rode"],
  ["ride", "Went for a bike ride", "cycle", "t", 45, "bike biking ride rode cycling"],
  ["hiked", "Went hiking", "hike", "t", 120, "hike hiking trail mountain"],
  ["longwalk", "Long walk with hills", "hike", "t", 90, "hills climb walk"],
  ["jog", "Went for a jog", "running", "t", 25, "jog jogging run ran"],
  ["run", "Went for a run", "running", "t", 30, "run ran running"],
  ["intervals", "Ran intervals", "running", "h", 25, "intervals tempo fast speed track"],
  ["longrun", "Long run", "running", "h", 60, "long run endurance"],
  ["sprinted", "Did sprints", "sprints", "h", 20, "sprint sprinting sprints"],
  ["swam", "Went swimming", "swim", "t", 30, "swim swam pool laps"],
  ["openwater", "Swam outdoors", "swim", "t", 30, "lake sea open water"],
  ["skiproped", "Jumped rope", "rope", "t", 15, "skipping jump rope"],
  ["skated", "Went skating", "skate", "t", 30, "skate skateboard skating rollerblade"],
  ["iceskate", "Went ice skating", "skate", "p", 60, "ice skating rink"],
  ["climbed", "Went bouldering", "boulder", "h", 120, "climb climbing boulder bouldering"],
  ["ropeclimb", "Went rope climbing (lead or top rope)", "boulder", "h", 120, "climbing lead toprope top rope wall"],
  ["zone2ride", "Easy cardio", "zone2", "t", 30, "cardio elliptical rowing machine treadmill"],
  ["rowing", "Rowed", "rowing", "t", 30, "rowing row erg boat"],
  ["kayak", "Went kayaking", "zone2", "t", 60, "kayak canoe paddle sup"],
  ["roller", "Went rollerblading", "skate", "t", 45, "rollerblade inline skates"],

  // Sports and games with a ball
  ["footballed", "Played football", "football", "t", 60, "football soccer match kick ball"],
  ["basket", "Played basketball", "basketball", "t", 45, "basketball hoops shoot"],
  ["tennised", "Played tennis", "tennis", "t", 60, "tennis match"],
  ["padel", "Played padel", "tennis", "t", 60, "padel squash badminton racket"],
  ["tabletennis", "Played table tennis", "tabletennis", "p", 30, "ping pong table tennis"],
  ["volleyball", "Played volleyball", "volleyball", "t", 60, "volleyball beach"],
  ["hockey", "Hockey training", "hockey", "t", 90, "hockey field ice training practice"],
  ["hockeymatch", "Played a hockey match", "hockey", "h", 70, "hockey match game field ice"],
  ["golfed", "Played golf", "golf", "t", 120, "golf range holes"],
  ["putting", "Practised putting", "golf", "p", 20, "putting green chipping"],
  ["frisbee", "Threw a frisbee", "football", "p", 30, "frisbee ultimate catch"],
  ["surfed", "Went surfing", "surf", "t", 90, "surf surfing waves"],
  ["windsurfed", "Went windsurfing", "windsurf", "t", 90, "windsurf wind"],
  ["kitesurf", "Went kitesurfing", "windsurf", "t", 90, "kite kitesurf"],
  ["sailing", "Went sailing", "windsurf", "t", 120, "sail boat sailing"],
  ["skied", "Went skiing", "ski", "t", 180, "ski skiing slope piste"],
  ["snowboarded", "Went snowboarding", "snowboard", "t", 180, "snowboard snowboarding slope"],
  ["boxed", "Boxing training", "boxing", "h", 60, "boxing box sparring bag pads"],
  ["martial", "Martial arts class", "martial", "h", 60, "karate judo jiu jitsu bjj taekwondo kickboxing muay thai mma"],
  ["shadow", "Shadowboxing", "boxing", "t", 15, "shadow boxing"],
  ["sparring", "Sparring", "boxing", "h", 30, "spar sparred rounds fight"],
  ["kickbox", "Kickboxing", "martial", "h", 60, "kickboxing kick boxing k1"],
  ["muaythai", "Muay Thai", "martial", "h", 60, "muay thai thai boxing clinch"],
  ["mma", "MMA training", "martial", "h", 60, "mma mixed martial arts cage ufc"],
  ["bjj", "Jiu-jitsu (BJJ)", "martial", "h", 60, "bjj jiu jitsu jujitsu grappling rolling"],
  ["judo", "Judo", "martial", "h", 60, "judo throws"],
  ["karate", "Karate", "martial", "t", 60, "karate kata kumite"],
  ["taekwondo", "Taekwondo", "martial", "t", 60, "taekwondo tkd"],
  ["wrestling", "Wrestling", "martial", "h", 60, "wrestling wrestle"],
  ["capoeira", "Capoeira", "martial", "t", 60, "capoeira"],
  ["kendo", "Kendo", "martial", "t", 60, "kendo sword"],
  ["fencing", "Fencing", "martial", "t", 60, "fencing epee foil sabre sword"],
  ["squash", "Played squash", "tennis", "h", 45, "squash racket"],
  ["badminton", "Played badminton", "tennis", "t", 60, "badminton shuttle racket"],
  ["crossfit", "CrossFit class", "gym", "h", 60, "crossfit wod box"],
  ["bootcamp", "Bootcamp class", "gym", "h", 45, "bootcamp hiit circuit class"],
  ["hyrox", "Hyrox training", "running", "h", 60, "hyrox sled wall balls"],
  ["spinning", "Spinning class", "cycle", "h", 45, "spinning spin indoor cycling"],
  ["triathlon", "Triathlon training", "running", "h", 90, "triathlon swim bike run brick"],
  ["sup", "Stand-up paddling", "surf", "t", 60, "sup paddle board paddleboarding"],
  ["trampoline", "Trampoline", "parkour", "t", 45, "trampoline flips"],
  ["rugby", "Played rugby", "othersport", "h", 80, "rugby"],
  ["handball", "Played handball", "othersport", "t", 60, "handball"],
  ["amfootball", "American football", "othersport", "h", 90, "american football nfl gridiron"],
  ["lacrosse", "Played lacrosse", "othersport", "t", 60, "lacrosse"],
  ["cricket", "Played cricket", "othersport", "t", 120, "cricket bat"],
  ["baseball", "Played baseball", "othersport", "t", 90, "baseball softball"],
  ["waterpolo", "Water polo", "othersport", "h", 60, "water polo"],
  ["gymnastics", "Gymnastics", "othersport", "h", 90, "gymnastics turnen rings floor vault"],
  ["archery", "Archery", "othersport", "p", 60, "archery bow arrows"],
  ["riding", "Horse riding", "othersport", "t", 60, "horse riding equestrian"],
  ["karting", "Karting", "othersport", "p", 30, "karting go kart"],
  ["motocross", "Motocross", "othersport", "t", 60, "motocross dirt bike"],
  ["dodgeball", "Played dodgeball", "othersport", "p", 30, "dodgeball"],
  ["othersport", "Another sport", "othersport", "t", 60, "sport sports match game training"],

  // Dance and moves
  ["danced", "Danced", "dance", "p", 20, "dance dancing music"],
  ["danceclass", "Dance class", "dance", "t", 60, "dance lesson class salsa ballet hiphop"],
  ["party", "Danced at a party", "dance", "p", 60, "party club dancing"],
  ["breaked", "Breakdance practice", "breakdance", "t", 30, "breaking bboy toprock footwork freeze windmill"],
  ["juggled", "Juggled", "juggling", "p", 10, "juggle juggling balls"],
  ["balanced", "Balance practice", "balance", "p", 10, "balance slackline single leg"],
  ["slackline", "Walked a slackline", "balance", "t", 30, "slackline"],

  // Strength and the body
  ["gymdone", "Went to the gym", "gym", "h", 60, "gym weights lifting workout fitness"],
  ["homeworkout", "Home workout", "core", "t", 20, "workout home bodyweight exercise"],
  ["calisthenics", "Calisthenics session", "pushups", "h", 45, "calisthenics bar street workout park"],
  ["pushdone", "Did push-ups", "pushups", "t", 10, "push ups pushups press ups"],
  ["pulldone", "Did pull-ups", "pullups", "t", 10, "pull ups pullups chin ups"],
  ["abs", "Ab workout", "core", "t", 15, "abs core sit ups situps crunches plank six pack"],
  ["situps", "Did sit-ups", "core", "t", 10, "situps sit ups crunches"],
  ["handstanded", "Handstand practice", "handstand", "t", 15, "handstand wall inversion"],
  ["planched", "Planche practice", "planche", "h", 15, "planche lean tuck"],
  ["levered", "Front lever practice", "frontlever", "h", 15, "front lever tuck"],
  ["kettle", "Kettlebell workout", "kettlebell", "t", 20, "kettlebell swings"],
  ["hangboard", "Hangboard session", "fingers", "h", 15, "hangboard fingerboard hangs fingers"],
  ["deadhang", "Dead hangs", "grip", "p", 5, "hang bar grip"],
  ["squats", "Did squats", "pistol", "t", 10, "squat squats legs"],
  ["plankdone", "Held a plank", "iso", "p", 5, "plank hold wall sit"],
  ["pilates", "Pilates", "core", "t", 30, "pilates reformer"],
  ["stretched", "Stretched", "stretch", "p", 10, "stretch stretching flexible"],
  ["splits", "Splits practice", "stretch", "t", 20, "splits flexibility"],
  ["foamroll", "Foam rolled", "stretch", "p", 10, "foam roller massage recovery"],
  ["yogadone", "Did yoga", "yoga", "t", 30, "yoga flow"],
  ["posturebreak", "Took a movement break", "posture", "p", 5, "break stand up desk move"],
  ["toes_done", "Foot strength", "toes", "p", 10, "feet barefoot toes"],

  // Food, sleep and health
  ["cooked", "Cooked a meal", "cook", "t", 30, "cook cooking dinner lunch meal recipe"],
  ["newrecipe", "Cooked something new", "cook", "t", 60, "new recipe tried cuisine"],
  ["baked", "Baked something", "cook", "t", 45, "bake baking bread cake cookies"],
  ["mealprep", "Prepped meals", "cook", "h", 60, "meal prep lunches"],
  ["breakfast", "Made a real breakfast", "cook", "p", 15, "breakfast eggs oats"],
  ["veggies", "Ate vegetables with my meals", "water", "p", 5, "vegetables veg salad fruit"],
  ["drank", "Drank enough water", "water", "p", 5, "water hydrate drink"],
  ["nosugar", "Skipped the sugar", "water", "p", 5, "no sugar soda candy sweets"],
  ["bedtime", "Went to bed on time", "sleep", "t", 10, "bed early sleep on time"],
  ["nap", "Took a short nap", "sleep", "p", 20, "nap power nap"],
  ["coldshowered", "Cold shower", "coldshower", "t", 5, "cold shower"],
  ["icebath", "Ice bath", "cold", "h", 5, "ice bath cold plunge"],
  ["coldswim", "Cold water swim", "cold", "h", 10, "winter swim cold sea"],
  ["sauna", "Sauna", "cold", "p", 20, "sauna steam heat"],
  ["screensoff", "Screens off before bed", "winddown", "t", 30, "no screens wind down"],
  ["selfcare", "Took care of myself", "winddown", "p", 15, "skincare bath self care shower"],

  // Mind
  ["meditated", "Meditated", "meditation", "t", 10, "meditate meditation mindfulness"],
  ["breathed", "Breathing exercise", "breath", "p", 5, "breathe breathing box"],
  ["journaled", "Wrote in my journal", "journal", "p", 10, "journal diary write"],
  ["grateful", "Wrote down what I'm grateful for", "gratitude", "p", 5, "gratitude thankful"],
  ["nophoned", "An hour without my phone", "nophone", "t", 60, "phone free offline digital detox"],
  ["silence", "Sat in silence", "silent", "p", 15, "silence quiet"],
  ["hardthing", "Did the thing I was avoiding", "hardfirst", "h", 30, "procrastinate avoid hard task"],
  ["resisted", "Resisted a craving", "craving", "t", 10, "craving urge resist delay"],
  ["philo", "Read philosophy", "philosophy", "t", 20, "philosophy stoic stoicism taoism"],
  ["budget", "Checked my spending", "money", "p", 15, "budget money spending bank finance"],
  ["weekplan", "Planned my week", "plan", "p", 15, "plan planning week schedule calendar agenda"],
  ["saved", "Put money aside", "money", "p", 5, "save saving savings"],
  ["bills", "Paid bills or did admin", "money", "p", 20, "bills admin taxes paperwork"],

  // Learning
  ["studied", "Studied", "study", "t", 45, "study studying homework revise revision exam"],
  ["homework", "Did my homework", "study", "t", 30, "homework assignment"],
  ["flashcards", "Did flashcards", "study", "p", 15, "flashcards anki quiz"],
  ["readbook", "Read a book", "reading", "t", 20, "read reading book novel"],
  ["podcast", "Listened to a podcast", "docu", "p", 30, "podcast audiobook"],
  ["documentary", "Watched a documentary", "docu", "p", 45, "documentary lecture ted talk"],
  ["chessed", "Played chess", "chess", "t", 20, "chess game puzzles"],
  ["puzzle", "Did a puzzle", "cube", "p", 20, "puzzle jigsaw sudoku crossword"],
  ["cubed", "Solved a Rubik's cube", "cube", "p", 15, "rubiks cube"],
  ["maths_done", "Practised maths", "maths", "t", 20, "math maths sums problems"],
  ["typed", "Typing practice", "typing", "p", 10, "typing keyboard"],
  ["coded", "Coded", "coding", "t", 30, "code coding programming app"],
  ["memorised", "Learned something by heart", "memory", "p", 15, "memorise memorize"],
  ["newword", "Learned a new word", "newwords", "p", 5, "word vocab vocabulary"],

  // Making things
  ["drew", "Drew something", "crafts", "p", 20, "draw drawing sketch art"],
  ["painted", "Painted", "crafts", "t", 45, "paint painting"],
  ["made", "Made something by hand", "crafts", "t", 45, "craft crafts knit knitting sew sewing woodwork"],
  ["wrote", "Wrote something", "writing", "t", 20, "write writing essay story blog"],
  ["poem", "Wrote a poem", "poetry", "p", 15, "poem poetry quote"],
  ["played", "Played an instrument", "music", "t", 20, "guitar piano drums violin instrument practice"],
  ["sang", "Sang", "music", "p", 15, "sing singing choir"],
  ["photos", "Took photos", "photo", "p", 20, "photos photography camera pictures"],
  ["learnedsong", "Learned a new song", "music", "t", 30, "song learn learned guitar piano chords"],
  ["letter", "Wrote a letter or a card", "writing", "p", 20, "letter card postcard handwritten"],

  // Going out: culture and days out
  ["museum", "Visited a museum", "docu", "t", 90, "museum gallery exhibition art history rijksmuseum"],
  ["concert", "Went to a concert", "music", "p", 120, "concert gig live music festival show"],
  ["theatre", "Went to the theatre", "docu", "p", 120, "theatre theater play musical opera ballet cabaret"],
  ["library", "Went to the library", "reading", "p", 60, "library books borrow"],
  ["citywalk", "Explored the city", "walk", "t", 90, "city explore wander sightseeing tour"],
  ["market", "Went to the market", "outside", "p", 45, "market farmers flea"],
  ["daytrip", "Went on a day trip", "outside", "t", 240, "trip day out excursion"],
  ["zoo", "Went to the zoo or aquarium", "outside", "p", 120, "zoo animals aquarium"],
  ["edited", "Edited photos or video", "photo", "t", 30, "edit editing video film"],

  // People
  ["called", "Called someone", "reachout", "t", 20, "call phone family friend grandma grandpa mom mum dad parents"],
  ["metfriend", "Met up with a friend", "reachout", "t", 60, "friend friends hang out met"],
  ["visited", "Visited family or a friend", "reachout", "t", 120, "visit visited grandparents grandma grandpa oma opa friend"],
  ["boardgame", "Played a board game", "reachout", "p", 60, "board game boardgames cards card game monopoly catan"],
  ["dinnerout", "Had dinner with people", "reachout", "p", 90, "dinner restaurant eat out friends family"],
  ["walktalk", "Went for a walk with someone", "walk", "p", 45, "walk friend talk"],
  ["tutored", "Helped someone with their homework", "kindness", "t", 30, "tutor tutoring explain homework help"],
  ["family", "Spent time with family", "reachout", "t", 60, "family parents mom mum dad brother sister dinner"],
  ["talkednew", "Talked to someone new", "conversation", "h", 10, "stranger new person"],
  ["complimented", "Gave a compliment", "compliment", "p", 5, "compliment"],
  ["kind", "Did something kind", "kindness", "p", 10, "kind kindness favour favor help"],
  ["thanked", "Sent a thank-you", "thanks", "p", 10, "thank you thanks"],
  ["listened", "Really listened to someone", "listen", "p", 15, "listen listening"],
  ["organised", "Organised something with friends", "plan", "t", 15, "plan organise organize event"],
  ["presented", "Gave a presentation", "speaking", "h", 15, "presentation speech talk"],
  ["debated", "Debated", "debate", "h", 30, "debate argument rebuttal"],
  ["focusblock", "Did a deep-work block", "deepwork", "h", 50, "focus deep work lock in concentrated"],
  ["cpr", "Practised first aid", "firstaid", "t", 15, "first aid cpr ehbo"],
  ["parkoured", "Parkour session", "parkour", "h", 30, "parkour freerunning vault"],
  ["volunteered", "Volunteered", "volunteer", "t", 60, "volunteer charity food bank"],
  ["helpedsomeone", "Helped someone out", "volunteer", "p", 30, "helped neighbour neighbor move"],
];

const LEVEL = { p: "play", t: "train", h: "push" };
export const ACTIVITIES = RAW.filter(([, , skill]) => skillById[skill]).map(([id, name, skill, lv, minutes, words]) => ({ id, name, skill, level: LEVEL[lv], minutes, words }));
export const activityById = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));

// Shown before you type: the everyday things people log most.
export const EVERYDAY = ["dishes", "room", "laundry", "walked", "satout", "cooked", "groceries", "trash", "called", "readbook", "stretched", "plants"];

// The skill an exercise counts for when you log it on its own (searching "plank" in "I did something").
// Squats and lunges at home count where the home leg quest counts (they used to count as the gym).
const EX_SKILL = { push: "pushups", pull: "pullups", core: "core", grip: "grip", stretch: "stretch", cardio: "rope", skill: "handstand", legs: "pistol" };
const EX_EXACT = { bottleLateral: "gym", backpackShrug: "gym", pistol: "pistol", wallSit: "iso", plank: "iso", sidePlank: "iso", plancheLean: "planche", tuckPlanche: "planche", pseudoPlanche: "planche", tuckFrontLever: "frontlever", tuckFlRaise: "frontlever", fingertipPushup: "fingers", riceBucket: "fingers", fingerExt: "fingers", towelHang: "fingers", deadHang: "grip", burpee: "zone2", jumpingJack: "zone2", highKnees: "zone2" };
export const exerciseSkill = (e) => EX_EXACT[e.id] ?? (e.place === "gym" ? "gym" : EX_SKILL[e.cat] ?? "gym");

// "dishes" → "dish", "walked" → "walk", "cleaning" → "clean": close enough for search.
const stem = (w) => w.replace(/ies$/, "y").replace(/(ings?|ed|es|s)$/, (m) => (w.length - m.length >= 3 ? "" : m));
const words = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

// Words people type around what they did ("I learned Japanese for 30 min", "ran 5k"): ignored when matching,
// unless that's all there is.
const FILLER = new Set(["i", "a", "an", "the", "my", "some", "for", "with", "and", "did", "do", "went", "had", "have", "was", "learned", "learning", "learnt", "practised", "practiced", "practice", "practise", "today", "min", "mins", "minutes", "hour", "hours", "h", "km", "k", "bit", "little", "again"]);
const queryWords = (query) => {
  const all = words(query);
  const kept = all.filter((w) => !FILLER.has(w) && !/^\d+(k|km|m|min|mins|h|x)?$/.test(w));
  return kept.length ? kept : all;
};

// How well a query fits a name plus extra words: 0 = name starts with it … 3 = an extra word starts with it.
// Every word you type has to fit something. null = no match.
function fit(query, name, extra) {
  const q = queryWords(query);
  if (!q.length) return null;
  // "benchpress" fits "Bench press".
  if (q.length === 1 && q[0].length >= 5 && words(name).join("").startsWith(q[0])) return 0;
  const nw = words(name);
  const all = [...nw, ...words(extra)];
  const stems = all.map(stem);
  let score = 0;
  for (const w of q) {
    const s = stem(w);
    if (nw.some((x) => x.startsWith(w))) continue;
    // A short stem only counts when it's the whole word ("sing" isn't "single").
    if (all.some((x) => (w.length >= 4 ? x.startsWith(w) : x === w)) || stems.some((x) => x === s || (s.length >= 5 && x.startsWith(s)))) { score = Math.max(score, 2); continue; }
    return null;
  }
  // A whole word of the name ("ski" → Skiing, "gym" → Gym) beats a word that only starts like it (Skipped…).
  const exact = q.every((w) => nw.some((x) => stem(x) === stem(w))) ? 0.5 : 0;
  // ("park" is the park, not the start of Parkour.)
  if (score === 0 && String(name).toLowerCase().startsWith(String(query).trim().toLowerCase())) return exact ? 0 - exact : 0.55;
  return (score || 1) - exact;
}

// Search everything you can log: activities, skills and single exercises. Best first.
// aliases(skill) gives a skill's extra search words (game/custom.js).
export function searchDid(query, aliases = () => "", max = 14) {
  const skillAliases = aliases;
  if (String(query ?? "").trim().length < 2) return [];
  const out = [];
  for (const a of ACTIVITIES) {
    // Its own words first; matching only its skill's name ("chores" → the dishes) ranks lower.
    const own = fit(query, a.name, a.words);
    const f = own ?? (fit(query, skillById[a.skill].name, skillAliases(a.skill)) != null ? 3 : null);
    if (f != null) out.push({ kind: "act", id: a.id, label: a.name, skill: a.skill, score: f });
  }
  for (const sk of Object.values(skillById)) { const f = fit(query, sk.name, aliases(sk.id)); if (f != null) out.push({ kind: "skill", id: sk.id, label: sk.name, skill: sk.id, score: f + 0.5 }); }
  for (const r of searchAllMoves(query)) out.push({ kind: "move", id: r.move.id, label: r.move.name, skill: r.skill, score: r.score + 0.6 });
  for (const e of EXERCISES) { const f = fit(query, e.name, e.cat); if (f != null) out.push({ kind: "ex", id: e.id, label: e.name, skill: exerciseSkill(e), score: f + 0.7 }); }
  return out.sort((a, b) => a.score - b.score || a.label.length - b.label.length).slice(0, max);
}

// Skills that fit a few words you typed ("Pass my exams" → Studying): the whole text first, then each longer word.
export function skillsFor(text, aliases = () => "", max = 4) {
  const q = String(text ?? "").trim();
  if (q.length < 2) return [];
  const tries = [q, ...q.split(/\s+/).filter((w) => w.length >= 4)];
  const out = [];
  for (const x of tries) for (const r of searchDid(x, aliases, 10)) if ((r.kind === "skill" || r.kind === "act") && !out.includes(r.skill)) out.push(r.skill);
  return out.slice(0, max);
}
