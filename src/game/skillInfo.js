// More about each skill, on the skill page ("About this skill"): why it's worth it, how to start, tips,
// a common mistake, and safety where it matters. Format: "% skillId", then
//   W: why it's worth it   S: how to start   T: a tip (several)   M: a common mistake   !: safety
const SRC = `
% gym
W: Lifting weights builds muscle and bone, protects joints, improves sleep and mood, and is one of the best things you can do for long-term health.
S: Two or three full-body sessions a week with 5–6 basic lifts (squat, deadlift or hip hinge, press, row, pull-down). Light enough to do 8–12 clean reps.
T: Progressive overload: add a little weight or one rep when all sets feel solid.
T: Log your lifts; what gets measured gets better.
M: Ego lifting: too heavy with bad form. Form first, weight second.
!: Warm up, and stop if a joint (not a muscle) hurts.
% pushups
W: The classic bodyweight press: chest, shoulders, triceps and core, anywhere, no gear.
S: If 10 clean ones are hard, start on a bench or wall. Lower until your chest is a fist from the floor.
T: Elbows about 45° from your body, not flared out.
T: Grease the groove: a few easy sets spread over the day builds reps fast.
M: Sagging hips or half reps. A straight body and full range count; the rest doesn't.
% pullups
W: The best upper-body pulling exercise: back, biceps, grip, and the base of climbing and calisthenics.
S: Can't do one yet? Dead hangs, then slow negatives (jump up, lower in 5 s), then band-assisted.
T: Start every rep from straight arms; chin over the bar.
T: Squeeze your shoulder blades down before you pull.
M: Kipping and half reps when you're building strength.
% boulder
W: Climbing trains strength, problem solving and fear control at once, and the community is friendly.
S: Go to a bouldering gym with a friend, rent shoes, and climb the easiest colours first. Watch how others climb a problem.
T: Climb with your legs; arms straight when you can.
T: Rest 2–3 minutes between hard attempts.
M: Only pulling with arms. Footwork is most of climbing.
!: Learn to fall: land on your feet, bend knees, roll back. Fingers need time; don't hangboard in your first months.
% fingers
W: Strong fingers and tendons are the limit in climbing, and help grip in everything.
S: Start with hanging on big edges with feet supported. Tendons adapt slowly: months, not weeks.
T: Short hangs (7–10 s), long rests.
M: Too much too soon: finger pulleys tear easily.
!: Stop at any sharp pain in a finger.
% toes
W: Strong feet and toes improve balance, running, and protect knees and ankles.
S: Walk barefoot at home, do toe spreads, towel scrunches and calf raises.
T: Short barefoot walks on grass or sand.
M: Going from cushioned shoes to barefoot running overnight.
% pistol
W: A one-leg squat needs strength, balance and mobility together: great for legs without a gym.
S: Start with box pistols (sit down to a chair on one leg) and assisted ones holding a doorframe.
T: Keep the heel down; reach arms forward as a counterweight.
M: Letting the knee collapse inward.
% iso
W: Holds (plank, wall sit, hollow hold) build strength and control with little joint stress.
S: Pick 3 holds, 3 × 20–30 s each, a few times a week.
T: Breathe steadily during the hold.
M: Holding your breath and losing the position.
% core
W: A strong core protects your back and helps every sport and skill (handstand, climbing, running).
S: Planks, hollow holds, dead bugs and leg raises, 10–15 min, 3× a week.
T: Quality over quantity: slow, controlled reps.
M: Endless crunches instead of bracing and anti-rotation work.
% grip
W: Grip strength predicts health in old age and helps lifting, climbing and daily life.
S: Dead hangs, farmer's carries, and squeezing a towel or grip trainer.
T: Train grip at the end of a session.
M: Using straps for everything.
% dips
W: A big press for chest, shoulders and triceps on parallel bars or two chairs.
S: Start with bench dips or negatives; then full dips to 90° at the elbow.
T: Lean slightly forward for chest, upright for triceps.
!: Don't go too deep if your shoulders complain.
% handstand
W: Balance, shoulder strength and body control, and the gateway to many calisthenics and breaking moves.
S: Wall holds first (chest to wall), then kick-ups and short free attempts. 10–15 min a day beats an hour once a week.
T: Push the floor away; stack wrists, shoulders and hips.
T: Learn to bail: turn out like a cartwheel.
M: Banana back. Squeeze glutes and point toes for a straight line.
!: Warm up wrists every time.
% planche
W: One of the hardest calisthenics skills: huge shoulder and core strength.
S: Planche leans and frog stands first, then tuck planche. Expect months to years.
T: Protract your shoulders (round the upper back) and lock elbows.
M: Rushing progressions; tendons need time.
!: Wrist and elbow warm-up every session.
% frontlever
W: A pulling skill that builds a huge back and core.
S: Tuck lever holds and lever raises on a bar; then advanced tuck, one leg, straddle.
T: Keep arms straight; pull the bar towards your hips.
M: Bent arms that turn it into a row.
% kettlebell
W: Swings and get-ups train power, hips and endurance in short sessions.
S: Learn the hip hinge first; then two-hand swings with a moderate bell.
T: Power comes from the hips snapping, not the arms lifting.
!: Learn swings from a video or coach: rounded back = sore back.
% running
W: Simple, free, good for your heart, mood and sleep.
S: Run-walk: 1 min run, 2 min walk, ×10. Most runs easy enough to talk.
T: Increase weekly distance by no more than about 10%.
T: Good shoes and short, light steps.
M: Running every run fast.
% stretch
W: Flexibility helps movement, posture and skills like splits and handstands.
S: 10–15 min after training or in the evening, holding each stretch 30–60 s.
T: Breathe out into the stretch; never bounce.
M: Stretching cold muscles hard. Warm up first.
% skate
W: Balance, courage and creativity on a board; a whole culture and community.
S: Learn to push, turn and stop on flat ground before tricks. Then ollie.
T: Film yourself; you'll see what your feet really do.
!: Helmet when learning, wrist guards help too.
% golf
W: Precision, patience and focus; walking 18 holes is 8–10 km.
S: Lessons at a range, then a par-3 course before full rounds.
T: Practise short game (putting and chipping): it's most of your score.
M: Only hitting the driver at the range.
% rope
W: Fast, cheap cardio that improves coordination and footwork.
S: Basic bounce for 1 minute, then rest; build up rounds.
T: Small jumps; turn the rope with wrists, not arms.
% balance
W: Balance protects against falls and helps every sport.
S: Stand on one leg while brushing teeth; then eyes closed; then on a cushion.
T: A slackline makes it a game.
% sprints
W: Sprints and jumps build power and speed that endurance work doesn't.
S: After a warm-up, 6 × 50–60 m at 90%, walking back as rest.
!: Warm up well: hamstrings tear on cold sprints.
% swim
W: Full-body, low-impact cardio and a life skill.
S: If needed, take adult lessons. Then sets like 10 × 50 m with rest.
T: Breathe out underwater; turn your head, don't lift it.
% cycle
W: Easy on joints, great for endurance, and practical transport.
S: Ride to school or work; add one longer ride a week.
T: Seat height: leg almost straight at the bottom.
!: Helmet and lights.
% footwork
W: Quick, light feet help every ball sport and boxing.
S: Ladder drills, line hops and skipping, 10 min.
T: Stay on the balls of your feet.
% boxing
W: Fitness, coordination and confidence, and a great way to burn stress.
S: Learn stance, jab and cross with shadowboxing, then pads or bag.
T: Hands up, chin down, always.
!: Sparring only with a coach and gear.
% martial
W: Martial arts build fitness, discipline and self-control, and teach you to stay calm under pressure.
S: Try a free trial class at a few gyms (judo, BJJ, karate, kickboxing) and pick the one with the best atmosphere.
T: Show up consistently; skill comes from many classes, not intensity.
T: Tap early in grappling.
M: Comparing your first months to others' years.
!: A good gym cares about safety and partners' wellbeing.
% windsurf
W: Wind, water and balance: speed and freedom once you plane.
S: A beginner course on flat water with light wind.
T: Look where you want to go, not at the board.
!: Check wind direction; never go out in offshore wind as a beginner.
% breakdance
W: Strength, flexibility, creativity and music in one. Breaking is even an Olympic sport now.
S: Toprock and six-step first, then freezes (baby freeze, chair), then power moves.
T: Film your sets; practise to music.
T: Log the moves you train so you see progress.
M: Only drilling power moves without foundations.
!: Wrists, neck and back: warm up and build up slowly.
% snowboard
W: Freedom on the mountain and a great leg and balance workout.
S: Take lessons the first days; learn falling leaf, then linked turns.
T: Weight on the front foot when turning.
!: Helmet and wrist guards; know the piste rules.
% ski
W: Skiing trains legs, balance and nerve, and opens up the mountains.
S: Lessons first, then blue runs with parallel turns.
T: Hands forward, look down the hill.
!: Helmet, and ski within your level.
% surf
W: One of the hardest sports to learn, and one of the most rewarding.
S: Soft board, a lesson, and small white water waves first.
T: Paddle more than you think; pop up in one move.
!: Know the spot (rips, rocks) and the surf etiquette.
% tennis
W: Speed, coordination and strategy, and a social game for life.
S: Lessons or a beginner group; rally with a friend.
T: Watch the ball onto the strings; split-step when the opponent hits.
% football
W: Teamwork, endurance and skill; the world's game.
S: Join a team or a weekly pick-up game; practise touches alone too.
T: Train your weaker foot on purpose.
% hockey
W: Fast, tactical and very social: a team sport of speed, skill and teamwork, played by all ages.
S: Join a club's beginner team or a training for newcomers; borrow a stick at first. Practise dribbling and pushes against a wall at home.
T: Keep your hands apart on the stick and stay low; you see more of the field.
T: Train the reverse side on purpose: most players only trust their forehand.
M: Standing up straight and watching the ball the whole time. Head up, ball in the corner of your eye.
!: Wear shin guards and a mouthguard; in ice hockey, full gear.
% basketball
W: Explosive, social, and you can practise alone at any hoop.
S: Free throws, lay-ups and dribbling, then pick-up games.
T: Shoot with the same form every time; follow through.
% volleyball
W: A team sport of quick reactions and jumps, indoor or on the beach.
S: Pass and set against a wall, then join a recreational team.
T: Get under the ball early; pass with your legs, not arms.
% tabletennis
W: Reflexes and coordination with little risk of injury; you can play at any age.
S: Rally forehand to forehand, then backhand, then add serve practice.
T: Stay low with knees bent; use your whole body for strokes.
% othersport
W: Any sport you love counts: the best training is the one you keep doing.
S: Find a club with a beginners' group or a free trial; go three times before you decide.
T: Log it by its own name (rugby, riding, gymnastics) so you can see what you did.
M: Only playing matches and never training the basics.
!: Warm up properly; contact sports need the right gear and a coach.
% parkour
W: Moving efficiently through any environment: strength, courage and creativity.
S: Learn landings and the roll first, then low vaults and precision jumps on the ground.
T: Repeat a move low and safe many times before going higher.
M: Going big before mastering small.
!: Check every surface first; train with others.
% rowing
W: Full-body cardio that works 85% of your muscles, with no impact on joints.
S: Learn the sequence: legs, then back, then arms; and back the other way. Start with 10 min steady.
T: Push with your legs; the arms only finish the stroke.
M: Pulling with arms first.
% yoga
W: Flexibility, strength, balance and a calmer mind.
S: A beginner class or video, 20–30 min, a few times a week.
T: Follow your breath; never force a pose.
% dance
W: Fitness, rhythm, self-expression, and a social skill.
S: A beginner class or a YouTube routine; one song at a time.
T: Learn the count (1–8) of the music.
% hike
W: Long hours outside build endurance and clear the head.
S: Start with 2-hour trails near home; build to full days.
T: Good shoes, layers, water and a map.
!: Tell someone your route; check the weather.
% juggling
W: Coordination, focus and patience; it trains both sides of the brain and body.
S: One ball, then two, then the 3-ball cascade with soft beanbags.
T: Throw to the same height every time; let the catches come.
% tidy
W: A tidy room means less stress, better focus and better sleep.
S: 10 minutes: one surface at a time.
T: Everything gets a home.
% sleep
W: Sleep is when you recover, grow and remember. Almost everything gets better with enough of it.
S: Same wake time every day; screens off an hour before bed.
T: Cool, dark, quiet room.
M: Catching up on weekends; it shifts your body clock.
% water
W: Water and real food are the fuel for everything else.
S: A glass of water after waking; a fruit or vegetable with every meal.
T: Keep a bottle where you work.
% walk
W: Walking is underrated: it lowers stress, helps thinking and adds up to real fitness.
S: A 20–30 min walk a day, ideally outside in daylight.
T: Walk and talk: phone calls on foot.
% cook
W: Cooking means healthier food, less money spent and a real life skill.
S: Master 5 simple meals you like.
T: Cook double and eat the rest tomorrow.
% light
W: Morning daylight sets your body clock: better sleep at night and more energy in the day.
S: 10 minutes outside within an hour of waking.
% coldshower
W: Cold builds willpower and wakes you up.
S: End your shower with 30 seconds cold; build up.
!: Not if you have heart problems; never alone in very cold water.
% zone2
W: Easy steady cardio builds the base of endurance and heart health.
S: 30–45 min at a pace where you can still talk (bike, run, row).
% posture
W: Breaking long sitting protects your back and neck.
S: Every 45 minutes: stand up, stretch, walk for 2 minutes.
% chores
W: Taking care of your space is self-respect, and it makes living with others easier.
S: Pick a daily 15-minute slot for chores.
T: Pair chores with music or a podcast.
% outside
W: Time outdoors lowers stress, improves mood and attention, and helps sleep.
S: 20–30 minutes outside a day: a bench, a park, a walk.
% garden
W: Looking after plants is calming and teaches patience.
S: Start with one easy plant (pothos, herbs).
% winddown
W: A calm last hour before bed makes falling asleep easier.
S: Dim lights, no screens, a book or stretching.
% study
W: Focused study is how you get through school and learn anything fast.
S: 45 minutes, phone away, one subject; then a short break.
T: Test yourself (flashcards, practice questions) instead of rereading.
T: Space your reviews over days.
M: Highlighting and rereading: feels productive, isn't.
% deepwork
W: Real focus on one hard task is rare and valuable: most people never get there because of constant switching.
S: One 50-minute block a day on your most important task, phone in another room or a lock-in on.
T: Decide the task before the block starts.
T: End with a note of where to start next time.
M: Checking messages "just for a second".
% reading
W: Reading builds knowledge, vocabulary, focus and empathy.
S: 20 minutes a day of a book you actually enjoy.
T: Keep a book with you; read in the gaps.
% chess
W: Calculation, patience and pattern recognition.
S: Learn the rules, then tactics puzzles daily.
T: Before each move, check checks, captures and threats.
% japanese
W: A window into a deep culture; kanji also train memory.
S: Hiragana and katakana first (a week or two), then basic vocabulary and grammar.
T: A little every day with spaced repetition.
% latin
W: Latin explains a huge part of English, Dutch and the Romance languages, and trains precise thinking.
S: Vocabulary and the case endings, a little every day.
% russian
W: Spoken by over 250 million people, with great literature (Tolstoy, Dostoevsky) and a script you can learn in a week.
S: Learn the Cyrillic alphabet first (Learn tab), then words and phrases a little every day.
T: Learn the stress of every word: it changes how vowels sound.
M: Skipping the alphabet and relying on romanised spelling.
% spanish
W: Spoken by over 500 million people; easy to start for English speakers.
S: Daily vocab plus listening to easy Spanish.
% french
W: A world language for culture, travel and work.
S: Daily vocab, then speaking out loud from day one.
% german
W: Europe's most spoken first language.
S: Learn nouns with their article (der, die, das).
% italian
W: Food, art, music and a beautiful language.
S: Phrases you'd use on a trip, then grammar.
% portuguese
W: Spoken from Portugal to Brazil.
S: Choose European or Brazilian pronunciation and stick with it.
% swedish
W: Spoken by about 10 million people, and once you know it, Norwegian and Danish are half understood too.
S: The sounds first (å, ä, ö), then the 100 most common words and simple phrases.
T: Swedish shows with Swedish subtitles train the ear fast.
% norwegian
W: Often called the easiest language for English and Dutch speakers, and it opens Swedish and Danish too.
S: Pick Bokmål (what most people write), learn the sounds, then the common words.
% danish
W: Written Danish is close to Norwegian and English; the spoken language is the real challenge, and a fun one.
S: Listen a lot from day one: Danish swallows its consonants.
% dutch
W: Between English and German, spoken by about 25 million people in the Netherlands and Belgium.
S: The sounds (g, ui, eu, ij) first, then learn every noun with de or het.
% polish
W: The biggest West Slavic language; once you can read Polish, Czech and Slovak look familiar.
S: Spelling first: Polish is written exactly as it sounds. Then the common words.
M: Fearing the cases. Learn them in phrases (w domu, do domu), not as tables.
% turkish
W: Regular and logical: words are built from endings like blocks. Spoken by over 80 million people.
S: The special letters (ı, ğ, ş, ç) first, then vowel harmony with simple words.
% greek
W: The alphabet behind maths and science symbols, and thousands of English words come from Greek.
S: The 24 letters first (a few days), then read every word out loud in Greek letters.
% arabic
W: Spoken by over 300 million people in more than 20 countries, with one of the richest written traditions in the world.
S: The 28 letters first, right to left. Modern Standard Arabic is understood everywhere; the spoken dialects differ.
M: Leaning on Latin letters. Read the Arabic script from the start and use the reading only as a help.
% korean
W: The alphabet (Hangul) can be learned in a day.
S: Hangul first, then basic phrases.
% mandarin
W: The most spoken first language in the world.
S: Tones and pinyin first, then characters.
% typing
W: Fast touch typing saves hours every week.
S: 10 minutes a day on a typing trainer, eyes on the screen.
T: Accuracy first; speed follows.
% cube
W: Algorithms, memory and finger dexterity.
S: Learn the beginner layer method (see the guide).
% maths
W: Maths trains logical thinking and opens science, tech and finance.
S: Practise problems a little each day; check every mistake.
% coding
W: Build your own apps, games and tools.
S: Pick one small project and learn only what it needs.
T: Read error messages fully.
% writing
W: Clear writing is clear thinking.
S: 300 words a day about anything.
T: Write first, edit later.
% poetry
W: Poems and quotes give you words for what you feel.
S: Learn one short poem or quote a week by heart.
% memory
W: A trained memory helps at school and in life.
S: Learn the memory palace with a shopping list.
% newwords
W: More words mean more precise thinking and speaking.
S: One new word a day, used twice in your own sentences.
% morse
W: A fun code that trains listening and patience.
S: Learn by sound, not by looking at dots and dashes.
% music
W: Playing music trains the brain, the hands and patience, and it's joy.
S: 15 minutes a day on one instrument; one song you love.
% crafts
W: Making things with your hands is calming and satisfying.
S: Pick one craft (drawing, knitting, woodwork) and one small project.
% photo
W: Photography teaches you to see light, shapes and moments.
S: One idea per walk (light, lines, people); keep your best 3.
% firstaid
W: First aid can save a life, maybe someone you love. It takes a few hours to learn the basics.
S: Learn the emergency number, the recovery position and CPR. A real course is best.
T: Refresh once a year: skills fade.
!: Practise CPR on a dummy or pillow, never on a person who is breathing.
% medicine
W: Knowing how your body works helps you train, eat and sleep better, and it's the first step if you want to study medicine.
S: Start with the language: most medical words are Latin and Greek parts. Then the body, then how it works.
T: 15 minutes a day beats 3 hours on Sunday: reviews make it stick.
!: This is general knowledge. For your own health, ask a doctor.
% sheetmusic
W: Reading music lets you learn any song from paper and talk with other musicians.
S: Treble clef first (Every Good Boy Does Fine, FACE), then note lengths, then the bass clef.
T: Read a few notes every day, and say them out loud while you look.
% docu
W: Documentaries and lectures teach a lot in little time.
S: One episode, then 3 lines of notes.
% meditation
W: Meditation trains attention and calm; many studies show less stress and better focus.
S: 5–10 minutes a day, focus on the breath, gently come back when you drift.
M: Thinking you're bad at it because your mind wanders. Coming back is the exercise.
% philosophy
W: Philosophy gives you tools for living: how to handle worry, decisions, people and meaning.
S: Learn → Philosophy: pick what you're struggling with, and start there.
% nophone
W: Time without your phone gives your attention back.
S: The first hour after waking, phone in another room.
% journal
W: Writing your thoughts down calms the mind and shows patterns.
S: Three honest lines every evening.
% breath
W: Slow breathing calms your nervous system within minutes.
S: Box breathing: 4 in, 4 hold, 4 out, 4 hold, for 5 minutes.
% hardfirst
W: Doing the hardest task first means the rest of the day is easier.
S: Decide the night before what it is.
% silent
W: Silence lets your thoughts settle.
S: 15 minutes without music, podcasts or talking.
% cold
W: Cold exposure trains willpower and stress tolerance.
S: Build up slowly with cold showers before ice baths.
!: Never alone in cold open water.
% craving
W: Delaying a craving teaches you that urges pass.
S: When a craving hits, wait 10 minutes first.
% money
W: Knowing where your money goes is the start of freedom with money.
S: A weekly 15-minute check of what came in and went out.
T: Save a little first, then spend.
% gratitude
W: Noticing what's good trains your mind to see it more.
S: Three specific things every evening.
% reachout
W: Relationships are the biggest factor in a happy life, and they need contact.
S: Message one person a day you haven't spoken to in a while.
% kindness
W: Being kind makes others and you feel better.
S: One small kind act a day, ideally unseen.
% conversation
W: Talking to new people gets easier with practice.
S: Ask one open question and listen to the answer.
% compliment
W: A sincere compliment makes someone's day.
S: Compliment a choice, not a look.
% helphome
W: Helping at home without being asked is respect for the people you live with.
S: Look for one thing someone else usually does, and do it.
% thanks
W: A thank-you message strengthens a relationship.
S: Write one specific thank-you this week.
% speaking
W: Speaking well in front of people opens doors.
S: Practise a 2-minute talk out loud and record it.
T: Pause instead of saying "uhm".
% debate
W: Debating trains thinking on your feet, research and seeing both sides.
S: Pick a question, argue one side for 2 minutes, then argue against yourself.
T: Steelman: answer the strongest version of the other side.
T: One clear point per argument, with a reason and an example.
M: Talking faster instead of clearer.
% plan
W: Planning something with others creates shared memories.
S: Propose one concrete plan: who, what, when.
% volunteer
W: Helping others gives meaning and perspective.
S: Look for one local organisation and offer one hour.
% listen
W: Real listening is rare and makes people feel valued.
S: In one conversation, ask follow-up questions instead of telling your own story.
`;

export const SKILL_INFO = (() => {
  const out = {};
  let cur = null;
  for (const raw of SRC.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("% ")) { cur = { why: "", start: "", tips: [], mistakes: [], safety: [] }; out[line.slice(2).trim()] = cur; continue; }
    if (!cur) continue;
    const tag = line.slice(0, 2);
    const v = line.slice(2).trim();
    if (tag === "W:") cur.why = v;
    else if (tag === "S:") cur.start = v;
    else if (tag === "T:") cur.tips.push(v);
    else if (tag === "M:") cur.mistakes.push(v);
    else if (tag === "!:") cur.safety.push(v);
  }
  return out;
})();

export const skillInfo = (id) => SKILL_INFO[id] ?? null;
