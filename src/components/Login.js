import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../lib/firebase";
import { createPlayer } from "../lib/player";
import { socialAvailable, socialSignIn } from "../lib/socialAuth";
import { Button, Field, Panel } from "./ui";
import { useTheme } from "../theme";
import { t } from "../i18n";

export default function Login() {
  const { color, font } = useTheme();
  const [mode, setMode] = useState("login"); // login | signup | reset (forgot password)
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const signup = mode === "signup";
  const reset = mode === "reset";
  const [social, setSocial] = useState({ apple: false, google: false });
  useEffect(() => { socialAvailable().then(setSocial).catch(() => {}); }, []);
  // Apple or Google: a new account gets a new player (its name is asked in the first quests).
  async function viaSocial(provider) {
    setBusy(true);
    setError("");
    try {
      await socialSignIn(provider);
    } catch (e) {
      if (e?.code !== "cancelled") setError(e?.code === "auth/account-exists-with-different-credential" ? t.login.existsOther : t.errors[e?.code] ?? t.login.socialFailed);
    } finally {
      setBusy(false);
    }
  }
  const go = (m) => { setMode(m); setError(""); setSent(false); };

  // Forgot password: Firebase emails a link to choose a new one. It says the same whether or not the email has a
  // player, so nobody can use this to find out who plays.
  async function sendReset() {
    if (!email.trim()) return setError(t.login.emptyEmail);
    setBusy(true);
    setError("");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSent(true);
    } catch (e) {
      if (e?.code === "auth/user-not-found") setSent(true);
      else setError(t.errors[e?.code] ?? t.login.resetFailed);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (signup && !name.trim()) return setError(t.login.emptyName);
    if (!email.trim() || !password) return setError(t.login.empty);
    setBusy(true);
    setError("");
    try {
      if (signup) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await createPlayer(cred.user.uid, name.trim());
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (e) {
      setError(t.errors[e.code] ?? e.message);
      setBusy(false);
    }
  }

  const clear = (fn) => (v) => { fn(v); setError(""); };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 28 }}>
        <View style={{ width: "100%", maxWidth: 400, alignSelf: "center", gap: 40 }}>
          <View style={{ gap: 12 }}>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 44, lineHeight: 48, color: color.text, letterSpacing: 0.5 }}>
              {t.appName}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 17, color: color.muted }}>{t.tagline}</Text>
          </View>

          <Panel title={t.login.windowTitle} style={{ gap: 18 }}>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 24, color: color.text }}>
              {reset ? t.login.resetMsg : signup ? t.login.signupMsg : t.login.loginMsg}
            </Text>
            {signup ? (
              <Field testID="name" label={t.login.name} placeholder={t.login.namePlaceholder}
                autoCapitalize="words" value={name} onChangeText={clear(setName)} />
            ) : null}
            <Field testID="email" label={t.login.email} keyboardType="email-address" autoComplete="email"
              value={email} onChangeText={clear(setEmail)} />
            {reset ? null : (
              <Field testID="password" label={t.login.password} secureTextEntry
                autoComplete={signup ? "new-password" : "current-password"}
                value={password} onChangeText={clear(setPassword)} onSubmitEditing={submit} />
            )}
            {error ? (
              <Text accessibilityRole="alert" style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.danger }}>{error}</Text>
            ) : null}
            {reset && sent ? (
              <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: color.accent }}>{t.login.resetSent}</Text>
            ) : null}
            {reset ? (
              <Button testID="reset" label={busy ? t.login.busy : sent ? t.login.resetAgain : t.login.resetSend} onPress={sendReset} disabled={busy} style={{ marginTop: 6 }} />
            ) : (
              <Button testID="submit" label={busy ? t.login.busy : signup ? t.login.signup : t.login.submit}
                onPress={submit} disabled={busy} style={{ marginTop: 6 }} />
            )}
            {!reset && (social.apple || social.google) ? (
              <View style={{ gap: 8, marginTop: 4 }}>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted, textAlign: "center" }}>{t.login.or}</Text>
                {social.apple ? <Button testID="apple" label={t.login.apple} onPress={() => viaSocial("apple")} disabled={busy} /> : null}
                {social.google ? <Button testID="google" label={t.login.google} onPress={() => viaSocial("google")} disabled={busy} /> : null}
              </View>
            ) : null}
            {mode === "login" ? <Button kind="text" label={t.login.forgot} onPress={() => go("reset")} /> : null}
            <Button kind="text" label={signup || reset ? t.login.toLogin : t.login.toSignup}
              onPress={() => go(signup || reset ? "login" : "signup")} />
          </Panel>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
