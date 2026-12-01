This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project rules (The System)

- All UI text is English and lives in `src/i18n/` (never hard-code strings in components). Other languages are added as extra language files.
- Build room by room (see README). Finish and test a room before starting the next one.
- Firestore: each player owns `players/{uid}`. Rules are in `firestore.rules` and must be pasted into the Firebase console when they change.
- The website is served from `/The-system` on GitHub Pages (`experiments.baseUrl` in app.json).
- Expo CLI here runs with `EXPO_OFFLINE=1` when api.expo.dev is unreachable.
- Native changes (a new library with native code, a config plugin) need a bump of `expo.version` in app.json and a new build. `runtimeVersion` follows the app version, so over-the-air updates only reach builds with the same version.
- Versions: 1.0.0 = room 0 build; 1.1.0 = room 2 with the v0.1 design (adds react-native-svg); 1.2.0 = local notifications (expo-notifications, remote push off); 1.3.0 = photo proof (expo-image-picker, expo-image-manipulator) and haptics (expo-haptics); 1.4.0 = sound effects (expo-audio, no microphone). 1.5.0 = location (expo-location: situation, places, weather, troll place checks) and the iPhone Calendar agenda (expo-calendar, read only). 1.6.0 (next build) = speech for the Learn courses (expo-speech), loaded lazily in `src/lib/speech.js` behind a native-module check, so 1.5.0 builds just hide the LISTEN button. 1.7.0 = AlarmKit alarms and Apple Health sleep (modules/system-native). The `room-1` branch (app blocking) must move to 1.8.0 when it is merged. expo-location (location, places and weather) is installed but loaded lazily in `src/lib/location.js` with a try/catch, so 1.4.0 builds without it keep working (location just reads as unavailable); it starts working with the next build. Keep any new use of it behind that loader. expo-calendar (agenda from the iPhone Calendar, read only) works the same way in `src/lib/calendar.js`.
- App blocking, decided design (room-1, when Apple's Family Controls permission is there): nothing is blocked by default; everything is opt-in and adjustable per person. A first quest on day one offers the choices, with presets: None, Recommended (social apps blocked in the morning until the morning routine is done, unlock with coins; most apps blocked from 1 hour before bedtime), Strict (nearly all apps from 1 hour before bed except a few picked ones, no unlock). Each block is its own rule: which apps (Apple's picker), when (until the morning routine is done / a time window / X before bedtime), how strong (free unlock / unlock with coins / no unlock), and exceptions. Difficulty can suggest stronger presets but never forces them.
- Planned for the app-blocking build (room-1): a focus lock on quests like Deep study (all apps locked for the quest's length; lock strength chosen by the player: free unlock / unlock costs coins / no unlock), and the phone-free first hour locking apps by itself after the player commits the evening before (`player.commit`).
- Courses (Learn tab): content and rules in `src/game/courses.js` (sets → learn, write, quiz, test; Leitner reviews), progress in `players/{uid}/courses/{courseId}` via `src/lib/courses.js`. Passing a set trains the skill and finishes an open tier-I quest of it. To add a course, add it to `COURSES`; every set needs a `stage` listed in the course's `stages`.
- App Store Connect app: "The system: quest", Apple ID 6839325471 (in eas.json). The first TestFlight build is 1.6.0. testflight.yml sets the version (input, default 1.6.0) and `ios.appleTeamId` (from the APPLE_TEAM_ID secret) only inside the build, so app.json stays at the installed version until the build is on TestFlight; then commit the new version to main so updates reach it.
- TestFlight: `.github/workflows/testflight.yml` builds the `production` profile and submits it. It needs the GitHub secrets ASC_API_KEY (the .p8 contents), ASC_KEY_ID, ASC_ISSUER_ID and APPLE_TEAM_ID, and the App Store Connect app id in eas.json. TestFlight builds use the `preview` update channel too, so one over-the-air update reaches both.
- Shop themes live in `SKINS` (`src/game/shop.js`): common = colours only; rare/legendary also set `shape` (frame outline in `sys.js`) and `backdrop` (drawn by `Glow`). Price comes from rarity (`SKIN_PRICES`). Titles are earned, never bought: `src/game/titles.js` (counters in `players.feats`, written in `completeQuest`). Test accounts: `tester: true` on the player doc (set by hand in the Firebase console) shows Tester tools in Settings and gives every title.
- Sub-scenarios (urgent quests, `src/game/urgent.js`): short tasks only from skills the player ticked, offered only while the situation is "home", as a small notice above the tab bar (`Urgent.js`). Passing or timing out costs nothing; no notifications are scheduled for them. System messages are scenario style: stacked [bracketed] boxes that type out (`Scenario.js`, `SystemPopup.js`).
- First quests (`src/game/firstQuests.js`, `FirstQuests.js`): new players (xp 0, no `firstDone`) get an empty board and six setup steps instead (name, skills, day, busy times, best time, maxes), 5 coins each. When all are cleared, `claimFirst` sets `firstDone` and builds today's real board. No penalty or sub-scenarios before that.
- Sleep: now = sleep window `bed`–`bedLate` and wake window `wake`–`wakeLate`; goal = `bedGoal` (asleep before) and `wakeGoal`–`wakeGoalLate`, set at `goalAt`. Tonight moves 15 min a week from now towards the goal (`bedTonight`, `wakeTonight` in game/profile.js; `dayTimes` returns them). Slow morning (`player.morning.slow`, on by default) keeps quests out of the routine (×1.5 time + 15 min) and puts hard quests first in the best-time window.
- Your way per skill: `profile.skillPrefs[skill]` = { focus, limit, maxMin, km } (SkillPage); `withPrefs` in game/guild.js applies it in `getQuest`.
- To-dos: `players.todos` (game/todos.js, lib/todos.js, Todos.js): roll over until done, +2 coins for the first 5 a day.
- Never miss twice (game/comeback.js): a tracked habit kept up lately but missed yesterday comes back as main quest `cb:<habit>`, one step harder.
- Links: `thesystem://do/<action>` (app/do/[action].js → lib/links.js): water, todo?text=…&when=tomorrow, and tab names. For the iPhone Shortcuts app ("Open URL"). Long-press quick actions need native code and a new build.
- Widget (from build 1.6.0): `targets/widget` (SwiftUI, @bacons/apple-targets, deployment 17.0) reads a JSON summary that `useWidgetSync` (src/lib/widget.js) writes to App Group `group.com.edwardapps.thesystem` under "summary". Small, medium (with a +1 water link), lock-screen circular and rectangular. Swift can't be compiled here: check the first build log. The plugin needs `ios.appleTeamId` in app.json.
- Times are set with `TimeInput` (components/TimeInput.js): 5-minute steps, hold to run, tap to type ("1510"). Used in Your week and the sleep settings.
- Every guild skill needs a ladder in game/ladders.js (a missing one broke the Skills screen; skillView now falls back). Gear (game/gear.js): skills that need something (juggling balls, a rope…) ask once in the quest window; `profile.gear[skill] = false` turns its quest into a "get it" quest until done. Gear asks come first: right under a ticked skill in Tune, at the top of SkillPage, and in the quest window (components/GearAsk.js). Place skills (pull-ups, dips, kettlebell) store "home" | "gym" | "park" | false; gym/park set the quest's `where`, and sub-scenarios only use skills you can do at home (`atHome`). Goals (game/goals.js, Tune part "goals", first in PARTS and in the first "skills" quest): `profile.goals = [{ id, text, by: 3m|6m|1y, skills }]`; linked skills are added to `picked`, come up ~2 in 3 picks in pickMainQuests (`goal`), and show "For your goal" on the quest and skill page. Morning routine pays 3 coins per ticked item + 10 for the whole routine (`morningPay`). Trials start and stop with two taps. The quest screen ends with DONE TODAY.
- Planche and front lever are guild skills (STR, with ladders, tiers, muscles; front lever asks where your bar is).
- "I did something" (game/didit.js, DidIt.js, first option of the + button on Quests): skill → level (play / train / push) → minutes. It's `completeQuest(uid, "did:<skill>:<level>:<min>", "did")`, kept in `day.did` (with an optional note, e.g. "30 s tuck planche"); play keeps the skill fresh but adds no rank session; train/push on a skill with an open quest ticks that quest instead. The quick-log bar is gone.
- Body card: water and sleep are two small icons (BodyIcons.js; tap the glass = +1, hold = undo); the water you log fills the body map (`BodyMap water`). The full effects list is on the body screen.
- Evening journal (game/journal.js, lib/journal.js, Evening.js): on Quests from 18:00 (or the evening routine) until saved; today's log is filled in, plus what went well, what could go better, the one thing for tomorrow. Saved in `players/{uid}/journal/{date}`, +5 coins once a day; `journalLast.tomorrow` shows the next morning.
- Wind down (WindDown.js, game/night.js, lib/night.js; the third icon under the body, next to water and sleep; lights up from 18:00): the evening journal, then "I'm going to sleep" = `players.night.bed` (ms). Notifications stay quiet until the wake time (`quietUntil`), and the morning check-in starts the hours from that bed time. Blocking apps at night plugs in here with room-1. Profile times are "07:30" strings: always read them through `dayTimes`/`rawTimes`, never `profile.wake ?? 7`.
- Alarms and sleep data (build 1.7.0): our own local Expo module `modules/system-native` (Swift, autolinked from `modules/`; JS loader `src/lib/systemNative.js`, which returns "not available" on older builds and the web). AlarmKit alarms (iOS 26+, weak-linked so older iOS still runs): `players.alarms` = [{ id (UUID), h, days (1 = Sunday), on, once? }], edited in components/Alarms.js (from Wind down), kept in step with the phone by `useNightSync` (lib/alarms.js, in Shell). Stop/Snooze run small App Intents that write the time to the App Group (`system.alarmEvents`); on app open they become `players.nights[morning] = { stop, snoozes }`. Apple Health sleep (HealthKit, read only, entitlement in app.json): Wind down → Connect; last night's times (sleepStart, sleepEnd, asleepMin) go to `nights`, never the raw samples. Pure rules in game/alarms.js. The morning check-in starts from Health, then goodnight → alarm stop. Apps can't read the Clock app's alarms. Swift can't be compiled here: check the build log.
- Philosophy (game/philo, components/Philosophy.js, Learn → Philosophy): 10 schools, 70 lessons in a small text format (parse.js), one file per school. A lesson = in short, the text (our own modern rendering of public-domain sources; modern copyrighted authors get own-words summaries only, no quotes), key words, use it today, a question and a 2-question check; passing it lets you mark it read (`completeQuest(…, "lesson")`, or the guild slot if that reading is on the board). Read lessons: `philoRead[school]` (any order) and `philosophy[school]` = unbroken run from the start. Only add lessons at the end of a school (progress counts by position). `SITUATIONS` map life situations to lessons.
- Skill guides (game/guides.js, Guide.js, "READ THE GUIDE" on the skill page): cube (layer method with algorithms), juggling, handstand, breakdance (steps + a move library: what, builds on, progression, plan; "Practise this" sets `skillPrefs[skill].focus`), skate, planche, front lever. Skill connections in game/skilltree.js (`buildsOn`, `helpsWith` = reverse), shown as chips on the skill page.
- Skate gear asks where: outside or "trainer" (board trainer at home): trainer turns its quest into a 15-min home drill (`where: "home"`, not outdoor) and allows a skate sub-scenario at home.
- Best self (`profile.bestSelf`, BestSelf.js on Quests, editable in Tune → Your goals): "What would the best version of you do right now?"; the Future you notification lines include it.
- Exercises: gym.js `EXERCISES` = the gym list (with `GYM_HOW`, a `cat`, `place`) + `MORE_EXERCISES` from game/exercises.js (home, core, skills, grip, cardio, stretching; `unit` reps|secs, `side`, `how`). 114 in total; Learn → Exercise library lists them. Home templates in `TEMPLATES`: homeFull, homePPL, calisthenics.
- Routines (game/routines.js, Routine.js): 16 ready-made workouts per skill (abs, stretching, splits, handstand + fingers, planche, front lever, home push/pull/legs/full body, climbing balance, breaking, cardio). Shown on the skill page and in Learn → Workouts; Routine.js walks through them (timer for holds, rests) and logs a "train" session (`did` with `ex` + `routine`, muscles from the sets), or ticks the skill's open quest.
- Logging exercises: the skill page has "LOG WHAT YOU DID" (DidIt with `initialSkill`); DidIt offers that skill's exercises (`exercisesFor`), one tap per set; sets go to `day.did[].ex` and the muscles via `opts.gym`.
- Quest window log: reps and time together (counter + timer + "or type how long" in minutes); the log entry keeps `reps` and `seconds`, and a trial test reads seconds for holds, reps otherwise. "I did something" also takes an exact number of minutes.
- Planned for room-1 ("Hard mode now", asked 30 Nov): a lock-in button that blocks apps right now, for a length (30 min, 1 h, 2 h) or until a time; the player picks which apps are blocked (all, or all except a few, via Apple's picker) and how strong the lock is (free unlock / coins / none). Needs the Family Controls (Distribution) entitlement.
- Weather (lib/weather.js `fetchForecast`, `searchCity`; game/weather.js `weatherKind`, `bestOutdoorHour`, `wearTips`; components/Weather.js): Open-Meteo forecast (now, 24 h, 7 days, sunrise/sunset, UV), best time to train outside and what to wear. Uses location when on, else `player.weatherPlace` (a searched city), else the saved home. Opened from the "Forecast ›" line under the situation line on Quests.
- New words (skill `newwords`, game/words.js, WordOfDay.js, Learn → Word of the day, also inside its quest window): a word a day per player (`wordOfDay(uid, date)`), meaning, origin, examples, two own sentences (`players.words[word].s`), "I used it today" (`words[word].used`, trains the skill or ticks its quest), word bank.
- I did something logs sets with reps: `day.did[].ex[id] = { s, r }` (sets, reps or seconds); routines still log `ex[id] = sets`. Time is optional: picked, typed, or estimated from the sets (`setsMinutes`). Finger push-up variations (knuckle, four- and three-finger, a mix) and the "Finger push-up test" routine (skill fingers).
- Swipe back: wrap a full-screen page in `SwipeBack` (components/SwipeBack.js) with its back/close handler; Shell wraps the tabs with the back-pill trail.
- Simple mode (`player.simple`, Settings → The System): hides programs, trials, the side quest and tomorrow's commitment on the quest screen.
- Penalty redemptions need a minimum time from when they're chosen (`startedAt`, `redemptionReadyAt`), plus a photo for run, cycle and tidy. Severity "off" = no Penalty Zone.
- This week (game/week.js, lib/week.js, Week.js): `players.week = { key: Monday, items }`, skill or free-text items with times and an optional day (+time). Skill items planned for today go on `day.guild`; a text one planned today becomes the side quest `wk:<id>`. Any week item, to-do (`todo:<id>`) or skill can be made today's side quest (`setSide`, `day.side.chosen`).
- Week items: tick "I did it" (+3 coins, `tickWeekItem`), and `suggestWhen` proposes a free day/time this week (Plan: …). Notification voice (game/voice.js, Settings → Notifications → Choose lines): a library of lines in i18n `notify.library` by category; the player picks lines (`players.voice.picked` = "cat:index", append-only so ids stay stable) and can add own lines; none = quotes.
- Observers (`src/lib/observers.js`): friends known only by their worn title. Opening a friend's profile writes a "watch" event (once a day) to `public/{friend}/events`; sponsoring pays 5/20/50 of your own coins into an event the receiver claims. Needs the `events` rule in firestore.rules.
- Design v0.1 (see the rules doc): black and blue base, purple only for progress, gold for coins and titles, red only for the penalty. Shared pieces live in `src/components/sys.js`.

## Test version first

- New work goes to the `dev` branch. A push to dev rebuilds the websites: the live site (`/The-system`) from main and the test site (`/The-system/test`, with a TEST VERSION label) from dev. The iPhone app is not touched.
- "Ship it" = merge dev into main (fast-forward). That updates the live website and sends the over-the-air update to the iPhone.
- The test site uses the same Firebase project and login as the live app, so test with care: it reads and writes real player data.

## Design principles (from Atomic Habits, Tiny Habits, The Power of Habit, Hooked, How to Change, Octalysis, self-determination theory)
The app exists to make people do the thing. Every screen and feature should be checked against these:
1. **Obvious (cue).** The first thing on the quest screen answers "what do I do now?". Quests carry a when/where ("after school, at home"): if-then plans roughly double follow-through (Gollwitzer & Sheeran 2006, d ≈ .65). Stack new habits on old ones ("after I brush my teeth…").
2. **Easy (ability).** Depth goes into the systems, never into the tap: logging anything is one tap. Every habit has a tiny version (2-minute rule) for bad days. Remove steps before adding features.
3. **Attractive (craving).** Identity first: each quest is a vote for who you are becoming ("+1 vote: Reader"). Pair hard quests with something liked (temptation bundling). Use fresh starts (Monday, the 1st, a birthday) to begin new things.
4. **Satisfying (reward).** Celebrate right away (Fogg's "shine"): a quest clear must feel good within a second (window, sound, haptic, numbers counting up). Some rewards are variable (a rare drop), most are earned and predictable.
5. **Forgiving streaks.** Missing one day does not hurt habit forming (Lally 2010, ~66 days on average, range 18–254). Rule: never miss twice. Shields/tiny versions keep a streak; a broken streak must never feel like the end.
6. **White hat over black hat (Octalysis).** Meaning, progress and choice keep people for years; pressure (penalties, scarcity, fear of loss) only sparks action. Use pressure sparingly (Hard mode, urgent quests) and always opt-in.
7. **Autonomy, competence, relatedness (SDT).** Let people choose between options, keep challenge just above their level (Goldilocks: adapt to completion rate), and do things with friends.
8. **Show state.** Buffs, streaks and progress the player earned must be visible where they play (the quest screen), not buried in a menu.
