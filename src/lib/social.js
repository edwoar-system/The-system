// Sign in, or connect your account, with Apple or Google (Firebase Auth; no extra cost).
// iPhone: Apple's own sheet (expo-apple-authentication, build 1.10.0+) and Google's (@react-native-google-signin,
// once its ids are in lib/googleIds.js). Web: Google's popup. The native modules load lazily, so older builds and
// the website simply don't show what they can't do.
import { Platform } from "react-native";
import { GoogleAuthProvider, OAuthProvider, linkWithCredential, linkWithPopup, signInWithCredential, signInWithPopup } from "firebase/auth";
import { auth } from "./firebase";
import { GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID, GOOGLE_WEB_ON } from "./googleIds";

const load = (fn) => { try { return fn(); } catch { return null; } };
const appleMod = () => (Platform.OS === "ios" ? load(() => require("expo-apple-authentication")) : null);
const googleMod = () => (Platform.OS === "ios" && GOOGLE_IOS_CLIENT_ID && GOOGLE_WEB_CLIENT_ID ? load(() => require("@react-native-google-signin/google-signin")) : null);

// Which buttons to show: { apple, google }.
export async function socialAvailable() {
  const a = appleMod();
  const apple = !!a && (await a.isAvailableAsync?.().catch(() => false));
  const google = (Platform.OS === "web" && GOOGLE_WEB_ON) || !!googleMod();
  return { apple: !!apple, google };
}

// The providers this account can log in with: "password", "google.com", "apple.com".
export const linkedProviders = () => (auth.currentUser?.providerData ?? []).map((p) => p.providerId);

const cancelled = () => Object.assign(new Error("cancelled"), { code: "cancelled" });

async function appleCredential() {
  const A = appleMod();
  const Crypto = load(() => require("expo-crypto"));
  if (!A || !Crypto) throw new Error("unavailable");
  // Firebase checks that Apple's token carries the hash of a one-time value only we know.
  const raw = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  let res;
  try {
    res = await A.signInAsync({ requestedScopes: [A.AppleAuthenticationScope.FULL_NAME, A.AppleAuthenticationScope.EMAIL], nonce: hashed });
  } catch (e) {
    if (e?.code === "ERR_REQUEST_CANCELED") throw cancelled();
    throw e;
  }
  if (!res?.identityToken) throw new Error("no-token");
  return new OAuthProvider("apple.com").credential({ idToken: res.identityToken, rawNonce: raw });
}

async function googleCredential() {
  const G = googleMod();
  if (!G) throw new Error("unavailable");
  const { GoogleSignin, statusCodes } = G;
  GoogleSignin.configure({ iosClientId: GOOGLE_IOS_CLIENT_ID, webClientId: GOOGLE_WEB_CLIENT_ID });
  let res;
  try {
    res = await GoogleSignin.signIn();
  } catch (e) {
    if (e?.code === statusCodes?.SIGN_IN_CANCELLED) throw cancelled();
    throw e;
  }
  if (res?.type === "cancelled") throw cancelled();
  const idToken = res?.data?.idToken ?? res?.idToken;
  if (!idToken) throw new Error("no-token");
  return GoogleAuthProvider.credential(idToken);
}

// provider: "apple" | "google". link = add it to the account you're logged in with (keeps all your progress).
export async function socialSignIn(provider, link = false) {
  if (provider === "google" && Platform.OS === "web") {
    const p = new GoogleAuthProvider();
    try {
      return link ? await linkWithPopup(auth.currentUser, p) : await signInWithPopup(auth, p);
    } catch (e) {
      if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") throw cancelled();
      throw e;
    }
  }
  const cred = provider === "apple" ? await appleCredential() : await googleCredential();
  return link ? linkWithCredential(auth.currentUser, cred) : signInWithCredential(auth, cred);
}
