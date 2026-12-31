// One day of your year (Dec 31, Edward: "the year spread should be connected to the evening journals… and the notes"):
// the evening journal, how you woke up, what you thought about, what you wrote and what you did, on one sheet over
// the grid. ‹ and › go through the days. Every day can be written or changed here, also long after (no coins then).
// Your own words are set in the book face (Literata), so they read as yours and not as the System's.
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Literata_400Regular } from "@expo-google-fonts/literata/400Regular";
import Svg, { Path } from "react-native-svg";
import { addDays } from "../game/pixels";
import { morningOf, wrote } from "../game/journal";
import { drinkLine, drinksToday, splitDrinks } from "../game/drinks";
import { questionById, stepsOf } from "../game/questions";
import { todayKey } from "../game/quests";
import { quickToday } from "../game/quick";
import { editJournal, saveJournal } from "../lib/journal";
import { currentDay } from "../lib/day";
import { useDay } from "../lib/pixels";
import { tapFeel } from "../lib/haptics";
import JournalForm from "./JournalForm";
import { eveningDone } from "./todayRows";
import { Label, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const longDate = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const hourOf = (at) => { const ms = at?.toMillis?.() ?? (at?.seconds ? at.seconds * 1000 : null); if (ms == null) return ""; const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

function Step({ label, off, d, onPress }) {
  const { color } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress}
      style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center", opacity: off ? 0.25 : 1 }}>
      <Svg width={18} height={18} viewBox="0 0 24 24"><Path d={d} fill="none" stroke={color.accent} strokeWidth={2.4} strokeLinecap="round" /></Svg>
    </Pressable>
  );
}

function Part({ title, action, children }) {
  const { color } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 24 }}>
        <Label tone={color.hi}>{title}</Label>
        {action}
      </View>
      {children}
    </View>
  );
}

// A small question above, your answer under it.
function Said({ q, a, face }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 2 }}>
      {q ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{q}</Text> : null}
      <Text selectable style={{ fontFamily: face, fontSize: 16, lineHeight: 24, color: "#FFFFFF" }}>{a}</Text>
    </View>
  );
}

export default function DaySheet({ user, player, date, today, first, entry, answers, loading, version, onDate, onSaved, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [writing, setWriting] = useState(false);
  const [ready] = useFonts({ Literata_400Regular });
  const face = ready ? "Literata_400Regular" : font.body;
  const w = t.day;
  const future = date > today;
  const did = useDay(user.uid, future ? null : date, version);

  const isToday = date === today;
  const has = wrote(entry);
  const m = morningOf(entry);
  const poems = (player?.myPoems ?? []).filter((p) => p?.at && todayKey(new Date(p.at)) === date);
  const drank = isToday ? drinksToday(player) : splitDrinks(entry?.glasses ?? 0, entry?.drinks);
  const glasses = isToday ? quickToday(player).water ?? 0 : entry?.glasses ?? 0;
  const list = did ?? [];
  const sub = [list.length ? fill(list.length === 1 ? w.doneOne : w.done, { n: list.length }) : null, glasses ? fill(glasses === 1 ? w.glassOne : w.glasses, { n: glasses }) : null].filter(Boolean).join("  ·  ");

  async function save(lines) {
    if (isToday && !currentDay(player, user.uid).journal) await saveJournal(user.uid, { ...lines, done: eveningDone(player, currentDay(player, user.uid)) });
    else await editJournal(user.uid, date, lines);
    onSaved(date, lines);
    setWriting(false);
  }
  const link = (label, onPress) => (
    <Pressable accessibilityRole="button" onPress={() => { tapFeel(); onPress(); }} hitSlop={10}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={w.close} onPress={onClose} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: alpha(color.bg, 0.6) }} />
      <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }}>
        <View style={{ width: "100%", maxWidth: 560, alignSelf: "center", maxHeight: height * 0.84, backgroundColor: color.btnBottom, borderTopWidth: 1, borderTopColor: color.frame }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingTop: 6, borderBottomWidth: 1, borderBottomColor: color.line }}>
            <Step label={w.prev} off={!!first && date <= first} d="M15 5l-7 7 7 7" onPress={() => { tapFeel(); onDate(addDays(date, -1)); }} />
            <View style={{ flex: 1, alignItems: "center", gap: 1, paddingBottom: 8, paddingTop: 2 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF", textAlign: "center" }}>{isToday ? fill(w.today, { date: longDate(date) }) : longDate(date)}</Text>
              {future || sub ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{future ? w.notYet : sub}</Text> : null}
            </View>
            <Step label={w.next} off={date >= today} d="M9 5l7 7-7 7" onPress={() => { tapFeel(); onDate(addDays(date, 1)); }} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 14) + 14, gap: 22 }}>
            {future ? null : (
              <Part title={w.journal} action={has && !writing ? link(w.change, () => setWriting(true)) : null}>
                {writing ? <JournalForm key={date} date={date} entry={entry} label={w.save} onSave={save} />
                  : has ? (
                    <View style={{ gap: 14 }}>
                      {[["well", w.well], ["better", w.better], ["tomorrow", w.tomorrow]].map(([k, q]) => (entry[k] ? <Said key={k} q={q} a={entry[k]} face={face} /> : null))}
                    </View>
                  ) : loading ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.pixels.loading}</Text>
                    : isToday ? <SysButton label={w.writeTonight} onPress={() => { tapFeel(); setWriting(true); }} />
                      : (
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                          <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{w.empty}</Text>
                          {link(w.writeNow, () => setWriting(true))}
                        </View>
                      )}
              </Part>
            )}
            {m ? (
              <Part title={w.morning}>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>
                  {[m.quality != null ? fill(m.hours != null ? w.slept : w.sleptOnly, { h: m.hours, q: t.morning.quality[m.quality]?.toLowerCase() }) : null, m.feel != null ? fill(w.felt, { f: t.morning.feels[m.feel]?.toLowerCase() }) : null].filter(Boolean).join(" ")}
                </Text>
                {m.note ? <Said a={m.note} face={face} /> : null}
              </Part>
            ) : null}
            {(answers ?? []).map((x) => {
              const q = questionById(x.id);
              const steps = q ? stepsOf(q) : [];
              return (
                <Part key={x.key} title={w.thought}>
                  <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{x.kind === "exercise" ? (x.name ?? q?.name) : (x.q ?? q?.q)}</Text>
                  {Object.entries(x.answers ?? {}).filter(([, a]) => a).map(([id, a]) => <Said key={id} q={x.kind === "exercise" ? steps.find((s) => s.id === id)?.q : null} a={a} face={face} />)}
                </Part>
              );
            })}
            {poems.map((p) => (
              <Part key={p.id} title={w.poem}>
                {p.title ? <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{p.title}</Text> : null}
                <Said a={p.text} face={face} />
              </Part>
            ))}
            {!future && list.length ? (
              <Part title={w.did}>
                <View>
                  {list.map((e, i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 12, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: alpha(color.accent, 0.1) }}>
                      <Text style={{ width: 40, fontFamily: font.num, fontSize: 14, lineHeight: 20, color: color.muted }}>{hourOf(e.at)}</Text>
                      <Text style={{ flex: 1, fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{e.title}</Text>
                    </View>
                  ))}
                </View>
              </Part>
            ) : null}
            {glasses ? <Part title={w.drank}><Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{drinkLine(drank, t.drinks.small)}</Text></Part> : null}
            {future ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{w.futureLine}</Text> : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
