// Wind down: the end of the day in one place. Write the evening journal, then say you're going to sleep.
// Goodnight saves your bed time: the System stays quiet until your wake time, and the morning check-in
// starts from it. App blocking at night joins here once Apple allows app blocking (see AGENTS.md).
import { WAKE_CHOICES } from "../game/wakeLock";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import Alarms from "./Alarms";
import Evening from "./Evening";
import SwipeBack from "./SwipeBack";
import { Frame, Glow, Label, SysButton } from "./sys";
import { eveningDone } from "./todayRows";
import { commitTomorrow, currentDay } from "../lib/day";
import { todayKey } from "../game/quests";
import { addDays } from "../game/streak";
import { PlanCard } from "./Autopilot";
import { goToSleep, notSleeping } from "../lib/night";
import { connectHealthAll as connectHealth, disconnectHealthAll as disconnectHealth } from "../lib/health";
import { authorized, lockNow, openBlocking, saveBlocking, screenTimeAvailable } from "../lib/blocking";
import { lockActive, makePlan, planMonitors } from "../game/blocking";
import { dayTimes } from "../game/profile";
import { fmtTime } from "./TimeInput";
import { alarmsAvailable, hasNative, healthAvailable } from "../lib/systemNative";
import { fmtDur, fmtHM, nextAlarm, nightSummary } from "../game/alarms";
import { saidGoodnight, clock, quietUntil } from "../game/night";
import { journaledToday } from "../game/journal";
import { doneFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export default function WindDown({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [wakeMin, setWakeMin] = useState(60); // how long the phone stays locked tomorrow morning (game/wakeLock.js)
  const committedTomorrow = player?.commit?.date === todayKey(new Date(Date.now() + 86400000)) && !!player?.commit?.nophone;
  const [err, setErr] = useState(false);
  const [alarmsOpen, setAlarmsOpen] = useState(false);
  const [sleepFor, setSleepFor] = useState("wake");
  const [sleepStrength, setSleepStrength] = useState("coins");
  const day = currentDay(player, user.uid);
  const bed = saidGoodnight(player);
  const quiet = quietUntil(player);
  const next = nextAlarm(player?.alarms);
  // Stopping a The System alarm can start tomorrow's lock (build 1.11.0, with Screen Time allowed).
  const wakeAutoCan = hasNative("wakeLock") && alarmsAvailable() && screenTimeAvailable() && authorized();
  const wakeAuto = !!player?.blocking?.wakeAuto;
  const healthOn = !!player?.health?.sleep;
  const wakeH = dayTimes(player?.profile).wake;
  const lockOn = lockActive(makePlan(player?.blocking, player?.profile), Date.now());
  const sleepUntil = () => {
    if (sleepFor !== "wake") return Date.now() + sleepFor * 3600000;
    const d = new Date(); d.setHours(Math.floor(wakeH), Math.round((wakeH % 1) * 60), 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    return d.getTime();
  };
  const canHealth = healthAvailable();
  const canAlarm = alarmsAvailable();
  // Newest first: the last week of nights.
  const nights = Object.entries(player?.nights ?? {}).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 7)
    .map(([date, n]) => ({ date, ...nightSummary(n) })).filter((n) => n.start || n.end);

  async function run(fn) {
    setBusy(true); setErr(false);
    try { await fn(user.uid); doneFeel(); } catch { setErr(true); } finally { setBusy(false); }
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Glow height={360} at={0.2} />
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.windDown.back}</Text>
            </Pressable>
            <View style={{ gap: 6 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.windDown.title}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{t.windDown.lead}</Text>
            </View>

            {/* 1. The journal (once a day). */}
            {journaledToday(day) ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 4 }}>
                <Label tone={color.hi}>{t.evening.title}</Label>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.windDown.journalDone}</Text>
              </Frame>
            ) : <Evening user={user} done={eveningDone(player, day)} />}

            {/* 2. Going to sleep. */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
              <Label tone={color.hi}>{t.windDown.sleepTitle}</Label>
              {bed ? (
                <>
                  <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{fill(t.windDown.night, { time: clock(bed) })}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{fill(t.windDown.quiet, { time: clock(quiet) })}</Text>
                  <Pressable accessibilityRole="button" onPress={() => run((uid) => notSleeping(uid, bed))} disabled={busy} hitSlop={6} style={{ minHeight: 40, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{t.windDown.undo}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.windDown.sleepSub}</Text>
                  <SysButton label={busy ? t.windDown.saving : t.windDown.sleep} onPress={() => run(goToSleep)} disabled={busy} />
                </>
              )}
              {err ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.windDown.failed}</Text> : null}
            </Frame>

            {/* Sleep lock: block all apps for a while (App blocking, build 1.8.0). */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
              <Label tone={color.hi}>{t.blocking.sleepTitle}</Label>
              {lockOn ? (
                <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{fill(t.blocking.locked, { time: fmtHM(player.blocking.lockNow.until) })}</Text>
              ) : (
                <>
                  <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.blocking.sleepSub}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {[1, 2, "wake"].map((v) => (
                      <Pressable key={String(v)} accessibilityRole="button" accessibilityState={{ selected: sleepFor === v }} onPress={() => setSleepFor(v)}
                        style={{ minHeight: 36, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: sleepFor === v ? color.frame : color.line, backgroundColor: sleepFor === v ? "rgba(159,203,255,0.14)" : "transparent" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: sleepFor === v ? "#FFFFFF" : color.muted }}>{v === "wake" ? fill(t.blocking.sleepUntilWake, { time: fmtTime(wakeH) }) : `${v} h`}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {["free", "coins", "none"].map((v) => (
                      <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: sleepStrength === v }} onPress={() => setSleepStrength(v)}
                        style={{ minHeight: 36, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: sleepStrength === v ? color.frame : color.line, backgroundColor: sleepStrength === v ? "rgba(159,203,255,0.14)" : "transparent" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: sleepStrength === v ? "#FFFFFF" : color.muted }}>{t.blocking.strengths[v]}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <SysButton label={t.blocking.sleepBtn} disabled={busy} onPress={() => run((uid) => lockNow(uid, player, { until: sleepUntil(), apps: "all", strength: sleepStrength }))} />
                  {!screenTimeAvailable() ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.blocking.needBuild}</Text> : null}
                </>
              )}
              <Pressable accessibilityRole="button" onPress={() => { onClose(); setTimeout(openBlocking, 450); }} hitSlop={6} style={{ minHeight: 36, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.blocking.sleepMore}</Text>
              </Pressable>
            </Frame>

            {/* Autopilot (round 3): tomorrow's blocks, what exactly, planned tonight (components/Autopilot.js PlanCard). */}
            <PlanCard user={user} player={player} date={addDays(todayKey(), 1)} />

            {/* Phone-free first hour tomorrow: chosen tonight (it starts the moment you wake). Lived on the quest board before. */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 8 }}>
              <Label tone={color.hi}>{t.commit.title}</Label>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{committedTomorrow ? fill(t.wakeLock.title, { n: (player.commit.min ?? 60) === 60 ? t.wakeLock.hourTitle : fill(t.wakeLock.min, { n: player.commit.min }) }) : t.commit.nophone}</Text>
              {!committedTomorrow ? (
                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.wakeLock.commitLine}</Text>
                  {WAKE_CHOICES.map((m) => (
                    <Pressable key={m} accessibilityRole="radio" accessibilityState={{ checked: wakeMin === m }} onPress={() => setWakeMin(m)}
                      style={{ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: wakeMin === m ? color.frame : "rgba(159,203,255,0.22)", backgroundColor: wakeMin === m ? "rgba(159,203,255,0.14)" : "transparent" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: wakeMin === m ? "#FFFFFF" : color.text }}>{m === 60 ? t.wakeLock.hour : fill(t.wakeLock.min, { n: m })}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: committedTomorrow ? "#F6B45A" : color.muted }}>{committedTomorrow ? t.commit.warningOn : t.commit.warning}</Text>
              {/* Build 1.11.0: stopping your alarm starts the lock, before you open anything (lib/blocking.js armWake). */}
              {committedTomorrow && wakeAutoCan ? (
                <Pressable accessibilityRole="switch" accessibilityState={{ checked: wakeAuto }} disabled={busy}
                  onPress={() => run(async (uid) => {
                    const next2 = !wakeAuto;
                    if (next2 && planMonitors(makePlan({ ...(player.blocking ?? {}), wakeAuto: true }, player.profile, Date.now()), Date.now()).error) throw new Error("full");
                    await saveBlocking(uid, { wakeAuto: next2 });
                  })}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 6 }}>
                  <View style={{ width: 44, height: 26, padding: 3, justifyContent: "center", borderWidth: 1, borderColor: wakeAuto ? color.frame : "rgba(159,203,255,0.3)", backgroundColor: wakeAuto ? "rgba(159,203,255,0.2)" : "transparent" }}>
                    <View style={{ width: 18, height: 18, alignSelf: wakeAuto ? "flex-end" : "flex-start", backgroundColor: wakeAuto ? "#FFFFFF" : color.muted }} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.commit.wakeAuto}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{next ? t.commit.wakeAutoSub : t.commit.wakeAutoNoAlarm}</Text>
                  </View>
                </Pressable>
              ) : null}
              <SysButton label={committedTomorrow ? t.commit.undo : t.commit.go} tone={committedTomorrow ? color.line : undefined} disabled={busy} onPress={() => run((uid) => commitTomorrow(uid, !committedTomorrow, wakeMin))} />
            </Frame>

            {/* 3. Your alarm. */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 8 }}>
              <Label tone={color.hi}>{t.windDown.alarmTitle}</Label>
              <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>
                {next ? fill(t.windDown.alarmNext, { time: fmtHM(next.at), day: new Date(next.at).toDateString() === new Date().toDateString() ? t.alarms.today.toLowerCase() : t.alarms.tomorrow.toLowerCase() }) : t.windDown.alarmNone}
              </Text>
              {!canAlarm ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.alarms.needBuild}</Text> : null}
              <Pressable accessibilityRole="button" onPress={() => setAlarmsOpen(true)} hitSlop={6} style={{ minHeight: 40, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.windDown.alarmsLink}</Text>
              </Pressable>
            </Frame>

            {/* 4. Last nights: goodnight, asleep (Apple Health), up (alarm stopped). */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
              <Label tone={color.hi}>{t.windDown.nightsTitle}</Label>
              {nights.length ? nights.map((n) => (
                <View key={n.date} style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
                  <Text style={{ width: 54, fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.alarms.days[new Date(`${n.date}T12:00:00`).getDay()]} {Number(n.date.slice(8))}</Text>
                  <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: color.text }}>
                    {fmtHM(n.start)} → {fmtHM(n.end)}{n.snoozes ? ` · ${fill(t.windDown.snoozes, { n: n.snoozes })}` : ""}
                  </Text>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{fmtDur(n.hours)}</Text>
                </View>
              )) : <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.windDown.nightsNone}</Text>}
              {canHealth ? (
                <Pressable accessibilityRole="button" onPress={() => run((uid) => (healthOn ? disconnectHealth(uid) : connectHealth(uid)))} disabled={busy} hitSlop={6} style={{ minHeight: 40, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{healthOn ? t.windDown.healthOff : t.windDown.healthOn}</Text>
                </Pressable>
              ) : null}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{healthOn ? t.windDown.healthOnNote : t.windDown.healthNote}</Text>
            </Frame>
          </ScrollView>
        </KeyboardAvoidingView>
      </SwipeBack>
      {alarmsOpen ? <Alarms user={user} player={player} onClose={() => setAlarmsOpen(false)} /> : null}
    </Modal>
  );
}
