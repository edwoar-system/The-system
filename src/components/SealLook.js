// How the seal breaks when you open an app (game/breakStyles.js): pick a style and a colour, preview it.
// Saved as players.sealLook = { style, color }. In App blocking (under Block screen) and Settings → Feel.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import Unlock from "./Unlock";
import { Label } from "./sys";
import { BREAK_COLORS, BREAK_STYLES, PICK_COLORS, breakStyleById } from "../game/breakStyles";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const saveLook = (uid, look) => setDoc(doc(db, "players", uid), { sealLook: look, updatedAt: serverTimestamp() }, { merge: true });

function Chip({ on, label, swatch, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress}
      style={{ minHeight: 38, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      {swatch ? <View style={{ width: 12, height: 12, backgroundColor: swatch, borderWidth: swatch === "auto" ? 1 : 0, borderColor: color.muted }} /> : null}
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
}

export default function SealLook({ user, player, style }) {
  const { color, font } = useTheme();
  const look = { style: breakStyleById[player?.sealLook?.style] ? player.sealLook.style : "glass", color: PICK_COLORS.includes(player?.sealLook?.color) ? player.sealLook.color : "auto" };
  const [preview, setPreview] = useState(false);
  const pick = (next) => { tapFeel(); saveLook(user.uid, { ...look, ...next }).catch(() => {}); };
  return (
    <View style={[{ gap: 8 }, style]}>
      <Label tone={color.hi}>{t.sealLook.title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.sealLook.sub}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {BREAK_STYLES.map((s) => <Chip key={s.id} on={look.style === s.id} label={t.sealLook.styles[s.id].name} onPress={() => pick({ style: s.id })} />)}
      </View>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.sealLook.styles[look.style].line}</Text>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.sealLook.colour}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {PICK_COLORS.map((c) => <Chip key={c} on={look.color === c} label={t.sealLook.colours[c]} swatch={c === "auto" ? BREAK_COLORS[breakStyleById[look.style].tint] : BREAK_COLORS[c]} onPress={() => pick({ color: c })} />)}
      </View>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setPreview(true); }}
        style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.18) : alpha(color.accent, 0.08) })}>
        <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1.5, color: "#FFFFFF" }}>{t.sealLook.preview}</Text>
      </Pressable>
      {preview ? (
        <Unlock look={look} kind={t.sealLook.previewKind} minutes={15} cost={0} note={t.sealLook.previewNote}
          onConfirm={() => Promise.resolve()} onClose={() => setPreview(false)} />
      ) : null}
    </View>
  );
}
