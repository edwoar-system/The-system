// More courses for skills you learn by knowing things (Learn → Courses), flashcards like the others.
//  - Morse code (skill "morse"): letters, reading them back, numbers, words and timing. Generated from one table
//    (/tmp/gen/build.mjs in the build session), shown as · and −.
//  - First aid (skill "firstaid"): general first-aid knowledge following the European Resuscitation Council and
//    Red Cross guidance. A real course with practice (EHBO, a CPR course) is what makes you ready.
//  - Chess basics (skill "chess"): rules people forget, notation, opening ideas, tactics, endgames.
//  - Memory techniques (skill "memory"): the memory palace, the link and peg methods, the Major system.
// New sets go at the END of a course only (progress counts by set id, the next open set by order).

const set = (id, stage, label, items, note = null) => ({
  id, stage, label, ...(note ? { note } : {}),
  items: items.map(([front, back, n]) => ({ id: `${id}:${front}`, front, back, ...(n ? { note: n } : {}) })),
});

export const MORSE_SETS = [
  set("morse-1", "letters", "First letters: E T I M A N", [["E","·","dit. The shortest letter: one dot."],["T","−","dah. One dash."],["I","· ·","di-dit. Two dots."],["M","− −","dah-dah. Two dashes."],["A","· −","di-dah. Dot dash."],["N","− ·","dah-dit. A backwards."]], "Morse turns letters into short (·, \"dit\") and long (−, \"dah\") signals. Say them out loud as you learn: A = di-dah. The most common letters are the shortest."),
  set("morse-2", "letters", "S O H U R W D K", [["S","· · ·","di-di-dit. Three dots: the S in SOS."],["O","− − −","dah-dah-dah. Three dashes: the O in SOS."],["H","· · · ·","di-di-di-dit. Four dots."],["U","· · −","di-di-dah. Two dots and a dash."],["R","· − ·","di-dah-dit. Short long short."],["W","· − −","di-dah-dah. One dot, two dashes."],["D","− · ·","dah-di-dit. U backwards."],["K","− · −","dah-di-dah. R backwards."]]),
  set("morse-3", "letters", "G V B F L P", [["G","− − ·","dah-dah-dit. W backwards."],["V","· · · −","di-di-di-dah. Three dots and a dash, like the start of Beethoven's 5th."],["B","− · · ·","dah-di-di-dit. V backwards."],["F","· · − ·","di-di-dah-dit. Two dots, dash, dot."],["L","· − · ·","di-dah-di-dit. Dot, dash, two dots."],["P","· − − ·","di-dah-dah-dit. Dot, two dashes, dot."]]),
  set("morse-4", "letters", "C J Q X Y Z", [["C","− · − ·","dah-di-dah-dit. Dash dot dash dot."],["J","· − − −","di-dah-dah-dah. One dot, three dashes."],["Q","− − · −","dah-dah-di-dah. Two dashes, dot, dash."],["X","− · · −","dah-di-di-dah. Dash, two dots, dash."],["Y","− · − −","dah-di-dah-dah. Dash, dot, two dashes."],["Z","− − · ·","dah-dah-di-dit. Two dashes, two dots."]]),
  set("morse-read-1", "read", "Read it: the first letters", [["·","E","dit"],["−","T","dah"],["· ·","I","di-dit"],["− −","M","dah-dah"],["· −","A","di-dah"],["− ·","N","dah-dit"],["· · ·","S","di-di-dit"],["− − −","O","dah-dah-dah"]], "Now the other way: you see the code, you name the letter. That's what you need to decode a message."),
  set("morse-read-2", "read", "Read it: the middle letters", [["· · · ·","H","di-di-di-dit"],["· · −","U","di-di-dah"],["· − ·","R","di-dah-dit"],["· − −","W","di-dah-dah"],["− · ·","D","dah-di-dit"],["− · −","K","dah-di-dah"],["− − ·","G","dah-dah-dit"],["· · · −","V","di-di-di-dah"]]),
  set("morse-read-3", "read", "Read it: the last letters", [["− · · ·","B","dah-di-di-dit"],["· · − ·","F","di-di-dah-dit"],["· − · ·","L","di-dah-di-dit"],["· − − ·","P","di-dah-dah-dit"],["− · − ·","C","dah-di-dah-dit"],["· − − −","J","di-dah-dah-dah"],["− − · −","Q","dah-dah-di-dah"],["− · · −","X","dah-di-di-dah"],["− · − −","Y","dah-di-dah-dah"],["− − · ·","Z","dah-dah-di-dit"]]),
  set("morse-numbers", "numbers", "Numbers", [["1","· − − − −","di-dah-dah-dah-dah"],["2","· · − − −","di-di-dah-dah-dah"],["3","· · · − −","di-di-di-dah-dah"],["4","· · · · −","di-di-di-di-dah"],["5","· · · · ·","di-di-di-di-dit"],["6","− · · · ·","dah-di-di-di-dit"],["7","− − · · ·","dah-dah-di-di-dit"],["8","− − − · ·","dah-dah-dah-di-dit"],["9","− − − − ·","dah-dah-dah-dah-dit"],["0","− − − − −","dah-dah-dah-dah-dah"]], "Numbers are always five signals: 1 to 5 start with dots, 6 to 0 with dashes. Count the dots or dashes."),
  set("morse-words", "mwords", "Whole words", [["· · ·   − − −   · · ·","SOS","The distress signal: in real use sent as one block, without gaps between the letters."],["· · · ·   · ·","HI",null],["− · − −   ·   · · ·","YES",null],["− ·   − − −","NO",null],["− − −   − · −","OK",null],["· · · ·   ·   · − · ·   · − − ·","HELP",null],["− · − ·   − − −   − · ·   ·","CODE",null],["− − ·   − · − −   − −","GYM",null],["· − ·   · · −   − ·","RUN",null],["· − · ·   − − −   · · · −   ·","LOVE",null]], "Letters are separated by a short pause (here a wide gap), words by a longer one (/)."),
  set("morse-timing", "mwords", "Timing and use", [["A dash lasts…","as long as 3 dots"],["The gap inside a letter","1 dot long"],["The gap between letters","3 dots long"],["The gap between words","7 dots long"],["SOS with a torch","3 short, 3 long, 3 short flashes, then a pause"],["Best way to learn it","by sound (dit, dah), not by counting dots"]], "Morse is about rhythm. Once the timing is right, people can hear the letters without thinking."),
];

export const FIRSTAID_SETS = [
  set("fa-check", "check", "First: safe, check, call", [
    ["The very first thing at any accident", "Make sure it's safe for you, then for them", "A second victim helps nobody. Look for traffic, fire, electricity."],
    ["The emergency number in Europe", "112", "Works on any phone, also without a SIM or credit. Put it on speaker so your hands are free."],
    ["Check if someone responds", "Talk loudly and tap their shoulders", null],
    ["Check breathing", "Tilt the head back, lift the chin, look, listen and feel for up to 10 seconds", null],
    ["Gasping now and then (agonal breathing)", "Not normal breathing: treat it as not breathing", "It's a common reason people wait too long to start CPR."],
    ["Not responding and not breathing normally", "Call 112, send someone for an AED, start CPR", null],
    ["Not responding but breathing normally", "Recovery position, call 112, keep checking breathing", null],
    ["Recovery position", "On their side, top knee bent, head tilted back so fluid can drain", null],
  ], "General first-aid knowledge (European Resuscitation Council and Red Cross guidance). It doesn't replace a real course with practice: do an EHBO or CPR course."),
  set("fa-cpr", "cpr", "CPR and the AED", [
    ["Where you push", "The centre of the chest, the lower half of the breastbone", null],
    ["How deep (adult)", "5 to 6 cm", null],
    ["How fast", "100 to 120 pushes a minute", "The beat of 'Stayin' Alive'."],
    ["The rhythm with breaths", "30 pushes, then 2 rescue breaths", "Can't or won't give breaths? Hands-only CPR still helps a lot: keep pushing."],
    ["Between pushes", "Let the chest come all the way back up", null],
    ["AED (defibrillator)", "Switch it on and do what the voice says", "Pads on the bare chest; nobody touches the person during a shock; restart CPR straight after."],
    ["Swapping helpers", "Swap who pushes every 2 minutes if you can", "Pushes get weaker fast when you're tired."],
    ["When you stop CPR", "When help takes over, they breathe normally again, or you can't go on", null],
  ]),
  set("fa-injuries", "injuries", "Bleeding, burns and injuries", [
    ["Heavy bleeding", "Press hard on the wound with a cloth and keep pressing", "Call 112. Don't lift the cloth to look; add more on top."],
    ["Tourniquet", "Only for life-threatening bleeding of an arm or leg that pressure can't stop", "5 to 7 cm above the wound, tight until the bleeding stops, note the time."],
    ["Burn", "Cool it under cool running water for 20 minutes", "Then cover loosely with cling film or a clean cloth."],
    ["Never on a burn", "Ice, butter, toothpaste, or popping blisters", null],
    ["Nosebleed", "Sit, lean forward, pinch the soft part of the nose for 10 to 15 minutes", "Not backwards: then the blood runs down the throat."],
    ["Sprained ankle", "Rest, cool (wrapped ice, 20 min), support and raise it", null],
    ["Head injury: go to a doctor when…", "They were knocked out, vomit, get confused, very sleepy or a headache that gets worse", null],
    ["Shock (pale, clammy, fast weak pulse)", "Call 112, lie them down, keep them warm, nothing to eat or drink", null],
  ]),
  set("fa-choking", "illness", "Choking", [
    ["Choking but can still cough", "Tell them to keep coughing", null],
    ["Choking and can't cough, breathe or speak", "Up to 5 firm back blows between the shoulder blades", "Lean them forward, hit with the heel of your hand."],
    ["Back blows didn't work", "Up to 5 abdominal thrusts (Heimlich), then back blows again", "Fist just above the belly button, pull in and up."],
    ["Choking person goes unconscious", "Call 112 and start CPR", null],
    ["Choking baby (under 1)", "Back blows and chest thrusts, never abdominal thrusts", null],
    ["After abdominal thrusts", "Always let a doctor check them", "The thrusts can cause injuries inside."],
  ]),
  set("fa-illness", "illness", "Stroke, heart and seizures", [
    ["Stroke check: FAST", "Face drooping, Arm weak, Speech strange, Time: call 112", "Note the time it started: treatment depends on it."],
    ["Heart attack signs", "Pressure or pain in the chest, maybe into the arm, jaw or back; sweating, short of breath, sick", "In women often less typical: tiredness, sickness, back pain."],
    ["Heart attack: what you do", "Call 112, let them sit, stay with them", "The dispatcher may tell you to give aspirin to chew."],
    ["Seizure", "Protect the head, move hard things away, time it, don't hold them or put anything in their mouth", null],
    ["Seizure: call 112 when…", "It lasts over 5 minutes, it's the first one, or they're hurt or don't wake up", null],
    ["After a seizure", "Recovery position and stay with them", null],
    ["Severe allergic reaction", "Call 112, use their adrenaline pen in the outer thigh", "Signs: swelling of the face or throat, trouble breathing."],
    ["Low blood sugar (diabetes), still awake", "Give something sugary to eat or drink", null],
  ]),
];

export const CHESS_SETS = [
  set("chess-rules", "rules", "Rules people forget", [
    ["Pawn 1, knight ?, bishop ?, rook ?, queen ?", "3, 3, 5, 9", "Rough values to judge a trade. The king is priceless."],
    ["Castling", "King two squares toward a rook, the rook jumps over it", "Not out of check, not through an attacked square, and neither piece may have moved."],
    ["En passant", "A pawn that jumps two squares past your pawn can be taken as if it moved one", "Only on the very next move."],
    ["Promotion", "A pawn reaching the last row becomes a queen, rook, bishop or knight", "Usually a queen."],
    ["Stalemate", "No legal move and not in check: a draw", "Careful when you're winning."],
    ["Threefold repetition", "The same position three times: a draw", null],
    ["Touch-move", "In a real game: touch a piece, you must move it", null],
  ]),
  set("chess-notation", "rules", "Reading chess notation", [
    ["Nf3", "Knight to f3", "K is the king, so the knight is N."],
    ["e4", "A pawn to e4", "Pawns have no letter."],
    ["Bxe5", "Bishop takes on e5", null],
    ["O-O", "Castling short (king side)", null],
    ["O-O-O", "Castling long (queen side)", null],
    ["+", "Check", null],
    ["#", "Checkmate", null],
    ["!? and ?!", "Interesting move / doubtful move", "! good, !! brilliant, ? mistake, ?? blunder."],
  ]),
  set("chess-openings", "openings", "Opening ideas and names", [
    ["The 3 opening goals", "Control the centre, develop knights and bishops, castle", null],
    ["Common opening mistake", "Bringing the queen out early or moving the same piece twice", null],
    ["1.e4 e5 2.Nf3 Nc6 3.Bc4", "The Italian Game", null],
    ["1.e4 e5 2.Nf3 Nc6 3.Bb5", "The Ruy Lopez (Spanish)", null],
    ["1.e4 c5", "The Sicilian Defence", null],
    ["1.e4 e6", "The French Defence", null],
    ["1.e4 c6", "The Caro-Kann", null],
    ["1.d4 d5 2.c4", "The Queen's Gambit", null],
    ["1.d4 and an early Bf4", "The London System", null],
  ]),
  set("chess-tactics", "tactics", "Tactics", [
    ["Fork", "One piece attacks two at once", "Knights are the best forkers."],
    ["Pin", "A piece can't move without exposing a more valuable one behind it", null],
    ["Skewer", "A pin the other way round: the valuable piece in front must move", null],
    ["Discovered attack", "Moving one piece uncovers an attack by another", null],
    ["Double check", "Check from two pieces at once: only the king can move", null],
    ["Back-rank mate", "Mate on the last row when the king is boxed in by its own pawns", "Give your king an escape square (luft)."],
    ["Before every move, check…", "Checks, captures and threats (yours and theirs)", null],
  ]),
  set("chess-endgame", "endgame", "Endgames", [
    ["The king in the endgame", "Bring it to the centre: it's a strong piece now", null],
    ["Passed pawn", "A pawn with no enemy pawns in front or beside it", "Push it: passed pawns must be pushed."],
    ["Rule of the square", "If the king can step into the pawn's square, it catches the pawn", null],
    ["Opposition", "Kings facing each other with one square between: the side NOT to move has it", null],
    ["King and queen vs king", "Box the king in with the queen, bring your king, mate on the edge", "Watch out for stalemate."],
    ["Rook endgames", "Put rooks behind passed pawns", "Yours and theirs."],
  ]),
];

export const MEMORY_SETS = [
  set("mem-basics", "techniques", "How memory works", [
    ["The forgetting curve", "Without review you forget most of something new within days", "Ebbinghaus, 1885."],
    ["Spaced repetition", "Review just before you'd forget, with longer gaps each time", "That's how the course reviews here work."],
    ["Active recall", "Test yourself instead of rereading", "Rereading feels easy and teaches little."],
    ["Chunking", "Group things: 0612345678 becomes 06 12 34 56 78", null],
    ["Why sleep matters", "The brain stores what you learned during sleep", null],
    ["Strong memories are…", "Visual, strange, emotional and moving", "Use that on purpose."],
  ], "Memory techniques work by turning dry facts into pictures and places, which the brain remembers far better."),
  set("mem-palace", "techniques", "The memory palace and friends", [
    ["Memory palace (method of loci)", "Put images of what you learn on fixed spots in a place you know", "Walk the route in your head to remember them in order."],
    ["Good spots for a palace", "Your route through your home: door, hallway, kitchen…", null],
    ["Link method", "Connect each item to the next in a crazy little story", null],
    ["Peg method", "Fixed images for 1 to 10 (1 = sun, 2 = shoe…) to hang items on", null],
    ["Acronym", "First letters make a word: ROY G BIV for the colours of the rainbow", null],
    ["Make an image stick", "Exaggerate it: huge, absurd, in action", null],
  ]),
  set("mem-major", "major", "The Major system (numbers to words)", [
    ["0", "s, z", "zero starts with z."],
    ["1", "t, d", "t has one down-stroke."],
    ["2", "n", "n has two down-strokes."],
    ["3", "m", "m has three."],
    ["4", "r", "fouR ends in r."],
    ["5", "l", "L is 50 in Roman numerals."],
    ["6", "j, sh, ch", "a j looks like a mirrored 6."],
    ["7", "k, hard g", "a K is made of two 7s."],
    ["8", "f, v", "a handwritten f looks like an 8."],
    ["9", "p, b", "p is a mirrored 9."],
  ], "Each digit is a sound; vowels are free. Then numbers become words you can picture: 12 = t-n = tuna, 31 = m-t = mat."),
  set("mem-major-2", "major", "Major system: numbers as words", [
    ["12", "tuna", null],
    ["21", "net", null],
    ["31", "mat", null],
    ["42", "rain", null],
    ["53", "lime", null],
    ["74", "car", null],
    ["85", "file", null],
    ["91", "bat", null],
  ]),
];
