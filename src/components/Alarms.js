// Alarms set by The System (AlarmKit, iOS 26+, build 1.7.0). They ring like the Clock app's alarms, and
// when you stop one, the System knows when you got up. Opened from Wind down.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import SwipeBack from "./SwipeBack";
import TimeInput, { fmtTime } from "./TimeInput";
import { Frame, Glow, Label, SysButton } from "./sys";
import { alarmAuthorize, alarmsAvailable, newAlarmId } from "../lib/systemNative";
import { saveAlarms } from "../lib/alarms";
import { ALL_DAYS, WEEKDAYS, fmtHM, nextRing } from "../game/alarms";
import { dayTimes } from "../game/profile";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const dayName = (d) => t.alarms.days[d - 1]; // iOS numbering: 1 = Sunday

function daysText(days) {
  const set = [...(days ?? [])].sort().join(",");
  if (!days?.length || days.length === 7) return t.alarms.everyDay;
  if (set === [...WEEKDAYS].sort().join(",")) return t.alarms.weekdays;
  if (set === "1,7") return t.alarms.weekend;
  return ALL_DAYS.filter((d) => days.includes(d)).map(dayName).join(" ");
}

function whenText(at) {
  if (!at) return t.alarms.notSet;
  const d = new Date(at);
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const same = (a, b) => a.toDateString() === b.toDateString();
  const day = same(d, today) ? t.alarms.today : same(d, tomorrow) ? t.alarms.tomorrow : dayName(d.getDay() + 1);
  return `${day} ${fmtHM(at)}`;
}

export default function Alarms({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const alarms = player?.alarms ?? [];
  const [edit, setEdit] = useState(null); // { id?, h, days, once }
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const can = alarmsAvailable();

  async function save(list) {
    setBusy(true);
    try { await saveAlarms(user.uid, list); } catch { setMsg(t.alarms.failed); } finally { setBusy(false); }
  }

  async function saveEdit() {
    if (can) {
      const state = await alarmAuthorize();
      if (state !== "authorized") { setMsg(t.alarms.denied); return; }
    }
    // A changed alarm gets a new id, so the phone drops the old one and sets the new one.
    const id = newAlarmId() ?? `a${Date.now()}`;
    let entry = { id, h: edit.h, days: edit.days, on: true };
    if (edit.once) {
      const { hour, minute } = { hour: Math.floor(edit.h), minute: Math.round((edit.h % 1) * 60) };
      const d = new Date(); d.setHours(hour, minute, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
      entry = { id, h: edit.h, days: [], on: true, once: d.getTime() };
    }
    const list = edit.id ? alarms.map((a) => (a.id === edit.id ? entry : a)) : [...alarms, entry];
    setEdit(null); setMsg(null);
    await save(list);
  }

  const toggle = (a) => save(alarms.map((x) => (x.id === a.id ? { ...x, on: !x.on, id: !x.on ? (newAlarmId() ?? x.id) : x.id } : x)));
  const remove = (a) => save(alarms.filter((x) => x.id !== a.id));
  const wake = dayTimes(player?.profile).wake;

  const Chip = ({ on, label, onPress }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minWidth: 40, minHeight: 36, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );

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
            <View style={{ gap: 6 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.alarms.title}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{t.alarms.lead}</Text>
              {!can ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold ?? color.muted }}>{t.alarms.needBuild}</Text> : null}
            </View>

            {alarms.map((a) => (
              <Frame key={a.id} cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t.alarms.edit} onPress={() => setEdit({ id: a.id, h: a.h, days: a.days ?? [], once: !!a.once })} style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 30, color: a.on ? "#FFFFFF" : color.muted }}>{fmtTime(a.h)}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>
                      {a.once ? t.alarms.once : daysText(a.days)}{a.on ? ` · ${fill(t.alarms.next, { when: whenText(nextRing(a)) })}` : ""}
                    </Text>
                  </Pressable>
                  <Chip on={a.on} label={a.on ? t.alarms.on : t.alarms.off} onPress={() => toggle(a)} />
                </View>
                <Pressable accessibilityRole="button" onPress={() => remove(a)} hitSlop={6} style={{ alignSelf: "flex-start", minHeight: 32, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{t.alarms.remove}</Text>
                </Pressable>
              </Frame>
            ))}
            {!alarms.length && !edit ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.alarms.none}</Text> : null}

            {edit ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 12 }}>
                <Label tone={color.hi}>{edit.id ? t.alarms.editTitle : t.alarms.newTitle}</Label>
                <TimeInput label={t.alarms.time} value={edit.h} min={3} max={14} onChange={(h) => setEdit({ ...edit, h })} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Chip on={edit.once} label={t.alarms.onceShort} onPress={() => setEdit({ ...edit, once: true, days: [] })} />
                  <Chip on={!edit.once && edit.days.length === 5 && WEEKDAYS.every((d) => edit.days.includes(d))} label={t.alarms.weekdays} onPress={() => setEdit({ ...edit, once: false, days: WEEKDAYS })} />
                  <Chip on={!edit.once && (edit.days.length === 0 || edit.days.length === 7)} label={t.alarms.everyDay} onPress={() => setEdit({ ...edit, once: false, days: ALL_DAYS })} />
                </View>
                {!edit.once ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {ALL_DAYS.map((d) => (
                      <Chip key={d} on={edit.days.includes(d)} label={dayName(d)}
                        onPress={() => setEdit({ ...edit, days: edit.days.includes(d) ? edit.days.filter((x) => x !== d) : [...edit.days, d] })} />
                    ))}
                  </View>
                ) : null}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <SysButton label={t.alarms.save} onPress={saveEdit} disabled={busy || (!edit.once && !edit.days.length)} style={{ flex: 1 }} />
                  <SysButton label={t.alarms.cancel} tone={color.line} onPress={() => setEdit(null)} style={{ flex: 1 }} />
                </View>
              </Frame>
            ) : (
              <SysButton label={t.alarms.add} onPress={() => { setMsg(null); setEdit({ h: wake, days: WEEKDAYS, once: false }); }} />
            )}
            {msg ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{msg}</Text> : null}
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.alarms.clockNote}</Text>
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
