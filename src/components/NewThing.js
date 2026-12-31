// Grows with you (game/reveal.js): when something new appears on a new player's app, this card says what it is,
// once. "Got it" keeps it; "Not for me" hides it again (Settings → What The System shows brings it back).
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Frame, Label } from "./sys";
import { nextNew } from "../game/reveal";
import { markSeen, setShow } from "../lib/reveal";
import { go } from "../lib/nav";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

// Where "Show me" goes, for the ones that don't live on the quest board.
const SHOW = { penalty: { tab: "status" }, taper: { tab: "skills" } };

export default function NewThing({ user, player, date, style }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const f = nextNew(player, date);
  if (!f) return null;
  const words = t.reveal.items[f.id];
  if (!words) return null;
  const act = async (fn) => { if (busy) return; setBusy(true); tapFeel(); try { await fn(); } catch { /* best effort */ } finally { setBusy(false); } };
  return (
    <Frame kind="quiet" cut={10} tone={color.accent} style={style} contentStyle={{ paddingVertical: 12, paddingHorizontal: 16, gap: 6 }}>
      <Label tone={color.accent}>{t.reveal.newLabel}</Label>
      <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{words.title}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{words.line}</Text>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => act(async () => { await markSeen(user.uid, player, f.id); if (SHOW[f.id]) go(SHOW[f.id], { tab: "quests" }); })}
          style={({ pressed }) => ({ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.18) : alpha(color.accent, 0.08) })}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{SHOW[f.id] ? t.reveal.showMe : t.reveal.gotIt}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => act(() => setShow(user.uid, player, f.id, false))}
          style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.reveal.notForMe}</Text>
        </Pressable>
      </View>
    </Frame>
  );
}
