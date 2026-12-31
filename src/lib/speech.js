// The phone (or the browser) says a word out loud, in the course's language.
// expo-speech is loaded only when first needed: app builds without it (1.5.0 and older) just stay silent.
import { Platform } from "react-native";

let mod;
export function S() {
  if (mod !== undefined) return mod;
  try {
    // An app build without the speech part has the JS but not the native side: check for it first.
    if (Platform.OS !== "web" && !require("expo").requireOptionalNativeModule("ExpoSpeech")) {
      mod = null;
      return mod;
    }
    mod = require("expo-speech");
    if (!mod?.speak) mod = null;
  } catch {
    mod = null;
  }
  return mod;
}

export const canSpeak = () => !!S();

// The app's sounds stay quiet when the phone is on silent; a word you ask to hear should still play.
// So while it speaks, the audio session plays in silent mode, and goes back to quiet afterwards.
function silentOk(on) {
  if (Platform.OS === "web") return;
  try { require("expo-audio").setAudioModeAsync({ playsInSilentMode: on, interruptionMode: "mixWithOthers" }).catch(() => {}); } catch { /* no expo-audio */ }
}

export function say(text, language, rate = 0.85) {
  const m = S();
  if (!m || !text || language === "none") return false;
  try {
    m.stop?.();
    silentOk(true);
    const back = () => silentOk(false);
    m.speak(text, { language, rate, onDone: back, onStopped: back, onError: back });
    return true;
  } catch {
    return false;
  }
}
