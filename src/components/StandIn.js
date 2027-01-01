// A hard session you just logged, with main quests still open: does it count as one of them (game/didit.js, once a day)?
// Asked after "I did something" (DidIt.js) and after a typed line (SayIt.js, from Quests.js).
// index = its place in day.did. onDone(result of the main it replaced, or null for "keep it as an extra").
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { standInMains } from "../game/didit";
import { completeQuest, currentDay, getQuest } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

// The session's own result with the main it stands in for: the board counts it, the all-clear and the streak too.
export const withStandIn = (r, r2) => (r2 ? { ...r, bonus: (r.bonus ?? 0) + (r2.bonus ?? 0), streak: r2.streak, allClear: r2.allClear, undoable: false } : r);

export default function StandIn({ user, player, index, onDone }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  async function pick(id) {
    setBusy(true);
    try {
      const r2 = await completeQuest(user.uid, id, "main", null, { standIn: index });
      doneFeel();
      onDone(r2);
    } catch { onDone(null); }
  }
  return (
    <Modal transparent animationType="slide" visible onRequestClose={() => onDone(null)}>
      <Pressable accessibilityLabel={t.did.close} onPress={() => onDone(null)} style={{ flex: 1, backgroundColor: alpha(color.bg, 0.6) }} />
      <View style={{ backgroundColor: color.bg, borderTopWidth: 1, borderColor: color.purple }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20, gap: 10, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF", textAlign: "center" }}>{t.did.standTitle}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text, textAlign: "center" }}>{t.did.standSub}</Text>
          {standInMains(currentDay(player, user.uid)).map((m) => (
            <Pressable key={m.id} accessibilityRole="button" disabled={busy} onPress={() => { tapFeel(); pick(m.id); }}
              style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.purple, 0.55), backgroundColor: pressed ? alpha(color.purple, 0.16) : "transparent" })}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{getQuest(m.id, player)?.title ?? m.id}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => onDone(null)} style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.did.standNo}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}
