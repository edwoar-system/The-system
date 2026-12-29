// Settings → System check: is everything that depends on the iPhone actually working? App blocking (Screen Time
// permission, monitors on the phone vs planned), alarms (AlarmKit permission, alarms on the phone vs in the app,
// a test alarm), the camera rep counter (a test count) and Apple Health (steps read). "Share report" sends the
// results as text, so problems can be fixed from a message.
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import RepCamera from "./RepCamera";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { RNDA, authStatus, authorize, authorized, lockNow, openBlocking, openNow, phoneBlocks, screenTimeAvailable, shieldIconState, shieldTriesToday, wakeState } from "../lib/blocking";
import { nudgeStatus } from "../lib/nudge";
import { alarmAuthState, alarmAuthorize, alarmsAvailable, hasNative, healthAvailable, healthStepsAvailable, newAlarmId, repCameraAvailable, scheduleOnce, systemAlarmIds } from "../lib/systemNative";
import { connectHealthAll, useSteps } from "../lib/health";
import { blockedNow, makePlan, planMonitors } from "../game/blocking";
import UpdatePill, { versionText } from "./UpdatePill";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const safe = (fn, d = null) => { try { return fn(); } catch { return d; } };
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

export default function SystemCheck({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState({});
  const [cam, setCam] = useState(null);
  const [tick, setTick] = useState(0); // re-read the phone after a test
  const steps = useSteps(user.uid, player);
  const ios = Platform.OS === "ios";

  // ---- App blocking ----
  const stOk = screenTimeAvailable();
  const permOk = stOk && authorized();
  const plan = safe(() => makePlan(player.blocking ?? {}, player.profile, Date.now()));
  const planned = plan ? safe(() => planMonitors(plan, Date.now())) : null;
  const onPhone = stOk ? safe(() => RNDA()?.getActivities?.() ?? [], []) : [];
  const now = plan ? safe(() => blockedNow(plan, Date.now())) : null;
  const open = stOk ? safe(() => openNow(player)) : null;
  const phone = stOk ? safe(() => phoneBlocks()) : null;
  const rules = (player.blocking?.rules ?? []).filter((r) => r.on !== false).length;
  const nudge = stOk ? safe(() => nudgeStatus(), {}) ?? {} : {};

  // ---- Alarms ----
  const alarmOk = alarmsAvailable();
  const alarmState = alarmOk ? alarmAuthState() : null;
  const appAlarms = (player.alarms ?? []).filter((a) => a.on).length;
  const phoneAlarms = alarmOk ? (systemAlarmIds() ?? []).length : 0;

  const icon = stOk ? shieldIconState(player?.blocking?.shieldColor === "blue" ? "blue" : "red") : { ready: false, error: null };
  const rows = [
    { group: t.check.blocking, items: [
      [t.check.stModule, stOk, stOk ? t.check.yes : t.check.needBuild18],
      [t.check.stPerm, permOk, stOk ? (permOk ? t.check.yes : fill(t.check.notGiven, { s: String(authStatus() ?? "?") })) : "–"],
      [t.check.blockOn, !!player.blocking?.on, player.blocking?.on ? fill(t.check.rulesOn, { n: rules }) : t.check.off],
      [t.check.monitors, !!planned && !planned.error && (!player.blocking?.on || onPhone.length >= (planned.monitors?.length ?? 0)),
        planned ? fill(t.check.monitorsLine, { plan: planned.monitors?.length ?? 0, phone: onPhone.length }) + (planned.error ? ` · ${planned.error}` : "") : "–"],
      [t.check.blockedNow, true, now ? fill(t.check.blockedUntil, { t: hm(now.until) }) : t.check.nothingBlocked],
      // What the last unlock really opened on this phone (Dec 29: one app opened everything after a pass).
      ...(open ? [[t.check.openNow, true, fill({ pass: t.check.openPass, app: t.check.openOnly, block: t.check.openBlock, all: t.check.openEvery }[open.what], { t: hm(open.until), names: open.rules.map((r) => r.name || t.blocking.kinds[r.kind]).join(", ") })]] : []),
      ...(phone ? [[t.check.openPhoneTitle, true, fill(t.check.openPhone, { s: phone.all ? t.check.openAll : phone.sealed, a: phone.through })]] : []),
      [t.check.shieldIcon, !stOk || icon.ready, stOk ? (icon.ready ? t.check.yes : icon.error ?? t.check.iconWaiting) : "–"],
      [t.check.nudge, !player.blocking?.nudge?.on || (nudge.running && !nudge.error), !player.blocking?.nudge?.on ? t.check.off
        : nudge.error ? nudge.error : nudge.running ? fill(t.check.nudgeLine, { n: nudge.apps, t: nudge.startMs ? hm(nudge.startMs) : "?" }) : nudge.apps ? t.check.nudgeStopped : t.check.nudgeNoApps],
      // Build 1.11.0: tries counted on the block screen, and the lock that starts when you stop your alarm.
      ...(stOk && hasNative("tries") ? [[t.check.tries, true, fill(t.check.triesLine, { n: shieldTriesToday() })]] : []),
      ...(stOk && hasNative("wakeLock") ? [(() => {
        const w = wakeState() ?? {};
        const on = !!player.blocking?.wakeAuto;
        return [t.check.wake, !w.error, w.error ? String(w.error).slice(0, 80) : !on ? t.check.off
          : w.arm?.from ? fill(t.check.wakeArmed, { d: new Date(w.arm.from).toDateString(), started: w.started && w.started >= w.arm.from ? hm(w.started) : "–" }) : t.check.wakeNotArmed];
      })()] : []),
    ] },
    { group: t.check.alarms, items: [
      [t.check.alarmKit, alarmOk, alarmOk ? t.check.yes : t.check.needIos26],
      [t.check.alarmPerm, alarmState === "authorized", alarmState ?? "–"],
      [t.check.alarmCount, !alarmOk || phoneAlarms >= appAlarms, fill(t.check.alarmLine, { app: appAlarms, phone: phoneAlarms })],
    ] },
    { group: t.check.proof, items: [
      [t.check.camera, repCameraAvailable(), repCameraAvailable() ? t.check.yes : t.check.needBuild19],
    ] },
    { group: t.check.health, items: [
      [t.check.healthKit, healthAvailable(), healthAvailable() ? t.check.yes : t.check.iphoneOnly],
      [t.check.steps, !!steps && steps.today != null, healthStepsAvailable() ? (steps ? fill(t.check.stepsLine, { n: steps.today ?? 0 }) : t.check.notConnected) : t.check.needBuild19],
    ] },
  ];

  const say = (k, v) => setMsg((m) => ({ ...m, [k]: v }));
  async function run(k, fn) { say(k, t.check.working); try { say(k, await fn()); } catch (e) { say(k, fill(t.check.failed, { e: String(e?.message ?? e) })); } setTick(tick + 1); }

  const tests = [
    { k: "perm", show: stOk && !permOk, label: t.check.askPerm, fn: async () => ((await authorize()) ? t.check.yes : t.check.denied) },
    { k: "lock", show: permOk, label: t.check.testLock, fn: async () => { await lockNow(user.uid, player, { until: Date.now() + 15 * 60000, apps: "all", strength: "free" }); return t.check.testLockDone; } },
    { k: "pick", show: stOk, label: t.check.openBlocking, fn: async () => { onClose(); openBlocking(); return ""; } },
    { k: "alarmPerm", show: alarmOk && alarmState !== "authorized", label: t.check.askAlarm, fn: async () => String(await alarmAuthorize()) },
    { k: "alarm", show: alarmOk, label: t.check.testAlarm, fn: async () => { const id = newAlarmId(); const at = Date.now() + 2 * 60000; const ok = await scheduleOnce(id, at, t.check.testAlarmTitle); return ok ? fill(t.check.testAlarmDone, { t: hm(at) }) : t.check.failedPlain; } },
    { k: "cam", show: repCameraAvailable(), label: t.check.testCamera, fn: async () => { setCam("pushup"); return ""; } },
    { k: "health", show: healthAvailable(), label: t.check.connectHealth, fn: async () => ((await connectHealthAll(user.uid)) ? t.check.yes : t.check.failedPlain) },
  ];

  function report() {
    const lines = [`System check ${new Date().toISOString()} · ${Platform.OS} ${Platform.Version}${versionText() ? ` · ${versionText()}` : ""}`];
    for (const g of rows) { lines.push(`\n${g.group}`); for (const [name, ok, v] of g.items) lines.push(`${ok ? "OK " : "!! "} ${name}: ${v}`); }
    for (const x of tests) if (msg[x.k]) lines.push(`test ${x.k}: ${msg[x.k]}`);
    Share.share({ message: lines.join("\n") }).catch(() => {});
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{`‹ ${t.windDown.back}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.check.title}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{ios ? t.check.sub : t.check.webOnly}</Text>
            {versionText() ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{versionText()}</Text> : null}
            <UpdatePill />
            {rows.map((g) => (
              <Frame key={g.group} cut={10} contentStyle={{ padding: 14, gap: 8 }}>
                <Label tone={color.hi}>{g.group}</Label>
                {g.items.map(([name, ok, v]) => (
                  <View key={name} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                    <Text style={{ width: 18, fontFamily: font.bold, fontSize: 14, color: ok ? color.accent : color.gold }}>{ok ? "✓" : "!"}</Text>
                    <Text style={{ flex: 1, fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{name}</Text>
                    <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: ok ? color.text : color.gold, textAlign: "right" }}>{v}</Text>
                  </View>
                ))}
              </Frame>
            ))}
            <Frame cut={10} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.hi}>{t.check.tests}</Label>
              {tests.filter((x) => x.show).map((x) => (
                <View key={x.k} style={{ gap: 4 }}>
                  <SysButton label={x.label} tone={color.line} onPress={() => run(x.k, x.fn)} />
                  {msg[x.k] ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{msg[x.k]}</Text> : null}
                </View>
              ))}
              {!tests.some((x) => x.show) ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.check.noTests}</Text> : null}
            </Frame>
            <SysButton label={t.check.share} onPress={report} />
          </ScrollView>
        </View>
      </SwipeBack>
      {cam ? <RepCamera ex={cam} mode="attempt" limitSec={120} title={t.check.camTitle} onClose={() => setCam(null)} onDone={(r) => { setCam(null); say("cam", fill(t.check.camDone, { n: r.reps, sets: r.sets.join(" + ") || "0" })); }} /> : null}
    </Modal>
  );
}
