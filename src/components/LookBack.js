// Looking back on a year (game/lookBack.js): your year in light on top, one question on the screen, and as much room to
// write as you like. A square lights up for every answer. What you wrote is set in the book face, like in your diary.
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Literata_400Regular } from "@expo-google-fonts/literata/400Regular";
import { LOOK_QS, answeredQs } from "../game/lookBack";
import { firstDay, levelAt } from "../game/pixels";
import { minutesIn } from "../game/skillYear";
import { skillById } from "../game/guild";
import { saveLook } from "../lib/lookBack";
import { useSkillYears } from "../lib/skillYear";
import { doneFeel, tapFeel } from "../lib/haptics";
import KeyboardFit from "./KeyboardFit";
import { Hours, LightStrip, LitArt } from "./Lights";
import { Glow, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// One square per question: lit when you wrote something, a light edge for the one you're at.
function Steps({ answers, at, onPick }) {
  const { color } = useTheme();
  return (
    <View style={{ flexDirection: "row" }}>
      {LOOK_QS.map((id, i) => {
        const on = !!String(answers[id] ?? "").trim();
        return (
          <Pressable key={id} accessibilityRole="button" accessibilityLabel={fill(t.look.step, { n: i + 1, of: LOOK_QS.length })} accessibilityState={{ selected: i === at, checked: on }} onPress={() => onPick(i)} style={{ width: 24, height: 44, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 12, height: 12, backgroundColor: on ? "transparent" : alpha(color.accent, 0.16), borderWidth: i === at && !on ? 1 : 0, borderColor: color.hi }}>
              {on ? <View style={{ position: "absolute", left: -8, top: -8 }}><LitArt parts={{ [i === at ? 3 : 2]: "M0 0h9l3 3v9h-12z" }} w={12} h={12} pad={8} bloom={i === at ? 0.8 : 0.5} /></View> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// What you put the most time in that year, next to "what did you get better at?".
function TopHours({ user, player, year }) {
  const { color, font } = useTheme();
  const data = useSkillYears(user.uid, player, [year, year + 1]);
  if (!data?.[year]) return null;
  const top = Object.keys(data[year].skills).filter((id) => skillById[id]).map((id) => ({ id, min: minutesIn(id, player.skills, data[year].doc, data[year + 1]?.doc) })).filter((x) => x.min >= 60).sort((a, b) => b.min - a.min).slice(0, 3);
  if (!top.length) return null;
  return (
    <View style={{ flexDirection: "row", gap: 22, flexWrap: "wrap" }}>
      {top.map((x) => <View key={x.id} style={{ gap: 1 }}><Hours minutes={Math.round(x.min / 60) * 60} size={24} /><Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{skillById[x.id].name}</Text></View>)}
    </View>
  );
}

export default function LookBack({ user, player, days, year, today, look, onPut, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [ready] = useFonts({ Literata_400Regular });
  const face = ready ? "Literata_400Regular" : font.body;
  const w = t.look;
  const done = answeredQs(look.answers).length;
  // Written before: open on what you wrote. Else on the first question you haven't answered.
  const [at, setAt] = useState(done >= 3 ? LOOK_QS.length : Math.max(0, LOOK_QS.findIndex((id) => !String(look.answers[id] ?? "").trim())));
  const id = LOOK_QS[at];
  const [text, setText] = useState(look.answers[id] ?? "");
  const [width, setWidth] = useState(0);
  const end = at >= LOOK_QS.length;

  const keep = () => {
    if (!id || text.trim() === String(look.answers[id] ?? "").trim()) return;
    onPut(id, text.trim());
    saveLook(user.uid, year, id, text).catch(() => {});
  };
  const to = (i) => { tapFeel(); keep(); setAt(i); setText(look.answers[LOOK_QS[i]] ?? ""); if (i >= LOOK_QS.length) doneFeel(); };
  const close = () => { keep(); onClose(); };

  return (
    <Modal animationType="fade" visible onRequestClose={() => (at > 0 && !end ? to(at - 1) : close())}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <Glow height={520} at={0.1} />
        <KeyboardFit>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 6, paddingBottom: Math.max(insets.bottom, 14) + 10, paddingHorizontal: 18, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginLeft: -6 }}>
              <Steps answers={{ ...look.answers, ...(id ? { [id]: text } : null) }} at={at} onPick={to} />
              <Pressable accessibilityRole="button" onPress={close} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{w.close}</Text></Pressable>
            </View>
            <Text style={{ marginTop: 14, fontFamily: font.displayHeavy, fontSize: 30, letterSpacing: 3, color: "#FFFFFF" }}>{year}</Text>
            <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ marginTop: 10, minHeight: 60 }}>
              {width ? <LightStrip from={`${year}-01-01`} to={`${year}-12-31`} today={today} start={firstDay(days)} light={(key) => levelAt(days, key)} width={width} /> : null}
            </View>

            {end ? (
              <View style={{ marginTop: 22, gap: 20 }}>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{done ? fill(w.kept, { year: year + 1 }) : w.none}</Text>
                {LOOK_QS.map((q, i) => (String(look.answers[q] ?? "").trim() ? (
                  <Pressable key={q} accessibilityRole="button" accessibilityHint={w.change} onPress={() => to(i)} style={({ pressed }) => ({ gap: 3, opacity: pressed ? 0.7 : 1 })}>
                    <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{fill(w.q[q], { year, next: year + 1 })}</Text>
                    <Text style={{ fontFamily: face, fontSize: 17, lineHeight: 26, color: "#FFFFFF" }}>{look.answers[q]}</Text>
                  </Pressable>
                ) : null))}
                <SysButton label={w.done} onPress={close} />
              </View>
            ) : (
              <View key={id} style={{ marginTop: 22, gap: 14, flex: 1 }}>
                {at === 0 && look.before ? (
                  <View style={{ gap: 3, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: color.gold }}>
                    <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(w.before, { year })}</Text>
                    <Text style={{ fontFamily: face, fontSize: 16, lineHeight: 24, color: "#FFFFFF" }}>{look.before}</Text>
                  </View>
                ) : null}
                <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 31, color: "#FFFFFF" }}>{fill(w.q[id], { year, next: year + 1 })}</Text>
                {id === "better" ? <TopHours user={user} player={player} year={year} /> : null}
                <TextInput value={text} onChangeText={setText} multiline maxLength={1500} placeholder={w.placeholder} placeholderTextColor={color.muted} accessibilityLabel={fill(w.q[id], { year, next: year + 1 })}
                  style={{ minHeight: 130, paddingTop: 10, paddingBottom: 12, fontFamily: face, fontSize: 18, lineHeight: 28, color: "#FFFFFF", textAlignVertical: "top", borderBottomWidth: 1, borderBottomColor: alpha(color.accent, 0.4), ...(Platform.OS === "web" ? { outlineStyle: "none" } : null) }} />
                <View style={{ flex: 1, minHeight: 10 }} />
                <SysButton label={at === LOOK_QS.length - 1 ? w.last : text.trim() ? w.next : w.skip} onPress={() => to(at + 1)} />
              </View>
            )}
          </ScrollView>
        </KeyboardFit>
      </View>
    </Modal>
  );
}
