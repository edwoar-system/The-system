// Low battery (game/battery.js, lib/battery.js): the sheet that turns it on, changes it or ends it, and the line in
// the MAIN QUESTS card that shows it's on. Opened from + QUEST, the injury card and Settings › Your quests.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton, alpha } from "./sys";
import { setBattery } from "../lib/battery";
import { doneFeel, tapFeel } from "../lib/haptics";
import { BATTERY_DEFAULTS, BATTERY_MIN, BATTERY_N, BATTERY_REMIND, batteryOn, batteryPicks, batterySettings } from "../game/battery";
import { guildQuest, skillById } from "../game/guild";
import { isHard } from "../game/hard";
import { todayKey } from "../game/quests";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Chips({ list, on, pick, label }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {list.map((k) => {
        const sel = on === k;
        return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: sel }} onPress={() => { tapFeel(); pick(k); }}
            style={{ minHeight: 44, minWidth: 52, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: sel ? color.frame : alpha(color.accent, 0.25), backgroundColor: sel ? alpha(color.accent, 0.16) : "transparent" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: sel ? "#FFFFFF" : color.text }}>{label(k)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// A small battery drawn in views: one bar per thing a day.
function BatteryMark({ bars = 1, size = 1, tone }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }} importantForAccessibility="no-hide-descendants">
      <View style={{ width: 22 * size, height: 11 * size, borderWidth: 1.5, borderColor: tone, padding: 1.5, flexDirection: "row", gap: 1.5 }}>
        {[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, backgroundColor: i < bars ? tone : "transparent" }} />)}
      </View>
      <View style={{ width: 2 * size, height: 5 * size, backgroundColor: tone }} />
    </View>
  );
}

const skillName = (id) => skillById[id.slice(2)]?.name ?? id.slice(2);

export function BatterySheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const cur = batterySettings(player);
  const on = !!cur;
  const [n, setN] = useState(cur?.n ?? BATTERY_DEFAULTS.n);
  const [min, setMin] = useState(cur?.min ?? BATTERY_DEFAULTS.min);
  const [remind, setRemind] = useState(cur?.remind ?? BATTERY_DEFAULTS.remind);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const hard = isHard(player);
  const today = todayKey();
  const picks = batteryPicks({ ...player, lowBattery: { n, min, remind } }, today, (id) => !!guildQuest(id));
  async function save(settings) {
    if (busy) return;
    setBusy(true); setErr(null);
    try { await setBattery(user.uid, settings); doneFeel(); onClose(); } catch { setErr(t.battery.failed); setBusy(false); }
  }
  const small = { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted };
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.battery.back}`}</Text>
            </Pressable>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <BatteryMark bars={1} size={1.4} tone={color.gold} />
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{t.battery.title}</Text>
            </View>
            <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{t.battery.intro}</Text>
            <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.battery.whatTitle}</Label>
              {[fill(t.battery.what.board, { n, min }), remind ? fill(t.battery.what.remind, { n: remind }) : t.battery.what.noRemind, t.battery.what.zone, t.battery.what.shield].map((l, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 13, color: color.gold }}>·</Text>
                  <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{l}</Text>
                </View>
              ))}
            </Frame>
            <Label tone={color.hi}>{t.battery.howMany}</Label>
            <Chips list={BATTERY_N} on={n} pick={setN} label={(k) => String(k)} />
            <Label tone={color.hi}>{t.battery.howLong}</Label>
            <Chips list={BATTERY_MIN} on={min} pick={setMin} label={(k) => fill(t.battery.minutes, { n: k })} />
            <Label tone={color.hi}>{t.battery.reminders}</Label>
            <Chips list={BATTERY_REMIND} on={remind} pick={setRemind} label={(k) => (k ? String(k) : t.battery.off)} />
            {picks.length ? (
              <View style={{ gap: 4 }}>
                <Label tone={color.hi}>{t.battery.todayTitle}</Label>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{picks.map(skillName).join(" · ")}</Text>
                <Text style={small}>{t.battery.todaySub}</Text>
              </View>
            ) : null}
            {hard ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{t.battery.hard}</Text> : null}
            {err ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{err}</Text> : null}
            {!hard ? <SysButton label={on ? t.battery.save : t.battery.turnOn} disabled={busy} onPress={() => save({ n, min, remind })} /> : null}
            {on ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => save(null)} style={{ minHeight: 48, justifyContent: "center", alignSelf: "center", paddingHorizontal: 16 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.battery.turnOff}</Text>
              </Pressable>
            ) : null}
            <Text style={small}>{t.battery.note}</Text>
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}

// In the MAIN QUESTS card while it's on: what today is, and a way to change it.
export function BatteryLine({ user, player, date }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  if (!batteryOn(player, date)) return null;
  const b = batterySettings(player);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityHint={t.battery.change} onPress={() => { tapFeel(); setOpen(true); }}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: color.line, backgroundColor: alpha(color.gold, 0.06) }}>
        <BatteryMark bars={1} tone={color.gold} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.gold }}>{t.battery.lineTitle}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.text }}>{fill(t.battery.line, { n: b.n, min: b.min })}</Text>
        </View>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{`${t.battery.change} ›`}</Text>
      </Pressable>
      {open ? <BatterySheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// Settings › Your quests: on or off at a glance, the sheet to change it.
export function BatterySetting({ user, player }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const on = batteryOn(player, todayKey());
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }}>
        <BatteryMark bars={1} tone={on ? color.gold : color.muted} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{t.battery.title}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{on ? fill(t.battery.line, batterySettings(player)) : t.battery.settingSub}</Text>
        </View>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? color.gold : color.accent }}>{on ? t.battery.isOn : `${t.battery.set} ›`}</Text>
      </Pressable>
      {open ? <BatterySheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export { BatteryMark };
