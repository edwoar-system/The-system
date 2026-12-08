// "Most important right now" (game/priorities.js): a short card on the quest board with the first three, and the
// list itself to edit (add, link a skill, order, remove). Opened from the card or from "the best version of you".
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import { Frame, Label, SysButton } from "./sys";
import { PRIO_MAX, PRIO_TEXT_MAX, PRIO_TEXT_MIN, addPrio, movePrio, prioList, removePrio } from "../game/priorities";
import { skillsFor } from "../game/activities";
import { skillAliases } from "../game/custom";
import { skillById } from "../game/guild";
import { savePriorities } from "../lib/priorities";
import { doneFeel, tapFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// The card on the quest board (only when you've written something).
export function PrioCard({ user, player, style }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const list = prioList(player);
  if (!list.length) return null;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.prio.title}: ${list.map((p) => p.text).join(", ")}`} onPress={() => { tapFeel(); setOpen(true); }} style={style}>
        <Frame kind="quiet" cut={10} contentStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
          <Label tone={color.gold}>{t.prio.title}</Label>
          {list.slice(0, 3).map((p, i) => (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
              <Text style={{ width: 14, fontFamily: font.num, fontSize: i ? 13 : 15, color: i ? color.muted : color.gold }}>{i + 1}</Text>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: i ? font.body : font.bodyBold, fontSize: i ? 13 : 15, color: i ? color.text : "#FFFFFF" }}>{p.text}</Text>
            </View>
          ))}
          {list.length > 3 ? <Text style={{ marginLeft: 24, fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.prio.more, { n: list.length - 3 })}</Text> : null}
        </Frame>
      </Pressable>
      {open ? <PrioSheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// The list: your words, in order, each maybe linked to a skill.
export function PrioSheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState(() => prioList(player));
  const [text, setText] = useState("");
  const [skill, setSkill] = useState(null);
  const [state, setState] = useState(null); // null | "saving" | "error"
  const matches = !skill ? skillsFor(text, skillAliases) : [];
  async function write(next) {
    setList(next);
    setState("saving");
    try { await savePriorities(user.uid, next); setState(null); } catch { setState("error"); }
  }
  function add() {
    const next = addPrio(list, { text, skill });
    if (next === list) return;
    doneFeel();
    setText("");
    setSkill(null);
    write(next);
  }
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardFit>
          <View style={{ flex: 1, backgroundColor: color.bg }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 36, paddingHorizontal: 16, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.prio.back}`}</Text>
              </Pressable>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{t.prio.sheetTitle}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.prio.sheetSub}</Text>
              {list.map((p, i) => (
                <Frame key={p.id} cut={10} contentStyle={{ paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={{ width: 18, fontFamily: font.num, fontSize: 18, color: i ? color.muted : color.gold }}>{i + 1}</Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{p.text}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{p.skill && skillById[p.skill] ? fill(t.prio.linked, { skill: skillById[p.skill].name }) : t.prio.noSkill}</Text>
                  </View>
                  {i ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={fill(t.prio.up, { text: p.text })} onPress={() => { tapFeel(); write(movePrio(list, p.id, -1)); }} hitSlop={6} style={{ width: 36, minHeight: 40, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 17, color: color.accent }}>↑</Text>
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={fill(t.prio.remove, { text: p.text })} onPress={() => { tapFeel(); write(removePrio(list, p.id)); }} hitSlop={6} style={{ width: 36, minHeight: 40, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.muted }}>✕</Text>
                  </Pressable>
                </Frame>
              ))}
              {list.length < PRIO_MAX ? (
                <Frame cut={10} contentStyle={{ padding: 12, gap: 8 }}>
                  <TextInput value={text} onChangeText={(v) => { setText(v.slice(0, PRIO_TEXT_MAX)); setSkill(null); }} placeholder={list.length ? t.prio.placeholderMore : t.prio.placeholder} placeholderTextColor="#4A5A7A"
                    accessibilityLabel={t.prio.add} returnKeyType="done" onSubmitEditing={add}
                    style={{ minHeight: 48, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)" }} />
                  {skill ? (
                    <Pressable accessibilityRole="button" onPress={() => setSkill(null)} style={{ minHeight: 36, justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{fill(t.prio.linked, { skill: skillById[skill]?.name ?? skill })}<Text style={{ color: color.muted }}>{`   ${t.prio.unlink}`}</Text></Text>
                    </Pressable>
                  ) : matches.length ? (
                    <View style={{ gap: 6 }}>
                      <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.prio.linkAsk}</Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {matches.map((s) => (
                          <Pressable key={s} accessibilityRole="button" onPress={() => { tapFeel(); setSkill(s); }}
                            style={{ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)" }}>
                            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{skillById[s]?.name ?? s}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : null}
                  <SysButton label={t.prio.addButton} disabled={text.trim().length < PRIO_TEXT_MIN} onPress={add} />
                </Frame>
              ) : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.prio.full, { n: PRIO_MAX })}</Text>}
              {state === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.prio.failed}</Text> : null}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.prio.how}</Text>
            </ScrollView>
          </View>
        </KeyboardFit>
      </SwipeBack>
    </Modal>
  );
}
