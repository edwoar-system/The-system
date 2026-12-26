// Settings › Your day › Days off (game/holidays.js): school holidays for your region (official Dutch dates),
// public holidays, and your own days off. On those days your School (and Work) blocks drop out.
import { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import { REGIONS, dayOff, holidaysOf, nextSchoolHoliday, shiftDay } from "../game/holidays";
import { todayKey } from "../game/quests";
import { addDaysOff, removeDaysOff, setHolidayRegion, setPublicDays } from "../lib/holidays";
import { tapFeel } from "../lib/haptics";
import { SysButton } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
export const dayText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const rangeText = (a, b) => (a === b ? dayText(a) : `${dayText(a)} – ${dayText(b)}`);
// The name of a day off, for the board and here.
export function dayOffName(off) {
  if (!off) return "";
  if (off.kind === "school") return t.holidays.school[off.name] ?? t.holidays.schoolHoliday;
  if (off.kind === "public") return t.holidays.public[off.name] ?? t.holidays.publicHoliday;
  return off.name || t.holidays.ownDefault;
}

function Chip({ on, label, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.accent : "rgba(159,203,255,0.22)", backgroundColor: on ? "rgba(159,203,255,0.12)" : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );
}

// A date you move a day at a time: ‹ Sat 26 Dec ›
function DateStep({ value, min, onChange, label }) {
  const { color, font } = useTheme();
  const btn = (txt, d, dis) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${d < 0 ? "−1" : "+1"}`} disabled={dis} onPress={() => { tapFeel(); onChange(shiftDay(value, d)); }}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", opacity: dis ? 0.35 : 1 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.accent }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ width: 44, fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{label}</Text>
      {btn("‹", -1, !!min && value <= min)}
      <Text style={{ flex: 1, textAlign: "center", fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{dayText(value)}</Text>
      {btn("›", 1, false)}
    </View>
  );
}

export default function DaysOff({ user, player, track = (p) => p }) {
  const { color, font } = useTheme();
  const today = todayKey();
  const h = holidaysOf(player);
  const [adding, setAdding] = useState(false);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [label, setLabel] = useState("");
  const now = dayOff(player, today);
  const next = nextSchoolHoliday(player, today);
  const own = (h.own ?? []).filter((x) => (x.to ?? x.from) >= today);
  const small = { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted };
  return (
    <View style={{ gap: 10 }}>
      {now ? <Text style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: color.gold }}>{fill(now.to && now.to !== today ? t.holidays.todayUntil : t.holidays.today, { name: dayOffName(now), date: now.to ? dayText(now.to) : "" })}</Text> : null}
      <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{t.holidays.regionTitle}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {[null, ...REGIONS].map((r) => <Chip key={r ?? "off"} on={(h.region ?? null) === r} label={t.holidays.regions[r ?? "off"]} onPress={() => track(setHolidayRegion(user.uid, r)).catch(() => {})} />)}
      </View>
      <Text style={small}>{t.holidays.regionSub}</Text>
      {next && !next.now ? <Text style={{ ...small, color: color.text }}>{fill(t.holidays.next, { name: t.holidays.school[next.name], dates: rangeText(next.from, next.to) })}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{t.holidays.publicTitle}</Text>
          <Text style={small}>{t.holidays.publicSub}</Text>
        </View>
        <Switch value={!!h.publicDays} accessibilityLabel={t.holidays.publicTitle} trackColor={{ false: "#1A2740", true: color.frame }} thumbColor="#FFFFFF" onValueChange={(v) => track(setPublicDays(user.uid, v)).catch(() => {})} />
      </View>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{t.holidays.ownTitle}</Text>
      <Text style={small}>{t.holidays.ownSub}</Text>
      {own.map((x) => (
        <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, borderTopWidth: 1, borderTopColor: color.line }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.text }}>{x.label || t.holidays.ownDefault}</Text>
            <Text style={small}>{rangeText(x.from, x.to ?? x.from)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.holidays.remove} ${x.label || ""}`} onPress={() => track(removeDaysOff(user.uid, x.id)).catch(() => {})} hitSlop={8} style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 8 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.holidays.remove}</Text>
          </Pressable>
        </View>
      ))}
      {adding ? (
        <View style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: color.line }}>
          <DateStep label={t.holidays.from} value={from} min={today} onChange={(v) => { setFrom(v); if (to < v) setTo(v); }} />
          <DateStep label={t.holidays.to} value={to} min={from} onChange={setTo} />
          <TextInput value={label} onChangeText={(v) => setLabel(v.slice(0, 40))} placeholder={t.holidays.labelPh} placeholderTextColor={color.muted} accessibilityLabel={t.holidays.labelPh}
            style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <SysButton label={t.holidays.save} onPress={() => { track(addDaysOff(user.uid, { from, to, label: label.trim() })).catch(() => {}); setAdding(false); setLabel(""); }} style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" onPress={() => setAdding(false)} style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.holidays.cancel}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => { setFrom(today); setTo(today); setAdding(true); }} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.holidays.add}</Text>
        </Pressable>
      )}
    </View>
  );
}
