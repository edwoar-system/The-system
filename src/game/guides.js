// Skill guides you read in the app: step by step, with the moves, algorithms and a practice plan.
// A guide has steps ({ title, body, code?, practice? }) and optionally moves (a library, e.g. breaking),
// each with what it is, what it builds on, a progression and a plan. "Practise this" puts a move in the
// skill's Your way focus, so its quests are about that move. Links to video searches for anything visual.

const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export const GUIDES = {
  cube: {
    intro: "The beginner's layer method: solve the white face, then the middle, then yellow. Seven steps and about six short move sequences (algorithms). Most people solve their first cube within a week of 20-minute sessions.",
    video: yt("rubik's cube beginner method tutorial"),
    steps: [
      { title: "Learn the notation", body: "Hold the cube with one face toward you. Each letter turns one face a quarter turn clockwise, as if you were looking straight at that face: F front, B back, R right, L left, U up (top), D down (bottom). A ' (prime) means counter-clockwise; a 2 means turn twice. The centres never move: they tell you each face's colour.", code: "R = right face, clockwise (away from you on top)\nR' = right face, counter-clockwise\nU2 = top face, two quarter turns", practice: "Do R U R' U' six times in a row. The cube comes back solved. That's your first algorithm." },
      { title: "1. White cross", body: "Hold white on top. Get the four white edge pieces around the white centre so that their side colours also match the side centres. Easiest way, the daisy: put the yellow centre on top and bring the four white edges around it (white facing up). Then for each one, turn the top until its side colour matches the centre below it, and do F2 to send it down to the white side.", practice: "Do the cross five times from a scramble without looking anything up." },
      { title: "2. White corners", body: "Keep white on the bottom now. Find a white corner in the top layer. Turn the top until the corner sits right above the spot where it belongs (its three colours match the three centres around that spot), with the spot at front-right-bottom. Then repeat R U R' U' until the corner drops in with white facing down. It takes 1, 3 or 5 repeats.", code: "R U R' U'  (repeat until the corner is solved)", practice: "Finish the first layer three times. Check the sides: every side should show a little T of matching colours." },
      { title: "3. Middle layer", body: "Find an edge in the top layer without yellow. Turn the top so its front colour matches the front centre, making an upside-down T. If the top colour of the edge matches the right centre, use the right algorithm; if it matches the left centre, use the left one. If an edge is stuck in the middle layer the wrong way, use either algorithm once to pop it out, then insert it properly.", code: "To the right: U R U' R' U' F' U F\nTo the left:  U' L' U L U F U' F'", practice: "Solve the first two layers twice. This is the hardest step to remember; say the moves out loud." },
      { title: "4. Yellow cross", body: "Yellow is on top now. Look at the yellow edges only (ignore corners). You'll see a dot, an L shape, a line or a cross. Use one algorithm: with an L, hold it at the back-left (like 9 o'clock to 12 o'clock); with a line, hold it horizontal. A dot needs the algorithm, then it becomes an L or line, then do it again.", code: "F R U R' U' F'", practice: "Make the yellow cross from all three starting shapes." },
      { title: "5. Match the yellow edges", body: "Turn the top until two yellow edges match their side centres. If they're next to each other, hold one matched edge at the back and the other on the right, and do the algorithm. If they're opposite, do the algorithm once from any side, then try again.", code: "R U R' U R U2 R' U", practice: "Get all four edges matching." },
      { title: "6. Put the yellow corners in place", body: "Find a corner that is in the right spot (its colours belong there, even if twisted). Hold it at front-right-top and do the algorithm until all four corners are in their right spots. If no corner is right, do it once from anywhere first.", code: "U R U' L' U R' U' L", practice: "Get the corners in place without worrying about twists." },
      { title: "7. Twist the yellow corners", body: "Keep yellow on top and hold a corner whose yellow isn't facing up at front-right-top. Repeat R' D' R D until that corner's yellow faces up. The rest of the cube will look scrambled: don't panic, and don't turn the whole cube. Then turn only the top layer (U) to bring the next untwisted corner to front-right-top and repeat. At the end the cube fixes itself.", code: "R' D' R D  (repeat, 2 or 4 times per corner)\nthen U to the next corner", practice: "Your first full solve. Time it. Under 3 minutes is a great first goal." },
      { title: "What's next: faster methods", body: "Once you can solve it, speed comes from the CFOP method: Cross, F2L (first two layers together, about 41 intuitive cases), OLL (57 cases to make the top yellow) and PLL (21 cases to finish). Start with 2-look OLL (10 algorithms) and 2-look PLL (6 algorithms), so 16 algorithms instead of 78. Sub-60 seconds is very doable with that; sub-20 takes full F2L.", practice: "Learn one new algorithm a week. Drill it 20 times a day until you don't think about it." },
    ],
  },
  juggling: {
    intro: "The 3-ball cascade: the basic juggling pattern. Each ball goes in an arc to about eye level and is caught by the other hand. Most people get their first 10 catches within a week of 10-minute daily practice.",
    video: yt("how to juggle 3 balls cascade tutorial"),
    steps: [
      { title: "1. One ball", body: "Toss one ball from hand to hand in an arc that peaks just above your eyes, a little in front of you. Catch it low, near your hip, and throw it back from the same height. Throws should land in the other hand without you reaching.", practice: "50 tosses where the ball peaks at the same height every time." },
      { title: "2. Two balls: the exchange", body: "One ball in each hand. Throw the right one. When it reaches the top, throw the left one under it. Catch, catch. Say it: throw, throw, catch, catch. Then start with the left hand too.", practice: "20 clean exchanges starting right, 20 starting left." },
      { title: "3. Three balls: the flash", body: "Two balls in your dominant hand, one in the other. Throw from the hand with two. When it peaks, throw from the other hand. When that one peaks, throw the last one. Catch all three. That's a flash: three throws, three catches. Stop there.", practice: "Get 5 clean flashes in a row." },
      { title: "4. Keep going", body: "Now do a flash and throw one more ball, then stop: 4 catches. Then 5, then 6. Each time a ball peaks, the next one goes. Look at the top of the arcs, not your hands. Practise standing in front of your bed, so dropped balls don't roll away.", practice: "Count your best run every session. Goal: 10, then 30, then 100 catches." },
      { title: "5. Fixing problems", body: "Walking forward: your throws go forward. Throw a bit more toward yourself, or practise facing a wall. Balls crashing in the air: throw the second ball under and inside the first. Rushing: your throws are too low; throw higher to buy time.", practice: "Film 30 seconds and check one thing: are the peaks all the same height?" },
      { title: "What's next", body: "Reverse cascade (throws go over the top instead of underneath), columns, the shower, tennis (one ball goes over the top), and Mills Mess (crossing arms). Four balls is two balls in each hand, each hand juggling its own circle (the fountain).", practice: "Pick one trick and give it a week." },
    ],
  },
  handstand: {
    intro: "From wall to freestanding. Short, perfect holds beat long sloppy ones. Warm up your wrists every time.",
    video: yt("handstand progression for beginners"),
    steps: [
      { title: "1. Wrists and shoulders", body: "Wrist circles, rocking on your hands in a push-up position, and shoulder rolls. 2 minutes before every session. Your hands push the floor actively: fingers spread, pressure through the fingertips.", practice: "Every session, every time." },
      { title: "2. Chest-to-wall hold", body: "Walk your feet up the wall, facing it, until your body is straight and your nose is close to the wall. Push tall through the shoulders, squeeze your legs and glutes, look at your hands. This teaches the straight line.", practice: "5 holds of 20–30 s. Goal: 60 s." },
      { title: "3. Kick-ups and bail", body: "Learn to fall first: from a handstand, step one hand forward and cartwheel out. Then practise kicking up with your back to a wall from a lunge, light enough that your heels barely touch.", practice: "10 kick-ups that just reach the wall, and 5 bails per session." },
      { title: "4. Heel pulls", body: "Kick up to the wall, then gently pull one heel off, then both, balancing with your fingers. Fingers press when you fall forward over your hands; the heel of your hand presses when you fall back.", practice: "5 tries of 2–5 s off the wall." },
      { title: "5. Freestanding", body: "Kick up in open space. Most of the balance is in your fingers and a tight body. Count every hold over 3 s.", practice: "10 minutes of attempts. Track your best hold." },
      { title: "What's next", body: "Straddle and tuck presses, handstand push-ups (start with pike push-ups), one-arm shifts, and the 90° hold variations: press to handstand from an L-sit or straddle. These lead toward planche and breaking freezes.", practice: "Add one press drill once you hold 30 s free." },
    ],
  },
  breakdance: {
    intro: "Breaking has four parts: toprock (dancing standing up), footwork (on the floor, on your hands), freezes (holding a pose) and power moves (spins). Learn a bit of each; freezes and footwork make power moves much easier. 10 minutes a day on one move works better than an hour once a week.",
    video: yt("breaking basics for beginners"),
    steps: [
      { title: "1. Toprock", body: "Start with the Indian step: cross one foot in front of the other while stepping to the beat, arms open and relaxed. Rhythm before style.", practice: "Two songs of toprock, every session, to warm up." },
      { title: "2. Footwork", body: "The six-step is the basic footwork pattern on your hands and feet, going around in a circle. Then the three-step and CCs.", practice: "Ten clean six-steps in a row." },
      { title: "3. Freezes", body: "Baby freeze first: it's the base for many power moves. Then chair freeze, turtle freeze and headstand freezes.", practice: "Hold each freeze 5 s, 5 times." },
      { title: "4. Power moves", body: "Backspin, then windmill (via baby mills), then flares, headspins and 2000s. Each one has a progression below.", practice: "Pick one power move and give it 10 minutes a day." },
    ],
    moves: [
      { id: "indian", name: "Indian step", kind: "Toprock", weeks: 1, builds: [], what: "The basic toprock: stepping in place to the beat, crossing one foot in front of the other.", steps: ["Step your right foot forward and across to the left, then back.", "Step your left foot forward and across to the right, then back.", "Add a small kick or hop between steps and let your arms open.", "Do it to music; stay on the beat."] },
      { id: "sixstep", name: "Six-step", kind: "Footwork", weeks: 3, builds: [], what: "The base footwork pattern: six steps around in a circle with your hands on the floor.", steps: ["Start crouched, hands on the floor.", "Learn steps 1–3 (kick out, cross, open), then 4–6 (cross back, kick, return).", "Go slow until it flows without stopping.", "Then do it in both directions."] },
      { id: "babyfreeze", name: "Baby freeze", kind: "Freeze", weeks: 2, builds: [{ skill: "core" }], what: "Balance on your hands with one knee on the back of your elbow and your head on the floor, legs up.", steps: ["Hands on the floor, shoulder width.", "Put your right knee on the back of your right elbow.", "Lower the side of your head to the floor.", "Lift your feet and hold."] },
      { id: "chair", name: "Chair freeze", kind: "Freeze", weeks: 3, builds: [{ move: "babyfreeze" }, { skill: "core" }], what: "Balanced on one hand with your elbow in your hip, body arched, legs in a seated shape.", steps: ["Sit, place one hand behind you with the elbow pushed into your side.", "Lift your hips and arch your back.", "Place your head lightly for support, then take it away.", "Hold with one foot on the floor, then lift both."] },
      { id: "turtle", name: "Turtle", kind: "Freeze and power", weeks: 4, builds: [{ move: "babyfreeze" }, { skill: "core" }], what: "Balanced on both hands with your elbows in your stomach, body flat like a table; turtles walk around in a circle.", steps: ["Hands on the floor, elbows into your stomach, near the hips.", "Lean forward until your feet lift: turtle freeze.", "Shift weight from hand to hand.", "Hop around in a circle on your hands: turtle."] },
      { id: "backspin", name: "Backspin", kind: "Power", weeks: 2, builds: [], what: "Spinning on your upper back with your legs tucked or straight.", steps: ["Sit, roll onto your upper back with knees tucked.", "Push off with one hand and swing your legs to start the spin.", "Tuck tight to spin faster.", "Then extend the legs for style."] },
      { id: "windmill", name: "Windmill", kind: "Power", weeks: 10, builds: [{ move: "babyfreeze" }, { move: "backspin" }, { skill: "core" }], what: "Continuous rolling from chest to back with legs in a wide V, spinning around.", steps: ["Baby freeze to backspin rolls: from baby freeze, roll onto your upper back and keep the legs wide.", "Baby mills: windmill with your knee touching the elbow each turn.", "Push hard with the hands and whip your top leg.", "Open the legs and stay on the chest-to-back line."] },
      { id: "flare", name: "Flare", kind: "Power", weeks: 20, builds: [{ skill: "core" }, { skill: "stretch" }, { skill: "dips" }], what: "Circling legs in a wide straddle, swinging around the body while balancing on alternating hands (from gymnastics' Thomas flair).", steps: ["Straddle flexibility and strong triceps first (L-sit, dips).", "Flare kicks: practise the leg circle with a push from one hand.", "Flares with support (a soft surface, a friend spotting your hips).", "One flare, then link two."] },
      { id: "headspin", name: "Headspin", kind: "Power", weeks: 12, builds: [{ skill: "handstand" }, { skill: "core" }], what: "Spinning on your head with your body straight in the air.", steps: ["Headstand against the wall, then free, with your hands as a tripod.", "Use a beanie or headspin cap to protect your head.", "Push with the hands to turn a quarter, then a half.", "Spin with tapping hands, then without."] },
      { id: "2000", name: "2000", kind: "Power", weeks: 10, builds: [{ skill: "handstand", rank: 2, note: "a 10 s freestanding handstand" }, { skill: "core" }, { skill: "stretch" }], what: "Spinning in a handstand position on both hands stacked on top of each other, legs up, like a spinning top. Named for its rarity when it appeared around 2000.", steps: ["Get a 10-second freestanding handstand first (wrist strength and balance).", "Practise a handstand with your hands close together, then one on top of the other.", "Kick into the handstand with a twist so you turn a quarter, landing on your feet.", "Turn a half, then a full rotation, keeping your body straight and hips over hands.", "Then link rotations and work on more."], plan: "10 minutes a day: 3 minutes of handstand holds, 7 minutes of 2000 kicks." },
      { id: "airflare", name: "Air flare", kind: "Power", weeks: 40, builds: [{ move: "flare" }, { skill: "handstand" }, { skill: "core" }], what: "An advanced move: the body flips around in the air, landing on alternating hands, legs in a straddle. Years of training for most people.", steps: ["Solid flares and handstands first.", "Learn the 'air chair' and tap drills on a soft surface.", "Rotations with a spotter or a mat.", "Link them."] },
    ],
  },
  skate: {
    intro: "Skateboarding basics. With a board trainer at home (a board on carpet or a trainer rail, or with the wheels blocked), you can drill pop and foot movement safely before taking it outside.",
    video: yt("skateboard ollie tutorial for beginners"),
    steps: [
      { title: "1. Stance and pushing", body: "Find out if you're regular (left foot forward) or goofy (right foot forward). Push with your back foot, keep your front foot over the front bolts, knees bent.", practice: "Push around for 10 minutes until it feels natural." },
      { title: "2. Ollie", body: "Back foot on the tail, front foot in the middle. Snap the tail down hard, jump, and slide your front foot up toward the nose so the board levels in the air. Bring your knees up, land with both feet over the bolts.", practice: "On the trainer at home: 3 sets of 10 ollies. Count clean landings." },
      { title: "3. Nollie", body: "The ollie, mirrored: pop the nose with your front foot and slide your back foot up toward the tail.", practice: "3 sets of 10 on the trainer." },
      { title: "4. Shuvit and 360 shuvit", body: "Scoop the tail behind you so the board spins 180° under you without flipping, and jump over it. A 360 shuvit is a bigger scoop for a full turn.", practice: "10 pop shuvits, then 10 tries of the 360." },
      { title: "5. Kickflip", body: "Like an ollie, but your front foot flicks off the heel-side edge of the nose so the board flips. Catch it with your back foot first.", practice: "20 tries on the trainer. Watch where your front foot leaves the board." },
    ],
  },
  planche: {
    intro: "The planche: holding your body straight and horizontal above the floor, on straight arms. It takes most people years. Tendons and wrists adapt slower than muscles, so short perfect holds, a lot of patience, and never train through wrist pain.",
    video: yt("planche progression tutorial"),
    steps: [
      { title: "1. Planche lean", body: "Push-up position, fingers turned out, arms straight. Lean forward until your shoulders are well past your hands. Round your upper back (protract) and keep your body straight.", practice: "5 holds of 20 s, leaning a little further each week." },
      { title: "2. Frog stand and tuck", body: "Frog stand: knees on the backs of your elbows, balance on your hands. Then tuck planche: knees tucked to your chest, feet off the floor, arms straight, hips high.", practice: "Tuck planche: 6 holds of 5–10 s." },
      { title: "3. Advanced tuck", body: "Like the tuck, but your back is flat and hips are at shoulder height, knees further from your chest.", practice: "6 holds of 5–8 s." },
      { title: "4. Straddle and full", body: "Open your legs wide (straddle) to shorten the lever, then bring them together (full). Pseudo planche push-ups and planche push-up negatives build the strength.", practice: "Holds of 3–5 s, plus 3 sets of 5 pseudo planche push-ups." },
    ],
  },
  frontlever: {
    intro: "The front lever: hanging from a bar with your body straight and horizontal, face up. A pull strength skill: lats, core and grip.",
    video: yt("front lever progression tutorial"),
    steps: [
      { title: "1. Active hangs and scapula pulls", body: "Hang with straight arms and pull your shoulder blades down and back, without bending the arms.", practice: "3 sets of 10 scapula pulls." },
      { title: "2. Tuck front lever", body: "Pull your knees to your chest and lift your hips until your back is horizontal, arms straight. Push the bar down toward your hips.", practice: "6 holds of 10 s." },
      { title: "3. Advanced tuck and one leg", body: "Flatten your back (advanced tuck), then extend one leg.", practice: "6 holds of 5–8 s." },
      { title: "4. Straddle and full", body: "Open the legs wide, then together. Front lever raises and negatives build strength between holds.", practice: "Holds of 3–5 s plus 3 sets of 5 tuck raises." },
    ],
  },
};


// Starter guides (Dec 2026): the first weeks of a skill, so you can start it right here.
Object.assign(GUIDES, {
  running: {
    intro: "From nothing to 5 km in about 8 weeks, three runs a week. The secret is running slower than you think: slow enough to talk in full sentences.",
    video: yt("how to start running beginner form"),
    steps: [
      { title: "1. Slow is the pace", body: "Any comfortable trainers are fine to start. Run so slowly that you could talk; if you can't, walk. Short, quick steps under your hips; land softly. Walk 5 minutes first, every time.", practice: "One 20-minute walk with three 1-minute jogs in it." },
      { title: "2. Weeks 1–2: run, walk", body: "1 minute running, 2 minutes walking, 8 times (24 minutes). Three times a week with a day off in between.", practice: "Three run-walks this week." },
      { title: "3. Weeks 3–4: longer runs", body: "3 minutes running, 1–2 minutes walking, 6 times. If a session felt hard, repeat that week: that's normal, not failing.", practice: "Three sessions; note how the last one felt (easy, okay, hard)." },
      { title: "4. Weeks 5–6: a few long ones", body: "Runs of 5, 8, then 10 minutes with 2–3 minutes walking between. Your breathing should still let you talk.", practice: "Run 10 minutes without stopping." },
      { title: "5. Weeks 7–8: 5 km", body: "20, 25, then 30 minutes of easy running. At an easy pace that's about 4–5 km. Then run 5 km once, as slowly as you like.", practice: "Your first 5 km. Log it with the time." },
      { title: "Rules that keep you running", body: "Add at most about 10% a week. Sore muscles are fine; a sharp pain, or pain that changes how you run, means stop and rest (shins and knees complain first when you add too fast). Sleep and a rest day are part of the plan.", practice: "Keep one rest day after every run day for the first two months." },
      { title: "What's next", body: "Strides (four 20-second fast runs at the end of an easy run), one slightly faster run a week, then 10 km. Most of your running stays easy, even for fast runners.", practice: "Add 4 strides to one run this week." },
    ],
  },
  meditation: {
    intro: "Two weeks to a habit. Meditation is not emptying your mind: it's noticing you drifted and coming back. Every return is one rep.",
    video: yt("how to meditate for beginners breath"),
    steps: [
      { title: "1. Sit", body: "On a chair or cushion, back upright but not stiff, hands resting. Eyes closed or looking softly at the floor. Set a timer for 5 minutes so you never check the clock.", practice: "5 minutes, once, today." },
      { title: "2. The breath as an anchor", body: "Feel the breath where it's clearest: the nose, the chest or the belly. Count each out-breath, 1 to 10, then start again. Lost count? Start at 1. No judging.", practice: "5 minutes of counting, every day this week." },
      { title: "3. Drifting is the exercise", body: "Your mind will wander a hundred times. When you notice, say 'thinking' in your head and go back to the breath. That moment of noticing is the whole skill getting stronger.", practice: "Count how many times you came back. More is good." },
      { title: "4. A body scan for the evening", body: "Lying down, move your attention slowly from your toes to your head, a few breaths per part. Notice, don't fix. Great before sleep.", practice: "One 10-minute scan this week." },
      { title: "5. Same time, a little longer", body: "Hang it on something you already do (after brushing your teeth). Go from 5 to 10 minutes after a week or two, then 15. Daily and short beats long and rare.", practice: "7 days in a row, any length." },
      { title: "What's next", body: "Walking meditation (feel each step), loving-kindness (wishing yourself and others well), and open awareness (noticing sounds and thoughts come and go without picking one).", practice: "Try one new kind for a week." },
    ],
  },
  boulder: {
    intro: "Your first month of bouldering: falling safely, using your feet, and climbing with straight arms. Technique beats strength for a long time.",
    video: yt("bouldering technique for beginners footwork"),
    steps: [
      { title: "1. Falling and climbing down", body: "Before anything: land on both feet with bent knees and roll back onto your bum, arms in. Climb down when you can instead of jumping. Look below you before you fall.", practice: "Three practice falls from low on the wall." },
      { title: "2. Easiest colours first", body: "Start on the easiest grades in the gym and climb lots of them. Volume on easy routes teaches movement much faster than fighting one hard one.", practice: "10 easy problems in a session." },
      { title: "3. Feet first", body: "Look at the foothold until your toe is on it. Use the tip of the shoe, not the middle. Quiet feet: if your foot makes a noise, you placed it sloppily.", practice: "Climb an easy problem making no noise with your feet." },
      { title: "4. Straight arms, hips in", body: "Hang on straight arms (bones, not muscles) and push with your legs. Keep your hips close to the wall; turn a hip in to reach further.", practice: "Climb three problems with your arms as straight as you can." },
      { title: "5. Read it first, rest between", body: "From the ground, plan where each hand and foot goes. Rest 3–5 minutes between hard tries. Your fingers' tendons get strong slowly: no hangboard or campusing in your first year, and finger pain means stop.", practice: "Plan one problem from the ground, then climb it." },
      { title: "What's next", body: "Flagging (a leg out for balance), heel hooks, drop knees and toe hooks, then slabs (balance) and overhangs (body tension).", practice: "Pick one technique and look for problems that need it." },
    ],
  },
  rope: {
    intro: "Jump rope basics: the right length, small jumps, wrists doing the work. Then intervals and tricks.",
    video: yt("jump rope for beginners technique"),
    steps: [
      { title: "1. Rope length", body: "Stand on the middle of the rope: the handles should reach your armpits. Too long and it hits the floor early; too short and it catches your feet.", practice: "Adjust it once, properly." },
      { title: "2. The basic bounce", body: "Jump only 2–3 cm, on the balls of your feet, knees soft. Elbows close to your sides; the wrists turn the rope, not your arms.", practice: "30 seconds of jumping without the rope, then 20 jumps with it." },
      { title: "3. Build to a minute", body: "Sets of 20, 30, 50 jumps. When you trip, just start again. Rhythm comes in a few days.", practice: "One minute without stopping." },
      { title: "4. Intervals", body: "30 seconds on, 30 seconds off, 10 times. That's a real cardio session in 10 minutes.", practice: "One interval session this week." },
      { title: "5. Easy tricks", body: "The boxer skip (shift from foot to foot), side swings, running in place, then criss-cross. Double unders (the rope passes twice per jump) come last: jump a bit higher and spin faster for one turn.", practice: "Learn the boxer skip." },
      { title: "Go easy on your calves", body: "Calves and shins are sore the first weeks: start with 5–10 minutes, on a wooden floor or a mat rather than concrete.", practice: "Stretch your calves after each session." },
    ],
  },
  pullups: {
    intro: "Your first pull-up, then five. Hang, lower slowly, row: in a few weeks the pull-up comes.",
    video: yt("first pull up progression negatives"),
    steps: [
      { title: "1. Hang and pull your shoulders down", body: "Dead hang with straight arms, then scapula pulls: pull your shoulder blades down without bending your arms, so your body rises a little.", practice: "3 hangs of 20–30 s and 3 × 8 scapula pulls." },
      { title: "2. Negatives", body: "Jump or step up so your chin is over the bar. Lower yourself as slowly as you can, 3–5 seconds, all the way to straight arms.", practice: "3 sets of 3–5 slow negatives, twice a week." },
      { title: "3. Rows", body: "Under a sturdy table or a low bar, body straight, pull your chest to it. The lower your body, the harder.", practice: "3 × 8–12 rows." },
      { title: "4. Help from a band or a friend", body: "A resistance band under one foot or knee, or a friend holding your feet, takes some weight. Use the lightest help you can.", practice: "3 × 5 assisted pull-ups." },
      { title: "5. Test every two weeks", body: "From a dead hang, chin over the bar, no kicking. One counts. Not yet? Keep the plan: it usually takes 4–10 weeks.", practice: "Test, log it, and keep going." },
      { title: "After the first one", body: "Grease the groove: single pull-ups a few times through the day, never to failure. Then sets of 2–3. Goal: 3 × 5. Then try the variations (chin-ups, wide, archer).", practice: "5 single pull-ups spread over a day." },
    ],
  },
  cook: {
    intro: "Five basics that cover most home cooking: knife, heat, salt and acid, five base dishes, and planning.",
    video: yt("basic cooking skills for beginners"),
    steps: [
      { title: "1. The knife", body: "Claw grip: fingertips curled in, knuckles guiding the blade. Rock the knife instead of chopping. Learn to dice an onion: halve it, slice toward the root, then across.", practice: "Dice one onion slowly and evenly." },
      { title: "2. Heat", body: "Heat the pan before the oil, and the oil before the food. Don't crowd the pan: food steams instead of browning. Golden brown is flavour.", practice: "Fry something until it's properly golden, not grey." },
      { title: "3. Salt and acid", body: "Salt a little at every stage and taste as you go. A squeeze of lemon or a dash of vinegar at the end wakes a flat dish up.", practice: "Taste a dish before and after a little lemon." },
      { title: "4. Five base dishes", body: "An omelette, rice with a stir-fry, pasta with a tomato sauce, roast vegetables, and a soup. Each one teaches a technique you'll reuse everywhere.", practice: "Cook one of the five this week." },
      { title: "5. Plan and cook double", body: "Plan three meals, shop once, cook twice the amount and keep leftovers. Cooking gets easy when it's a routine.", practice: "One meal cooked double this week." },
      { title: "What's next", body: "One new recipe a week. Change one thing each time you repeat a dish (a spice, an herb), and you'll start cooking without recipes.", practice: "Pick next week's new recipe now." },
    ],
  },
});

export const guideFor = (skill) => GUIDES[skill] ?? null;
export const moveById = (skill, id) => GUIDES[skill]?.moves?.find((m) => m.id === id) ?? null;
