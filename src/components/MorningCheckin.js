// The morning check-in: the first time you open the app in the morning, the System asks how you slept,
// what kind of day it is, whether there's time for your morning quests, and your one main thing today.
// Sleep goes into the sleep log (buffs and debuffs); the rest shapes today's morning block.
import { playDay, revealMode, shows } from "../game/reveal";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { notYetMorning, saveCheckin } from "../lib/day";
import { authorized, lockNow, screenTimeAvailable, wakeLockToday } from "../lib/blocking";
import { logSleep } from "../lib/habits";
import { bedFrom, morningItems, notYetUntil, tooEarly } from "../game/morning";
import { dayTimes } from "../game/profile";
import { todayKey } from "../game/quests";
import { fmtDur, fmtHM, nightSummary } from "../game/alarms";
import { saidGoodnight, clock, hoursSince } from "../game/night";
import { BONUS } from "../game/bonusPay";
import { WAKE_CHOICES, WAKE_MAX, cleanWake, promisedWake } from "../game/wakeLock";
import { showSystem } from "../lib/popup";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { clearDraft, useDraft } from "../lib/draft";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const HOURS = [5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 10];

function Pick({ on, text, onPress, wide }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 42, minWidth: wide ? "100%" : 52, paddingHorizontal: 10, alignItems: wide ? "flex-start" : "center", justifyContent: "center", borderWidth: 1,
        borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: pressed ? alpha(color.accent, 0.2) : on ? alpha(color.accent, 0.16) : "transparent" })}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{text}</Text>
    </Pressable>
  );
}

export default function MorningCheckin({ user, player }) {
  const { color, font } = useTheme();
  const now = new Date();
  // Profile times are "07:30" strings: dayTimes turns them into hours (and follows the sleep goal).
  const times = dayTimes(player.profile, now.getTime());
  // Last night's record: Apple Health sleep and/or the System alarm you stopped (from build 1.7.0).
  const rec = nightSummary(player.nights?.[todayKey()]);
  const upAt = rec?.up ? new Date(rec.up) : null;
  const wakeGuess = upAt ? upAt.getHours() + upAt.getMinutes() / 60 : Math.min(now.getHours() + now.getMinutes() / 60, times.wake);
  // Said goodnight in Wind down? Then the hours start from the real bed time.
  const bed = saidGoodnight(player, now.getTime());
  const slept = rec?.hours ? Math.round(rec.hours * 2) / 2 : bed ? hoursSince(bed, wakeGuess) : null;
  const usual = slept ?? Math.round(((times.wake - times.bed + 48) % 24) * 2) / 2;
  const [quality, setQuality] = useState(null);
  const [hours, setHours] = useState(HOURS.includes(usual) ? usual : slept != null ? HOURS.reduce((a, h) => (Math.abs(h - usual) < Math.abs(a - usual) ? h : a)) : 8);
  const [kind, setKind] = useState(null);
  const [time, setTime] = useState(null);
  const [feel, setFeel] = useState(null);
  const [note, setNote] = useDraft(`morning-note:${todayKey()}`);
  const [goals, setGoals] = useState([""]);
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);
  const [early, setEarly] = useState(() => tooEarly(player, now));
  // Grows with you (game/reveal.js): days 3–4 ask only sleep and mood, from day 5 the day and the morning,
  // from day 7 everything (hours, the phone-free start).
  const grow = revealMode(player) === "grow";
  const pd = playDay(player, todayKey());
  const mid = !grow || pd >= 5;
  const full = !grow || pd >= 7;
  // Phone-free first hour: on when you committed last night; your apps lock for an hour (no way out),
  // except Phone, Messages, Maps and your always-allowed apps.
  const promised = promisedWake(player, todayKey()); // minutes promised last night, or null
  const committed = promised != null;
  const canLock = screenTimeAvailable() && authorized();
  // Stopping the alarm already started this morning's phone-free lock (build 1.11.0, lib/blocking.js armWake).
  const savedLock = player?.blocking?.lockNow?.why === "nophone" && new Date(player.blocking.lockNow.from).toDateString() === new Date().toDateString() ? player.blocking.lockNow : null;
  const todayLock = savedLock ?? (canLock ? wakeLockToday() : null);
  const lockedToday = !!todayLock;
  // How long the phone stays locked when you start the day (0 = no lock). A promise can't be made shorter here.
  const [phoneMin, setPhoneMin] = useState(promised ?? 0);
  const [ownMin, setOwnMin] = useState("");
  const noPhone = phoneMin > 0;
  if (gone) return null;
  const items = morningItems(player);

  async function save(skip = false) {
    setBusy(true);
    try {
      if (!skip && quality) await logSleep(user.uid, bedFrom(Math.round(wakeGuess * 4) / 4, hours), Math.round(wakeGuess * 4) / 4, quality).catch(() => null);
      const paid = await saveCheckin(user.uid, skip ? { skipped: true } : { quality, hours, kind, time: time ?? "all", feel, note: note.trim().slice(0, 200), goals, nophone: noPhone, nophoneMin: phoneMin });
      clearDraft(`morning-note:${todayKey()}`);
      if (!skip && noPhone && canLock && !lockedToday) await lockNow(user.uid, player, { until: Date.now() + cleanWake(phoneMin) * 60000, apps: "all", strength: "none", why: "nophone" }).catch(() => null);
      setGone(true);
      // Last night, in coins (game/bonusPay.js): once the check-in has closed.
      if (paid?.coins) {
        const lines = [paid.bed ? fill(t.morning.paidBed, { n: BONUS.sleepBed }) : null, paid.up ? fill(t.morning.paidUp, { n: BONUS.sleepUp }) : null, paid.night ? fill(t.morning.paidNight, { n: BONUS.night }) : null].filter(Boolean);
        setTimeout(() => showSystem({ title: fill(t.morning.paidTitle, { n: paid.coins }), lines, tone: "buff" }), 500);
      }
    } catch {
      setBusy(false);
    }
  }

  const H = ({ children }) => <Text style={{ marginTop: 6, fontFamily: font.bold, fontSize: 11, letterSpacing: 3, color: color.hi }}>{children}</Text>;
  // Opened in the night (woke up, or just checking): the day doesn't start and the check-in isn't skipped.
  const backToSleep = () => { setGone(true); notYetMorning(user.uid, notYetUntil(player, new Date())).catch(() => {}); };
  if (early) {
    return (
      <Modal transparent animationType="fade" visible onRequestClose={backToSleep}>
        <View style={{ flex: 1, backgroundColor: alpha(color.bg, 0.85), justifyContent: "center", padding: 18 }}>
          <View style={{ maxWidth: 420, width: "100%", alignSelf: "center", padding: 18, gap: 12, borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.panelBottom, 0.98) }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 4, color: color.accent, textAlign: "center" }}>{fill(t.morning.earlyHeader, { time: clock(now.getTime()) })}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF", textAlign: "center" }}>{t.morning.earlyTitle}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted, textAlign: "center" }}>{t.morning.earlySub}</Text>
            <Pressable accessibilityRole="button" onPress={backToSleep} style={{ minHeight: 52, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.accent, 0.12) }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{t.morning.earlySleep}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setEarly(false)} style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.morning.earlyStart}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => save(true)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: alpha(color.bg, 0.8), justifyContent: "center", padding: 14 }}>
        <View style={{ maxWidth: 460, width: "100%", maxHeight: "92%", alignSelf: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.panelBottom, 0.98),
          shadowColor: color.accent, shadowOpacity: 0.5, shadowRadius: 22, shadowOffset: { width: 0, height: 0 } }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 8 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 4, color: color.accent, textAlign: "center" }}>{t.morning.checkHeader}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF", textAlign: "center" }}>{t.morning.checkTitle}</Text>

            <H>{t.morning.qSleep}</H>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {[1, 2, 3, 4, 5].map((q) => <Pick key={q} on={quality === q} text={t.morning.quality[q]} onPress={() => setQuality(q)} />)}
            </View>
            {/* Grows with you: the first check-ins ask only how you slept and feel; more questions come later. */}
            {full ? <>
            <H>{t.morning.qHours}</H>
            {rec?.fromHealth ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.morning.healthAt, { from: fmtHM(rec.start), to: fmtHM(rec.end), d: fmtDur(rec.hours) })}</Text>
              : bed ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.morning.bedAt, { time: clock(bed), h: slept })}</Text> : null}
            {player.nights?.[todayKey()]?.stop ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(rec.snoozes ? t.morning.alarmSnoozed : t.morning.alarmStopped, { time: fmtHM(player.nights[todayKey()].stop), n: rec.snoozes })}</Text> : null}
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {HOURS.map((h) => <Pick key={h} on={hours === h} text={`${h} h`} onPress={() => setHours(h)} />)}
            </View>

            </> : null}
            {mid ? <>
            <H>{t.morning.qDay}</H>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {["school", "free", "busy"].map((k) => <Pick key={k} on={kind === k} text={t.morning.kinds[k]} onPress={() => { setKind(k); if (!time) setTime(k === "free" ? "all" : "quick"); }} />)}
            </View>

            {shows(player, "routine", todayKey()) ? <>
            <H>{t.morning.qTime}</H>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.morning.yourItems, { list: items.map((id) => t.morning.items[id]).join(", ") })}</Text>
            <View style={{ gap: 6 }}>
              {["all", "quick", "none"].map((k) => <Pick key={k} wide on={time === k} text={fill(t.morning.times[k], { first: t.morning.items[items[0]] })} onPress={() => setTime(k)} />)}
            </View>
            </> : null}
            </> : null}

            <H>{t.morning.qFeel}</H>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {[1, 2, 3, 4, 5].map((f) => <Pick key={f} on={feel === f} text={t.morning.feels[f]} onPress={() => setFeel(f)} />)}
            </View>
            <TextInput value={note} onChangeText={setNote} placeholder={t.morning.notePh} placeholderTextColor={alpha(color.muted, 0.75)} maxLength={200} multiline
              style={{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />

            {mid && shows(player, "goals", todayKey()) ? <>
            <H>{t.morning.qGoals}</H>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.morning.goalsSub}</Text>
            {goals.map((g, i) => (
              <TextInput key={i} value={g} placeholder={i === 0 ? t.morning.goalPh : t.morning.goalPhMore} placeholderTextColor={alpha(color.muted, 0.75)} maxLength={80} returnKeyType="done"
                onChangeText={(v) => setGoals((list) => { const next = list.map((x, j) => (j === i ? v : x)); return v && i === next.length - 1 && next.length < 5 ? [...next, ""] : next; })}
                style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
            ))}

            </> : null}

            {full ? <>
            <H>{t.morning.qNoPhone}</H>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{committed ? t.morning.noPhoneCommitted : t.morning.noPhoneSub}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[0, ...WAKE_CHOICES].filter((m) => !committed || m >= promised).map((m) => (
                <Pick key={m} on={phoneMin === m && !ownMin} text={m === 0 ? t.wakeLock.none : m === 60 ? t.wakeLock.hour : fill(t.wakeLock.min, { n: m })}
                  onPress={() => { if (committed && m < promised) return; setOwnMin(""); setPhoneMin(m); }} />
              ))}
              <TextInput value={ownMin} onChangeText={(v) => { const d = v.replace(/[^0-9]/g, "").slice(0, 3); setOwnMin(d); if (d) setPhoneMin(Math.max(committed ? promised : 1, Math.min(WAKE_MAX, Number(d)))); }}
                keyboardType="number-pad" placeholder={t.wakeLock.own} placeholderTextColor={color.muted} accessibilityLabel={t.wakeLock.ownA11y}
                style={{ minHeight: 42, minWidth: 74, paddingHorizontal: 10, textAlign: "center", fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF", borderWidth: 1, borderColor: ownMin ? color.frame : alpha(color.accent, 0.22) }} />
            </View>
            {noPhone ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.text }}>{lockedToday ? fill(t.wakeLock.started, { from: fmtHM(todayLock.from), until: fmtHM(todayLock.until) }) : fill(canLock ? t.wakeLock.lockLine : t.wakeLock.questLine, { n: phoneMin })}</Text> : null}
            </> : null}

            <Pressable accessibilityRole="button" disabled={busy} onPress={() => save(false)}
              style={({ pressed }) => ({ marginTop: 8, minHeight: 50, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.22) : alpha(color.accent, 0.12) })}>
              <Text style={{ fontFamily: font.bold, fontSize: 14, letterSpacing: 2, color: "#FFFFFF" }}>{t.morning.go}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => save(true)} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.morning.skip}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
