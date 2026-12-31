// The phone reads a book aloud (rules: game/aloud.js; the panel and bar: components/Aloud.js; Reader.js follows).
// The text goes to the phone's own voice (expo-speech; the browser's on the web) piece by piece, two ahead, over
// chapter ends, so it goes on by itself with the screen off.
// - Pausing stops the voice and going on starts the piece again: the same everywhere, and you hear how the sentence
//   began. A new voice or speed takes over the same way, at the piece being read.
// - iPhone, from build 1.11.0 (`bgAudio`): a silent track plays along. It puts the book on the Lock Screen with a
//   pause button, makes the headphones' button work, and stops the voice when the headphones come out or a call
//   comes in: the phone pauses the track, and the voice does what the track does.
// - Always a voice by its id, one the phone has right now: with an id it doesn't know, speak() fails without a word.
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { S } from "./speech";
import { hasNative } from "./systemNative";
import { RATE, SPEEDS, chapterPieces, learnPace, pickVoice, pieceAt, rankVoices } from "../game/aloud";

const KEY = "aloud:v1"; // { voice: { en: id, de: id }, speed }
const web = Platform.OS === "web";
const AHEAD = 2;
export const inBackground = () => Platform.OS === "ios" && hasNative("bgAudio");
export const canReadAloud = () => !!S();

export async function aloudSettings() {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}") ?? {};
    return { voice: s.voice ?? {}, speed: SPEEDS.includes(s.speed) ? s.speed : "normal" };
  } catch {
    return { voice: {}, speed: "normal" };
  }
}
export async function saveAloud(patch) {
  const s = await aloudSettings();
  const next = { voice: { ...s.voice, ...(patch.voice ?? {}) }, speed: patch.speed ?? s.speed };
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

// The voices on this phone for a language, the best first (a browser without any never answers: two seconds).
export async function voicesFor(lang = "en") {
  const m = S();
  if (!m?.getAvailableVoicesAsync) return [];
  const list = await Promise.race([m.getAvailableVoicesAsync().catch(() => []), new Promise((r) => setTimeout(() => r([]), 2000))]);
  return rankVoices(list, lang);
}

// The app's own sounds mix with your music and keep quiet in silent mode; a book you listen to does neither.
let turn = 0; // whoever turned it on last turns it off again
function sound(on) {
  turn += 1;
  if (web) return;
  try {
    require("expo-audio").setAudioModeAsync(on
      ? { playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: inBackground() }
      : { playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch(() => {});
  } catch { /* no expo-audio */ }
}
// Safari only lets a page speak after a tap: say nothing right in the tap, and it may speak from then on.
export function unlock() {
  if (!web || typeof window === "undefined" || !window.speechSynthesis) return;
  try { window.speechSynthesis.speak(new window.SpeechSynthesisUtterance("")); } catch { /* it asks again */ }
}

// One voice saying one line (choosing a voice).
export function sayWith(text, voice, speed = "normal") {
  const m = S();
  if (!m || !voice) return;
  try {
    m.stop?.();
    sound(true);
    const mine = turn;
    const back = () => { if (mine === turn) sound(false); };
    m.speak(text, { voice: voice.id, language: voice.lang, rate: RATE[web ? "web" : "phone"][speed] ?? 1, onDone: back, onStopped: back, onError: back });
  } catch { /* the phone stays silent */ }
}

// A reader for one book. `chapters` = index.ch, `load(i)` → a chapter's blocks. Calls back:
//   onState(state): "off" | "starting" | "on" | "paused" | "end" | "fail"
//   onPiece(piece): the piece it starts reading; onHeard(seconds): time read aloud, as it goes; onPace(words a minute)
export function makeAloud({ id, title = "", author = "", cover = null, lang = "en", chapters = [], load, words, onState, onPiece, onHeard, onPace }) {
  let list = [];
  let cur = 0; // the piece being read
  let queued = 0; // how many the phone has
  let nextCh = 0;
  let gen = 0; // stopping makes every call from before count for nothing
  let state = "off";
  let voice = null;
  let speed = "normal";
  let since = 0; // when the piece being read began
  let pace = null;
  let filling = false;
  let dog = null;
  let tries = 0;

  const set = (s) => { if (s !== state) { state = s; onState?.(s); } };
  const heard = () => {
    if (!since) return;
    const sec = (Date.now() - since) / 1000;
    since = 0;
    onHeard?.(Math.min(90, sec));
  };
  const hush = () => { try { const r = S()?.stop?.(); r?.catch?.(() => {}); } catch { /* already quiet */ } };
  const halt = () => { gen += 1; clearTimeout(dog); heard(); hush(); filling = false; };

  // ---- the Lock Screen (see the top) ----
  let track = null; // { p, sub, was, mine }
  const trackOn = () => {
    if (!inBackground()) return;
    try {
      if (!track) {
        const { createAudioPlayer } = require("expo-audio");
        const p = createAudioPlayer(require("../../assets/sounds/quiet.m4a"), { updateInterval: 1000 });
        p.loop = true;
        track = { p, was: false, mine: false };
        track.sub = p.addListener("playbackStatusUpdate", (s) => {
          if (!track) return;
          if (s?.playing) {
            if (!track.was && !track.mine && state === "paused") go(); // play on the Lock Screen
            track.was = true;
            track.mine = false;
          } else if (track.was && s?.timeControlStatus === "paused") {
            track.was = false;
            if (!track.mine && (state === "on" || state === "starting")) pause(true); // pause there, headphones out, a call
            track.mine = false;
          }
        });
      }
      if (!track.was) { track.mine = true; track.p.play(); }
      named();
    } catch { track = null; }
  };
  const trackPause = () => { if (track?.was) { track.mine = true; try { track.p.pause(); } catch { /* gone */ } } };
  const trackOff = () => {
    const x = track;
    track = null;
    if (!x) return;
    try { x.sub?.remove?.(); x.p.clearLockScreenControls?.(); x.p.pause(); x.p.remove?.(); } catch { /* gone */ }
  };
  const named = () => {
    const c = chapters[list[cur]?.ch ?? 0];
    const meta = { title: c?.s ? `${c.t}. ${c.s}` : c?.t || title, artist: author, albumTitle: title, ...(cover ? { artworkUrl: cover } : {}) };
    try { track?.p.setActiveForLockScreen?.(true, meta, { isLiveStream: true, showSeekForward: false, showSeekBackward: false }); } catch { /* an older build */ }
  };

  // ---- reading ----
  const started = (k) => {
    const before = list[k - 1];
    if (since && before && k === cur + 1) {
      const p = learnPace(pace, before.say.split(" ").length, (Date.now() - since) / 1000);
      if (p !== pace) { pace = p; onPace?.(p); }
    }
    heard();
    const newCh = list[k].ch !== list[cur]?.ch;
    cur = k;
    since = Date.now();
    tries = 0;
    clearTimeout(dog);
    set("on");
    if (newCh) named();
    onPiece?.(list[k]);
    fill(gen);
  };
  const ended = () => { heard(); trackOff(); sound(false); set("end"); };
  const speakOne = (k, g) => {
    const x = list[k];
    const ok = () => g === gen;
    const next = () => { if (!ok()) return; if (k === list.length - 1 && nextCh >= chapters.length) ended(); else fill(g); };
    try {
      S().speak(x.say, {
        voice: voice.id, language: voice.lang, rate: RATE[web ? "web" : "phone"][speed] ?? 1,
        onStart: () => ok() && started(k),
        onDone: next,
        onError: () => { if (ok()) { halt(); set("fail"); } },
      });
    } catch { if (ok()) { halt(); set("fail"); } }
  };
  async function fill(g) {
    if (filling) return;
    filling = true;
    try {
      while (g === gen && queued < cur + 1 + AHEAD) {
        if (queued >= list.length) {
          if (nextCh >= chapters.length) break;
          const i = nextCh;
          const blocks = await load(i);
          if (g !== gen) return;
          list.push(...chapterPieces(id, i, chapters[i], blocks, { max: web ? 180 : 400, before: chapters[i - 1], words }));
          nextCh = i + 1;
          continue;
        }
        speakOne(queued, g);
        queued += 1;
      }
    } catch {
      // The next chapter didn't come down: read what's there, and say so when that's done.
      if (g === gen && state === "starting") { halt(); set("fail"); }
    } finally {
      if (g === gen) filling = false;
    }
  }
  // From the piece `cur`. The phone has to begin within a few seconds: once more, then it says it didn't work.
  async function go() {
    halt();
    const g = gen;
    set("starting");
    sound(true);
    trackOn();
    queued = cur;
    if (web) await new Promise((r) => setTimeout(r, 60)); // Chrome drops what comes right after cancel()
    if (g !== gen) return;
    dog = setTimeout(() => {
      if (g !== gen || state !== "starting") return;
      tries += 1;
      if (tries < 2) go();
      else { halt(); trackPause(); set("fail"); }
    }, 5000);
    fill(g);
  }
  function pause(there = false) {
    if (state !== "on" && state !== "starting") return;
    halt();
    if (!there) trackPause();
    set("paused");
  }
  // From a place in the book: { ch, p, c } (chapter, block, characters into it).
  async function play(at) {
    halt();
    const g = gen;
    tries = 0;
    set("starting");
    try {
      const [saved, voices] = await Promise.all([aloudSettings(), voicesFor(lang)]);
      if (g !== gen) return;
      voice = voices.find((v) => v.id === voice?.id) ?? pickVoice(voices, saved.voice[lang]);
      speed = saved.speed;
      if (!voice) { set("fail"); return; }
      const i = Math.max(0, Math.min(chapters.length - 1, at?.ch ?? 0));
      const blocks = await load(i);
      if (g !== gen) return;
      list = chapterPieces(id, i, chapters[i], blocks, { max: web ? 180 : 400, before: chapters[i - 1], words });
      nextCh = i + 1;
      cur = pieceAt(list, at);
      go();
    } catch {
      if (g === gen) set("fail");
    }
  }
  // Coming back to the app: an older build falls silent in the background, and the button should say so.
  const back = AppState.addEventListener("change", async (s) => {
    if (s !== "active" || state !== "on" || web) return;
    const talking = await S()?.isSpeakingAsync?.().catch(() => true);
    if (talking === false && state === "on") pause();
  });

  return {
    play,
    pause: () => pause(),
    toggle: () => { if (state === "on" || state === "starting") pause(); else if (state === "paused" || (state === "fail" && voice && list.length)) go(); },
    // A paragraph (or verse) back or ahead; back in the middle of one starts it again.
    skip: (d) => {
      if (!list.length) return;
      const x = list[cur];
      const same = (a, b) => a && b && a.ch === b.ch && a.p === b.p;
      let k = cur;
      if (d > 0) { while (k < list.length && same(list[k], x)) k += 1; if (k >= list.length) { if (nextCh < chapters.length) play({ ch: nextCh, p: 0 }); return; } }
      else {
        while (k > 0 && same(list[k - 1], x)) k -= 1;
        if (k === cur && k > 0) { const y = list[k - 1]; k -= 1; while (k > 0 && same(list[k - 1], y)) k -= 1; }
        else if (k === 0 && cur === 0 && list[0].ch > 0) { play({ ch: list[0].ch - 1, p: 0 }); return; }
      }
      const was = state;
      halt();
      cur = k;
      onPiece?.(list[cur]);
      if (was === "on" || was === "starting") go();
      else queued = cur;
    },
    setVoice: (v) => { voice = v; if (state === "on" || state === "starting") go(); },
    setSpeed: (s) => { speed = s; pace = null; onPace?.(null); if (state === "on" || state === "starting") go(); },
    voice: () => voice,
    stop: () => { const was = state; halt(); trackOff(); if (was !== "off") sound(false); set("off"); },
    close: () => { back?.remove?.(); halt(); trackOff(); if (state !== "off") sound(false); state = "off"; },
  };
}
