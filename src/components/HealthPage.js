// Health, sleep and alarms in one place (Settings → Health, sleep & alarms; or tap the steps on the quest screen):
// Apple Health access, steps and the step goal, last night, sleep times, alarms and app blocking.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import Alarms from "./Alarms";
import NumberField from "./NumberField";
import SwipeBack from "./SwipeBack";
import Tune from "./Tune";
import { Frame, Glow, Label, SysButton } from "./sys";
import { connectHealthAll, disconnectHealthAll, fmtSteps, saveStepGoal, stepGoal, useSteps } from "../lib/health";
import { healthAvailable, healthStepsAvailable } from "../lib/systemNative";
import { openBlocking } from "../lib/blocking";
import { fmtDur, fmtHM, nightSummary } from "../game/alarms";
import { todayKey } from "../game/quests";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const DAY = ["S", "M", "T", "W", "T", "F", "S"];

function Week({ week, goal }) {
  const { color, font } = useTheme();
  const top = Math.max(goal, ...week.map((d) => d.value), 1);
  const H = 70;
  return (
    <View style={{ gap: 4 }}>
      <Svg width="100%" height={H} viewBox={`0 0 ${week.length * 20} ${H}`} preserveAspectRatio="none">
        {week.map((d, i) => {
          const h = Math.max(2, (d.value / top) * (H - 4));
          return <Rect key={d.day} x={i * 20 + 4} y={H - h} width={12} height={h} fill={d.value >= goal ? color.accent : alpha(color.accent, 0.35)} />;
        })}
        <Path d={`M0 ${H - (goal / top) * (H - 4)} H${week.length * 20}`} stroke={color.gold} strokeWidth={0.6} strokeDasharray="2 2" />
      </Svg>
      <View style={{ flexDirection: "row" }}>
        {week.map((d) => <Text key={d.day} style={{ flex: 1, textAlign: "center", fontFamily: font.body, fontSize: 10, color: color.muted }}>{DAY[new Date(d.day).getDay()]}</Text>)}
      </View>
    </View>
  );
}

export default function HealthPage({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [alarms, setAlarms] = useState(false);
  const [times, setTimes] = useState(false);
  const data = useSteps(user.uid, player);
  const goal = stepGoal(player);
  const canHealth = healthAvailable();
  const canSteps = healthStepsAvailable();
  const on = !!player?.health?.sleep || !!player?.health?.steps;
  const night = nightSummary(player?.nights?.[todayKey()]);
  const alarmCount = (player?.alarms ?? []).filter((a) => a.on).length;

  async function toggleHealth() {
    setBusy(true);
    try { await (on ? disconnectHealthAll(user.uid) : connectHealthAll(user.uid)); } catch { /* try again */ } finally { setBusy(false); }
  }

  const text = { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text };
  const muted = { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted };

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Glow height={320} at={0.2} />
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.windDown.back}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.health.title}</Text>

            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.hi}>{t.health.apple}</Label>
              {!canHealth ? <Text style={muted}>{t.health.noHealth}</Text> : (
                <>
                  <Text style={text}>{on ? t.health.connected : t.health.lead}</Text>
                  {!canSteps ? <Text style={muted}>{t.health.needBuild}</Text> : null}
                  <SysButton label={on ? t.health.disconnect : t.health.connect} tone={on ? color.line : undefined} onPress={toggleHealth} disabled={busy} />
                  {on ? <Text style={muted}>{t.health.zeroNote}</Text> : null}
                </>
              )}
            </Frame>

            {data ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                <Label tone={color.hi}>{t.health.steps}</Label>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                  <Text style={{ fontFamily: font.num, fontSize: 34, color: (data.today ?? 0) >= goal ? color.accent : "#FFFFFF" }}>{fmtSteps(data.today)}</Text>
                  <Text style={muted}>{fill(t.health.ofGoal, { goal: goal.toLocaleString("en-US") })}</Text>
                </View>
                <View style={{ height: 6, backgroundColor: alpha(color.accent, 0.15) }}>
                  <View style={{ height: 6, width: `${Math.min(100, ((data.today ?? 0) / goal) * 100)}%`, backgroundColor: color.accent }} />
                </View>
                {data.week?.length ? <Week week={data.week} goal={goal} /> : null}
                {data.exercise != null ? <Text style={text}>{fill(t.health.exercise, { n: data.exercise })}</Text> : null}
                <NumberField label={t.health.goal} value={goal} unit={t.health.stepsWord} min={1000} max={50000} width={100} onCommit={(n) => saveStepGoal(user.uid, n)} />
                <Text style={muted}>{t.health.goalNote}</Text>
              </Frame>
            ) : null}

            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.hi}>{t.health.sleep}</Label>
              <Text style={text}>
                {night?.hours ? fill(t.health.lastNight, { from: fmtHM(night.start), to: fmtHM(night.end), d: fmtDur(night.hours) }) : t.health.noNight}
              </Text>
              {night?.snoozes ? <Text style={muted}>{fill(t.health.snoozes, { n: night.snoozes })}</Text> : null}
              <SysButton label={times ? t.health.timesHide : t.health.times} tone={color.line} onPress={() => setTimes(!times)} />
              {times ? <Tune user={user} player={player} only="day" /> : null}
            </Frame>

            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.hi}>{t.health.alarms}</Label>
              <Text style={text}>{alarmCount ? fill(t.health.alarmsOn, { n: alarmCount }) : t.health.alarmsNone}</Text>
              <SysButton label={t.health.alarmsOpen} onPress={() => setAlarms(true)} />
            </Frame>

            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.hi}>{t.health.blocking}</Label>
              <Text style={text}>{player?.blocking?.on ? t.health.blockingOn : t.health.blockingOff}</Text>
              <SysButton label={t.blocking.open} tone={color.line} onPress={() => { onClose(); openBlocking(); }} />
            </Frame>
          </ScrollView>
        </View>
      </SwipeBack>
      {alarms ? <Alarms user={user} player={player} onClose={() => setAlarms(false)} /> : null}
    </Modal>
  );
}
