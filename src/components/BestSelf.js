// "What would the best version of you do right now?" A small line on the quest screen. Tap it to see the
// best version of you, in your own words (profile.bestSelf), or to write it the first time.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { patchProfile } from "../lib/player";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, SysButton } from "./sys";
import { PrioSheet } from "./Priorities";
import { prioList } from "../game/priorities";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

export default function BestSelf({ user, player, onLog, style }) {
  const { color, font } = useTheme();
  const saved = player.profile?.bestSelf ?? "";
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(saved);
  const [state, setState] = useState(null);
  const [prio, setPrio] = useState(false);
  async function save() {
    setState("saving");
    try { await patchProfile(user.uid, { bestSelf: text.trim().slice(0, 400) || null }); setEdit(false); setState(null); } catch { setState("error"); }
  }
  if (!open) {
    return (
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} style={[{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 10 }, style]}>
        <View style={{ width: 7, height: 7, borderWidth: 1, borderColor: color.gold, transform: [{ rotate: "45deg" }] }} />
        <Text style={{ flex: 1, fontFamily: font.bodyMedium, fontSize: 13, color: color.gold }}>{t.bestSelf.ask}</Text>
      </Pressable>
    );
  }
  const writing = edit || !saved;
  return (
    <Frame cut={12} style={style} contentStyle={{ padding: 16, gap: 10 }}>
      <Label tone={color.gold}>{t.bestSelf.title}</Label>
      {writing ? (
        <>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.bestSelf.writeSub}</Text>
          <TextInput value={text} onChangeText={setText} multiline maxLength={400} placeholder={t.bestSelf.placeholder} placeholderTextColor={color.muted} accessibilityLabel={t.bestSelf.title}
            style={{ minHeight: 90, padding: 12, fontFamily: font.body, fontSize: 15, lineHeight: 21, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7), textAlignVertical: "top" }} />
          <SysButton label={state === "saving" ? t.bestSelf.saving : t.bestSelf.save} onPress={save} disabled={!text.trim() || state === "saving"} />
          {state === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.bestSelf.failed}</Text> : null}
        </>
      ) : (
        <>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 24, color: "#FFFFFF" }}>{saved}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.gold }}>{t.bestSelf.question}</Text>
          <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
            <Pressable accessibilityRole="button" onPress={() => { setOpen(false); onLog?.(); }} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.bestSelf.did}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setText(saved); setEdit(true); }} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.bestSelf.edit}</Text>
            </Pressable>
          </View>
        </>
      )}
      {/* The list of what matters most right now (only offered here until you've written one). */}
      {!prioList(player).length ? (
        <Pressable accessibilityRole="button" onPress={() => setPrio(true)} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.gold }}>{t.prio.open}</Text>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => { setOpen(false); setEdit(false); }} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-end" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.bestSelf.close}</Text>
      </Pressable>
      {prio ? <PrioSheet user={user} player={player} onClose={() => setPrio(false)} /> : null}
    </Frame>
  );
}
