// "Give me quests": on a skill or course page, add the skill to your picked skills (or take it out) without
// going through Tune. Picked skills are the only ones that give main, guild and sub-scenario quests.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { interestSkills, pickedGroups } from "../game/profile";
import { skillById } from "../game/guild";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export default function QuestsToggle({ user, player, skill }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  if (!user || !player || !skillById[skill]) return null;
  const picked = [...interestSkills(player.profile)];
  const on = picked.includes(skill);
  async function flip() {
    setBusy(true);
    const next = on ? picked.filter((x) => x !== skill) : [...picked, skill];
    try {
      await updateDoc(doc(db, "players", user.uid), { "profile.picked": next, "profile.interests": pickedGroups(next), updatedAt: serverTimestamp() });
      tapFeel();
    } catch { /* stays as it was */ } finally { setBusy(false); }
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}>
      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{fill(on ? t.questsToggle.onSub : t.questsToggle.offSub, { skill: skillById[skill].name })}</Text>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: on, disabled: busy }} accessibilityLabel={t.questsToggle.label} disabled={busy} onPress={flip}
        style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.text }}>{on ? t.questsToggle.on : t.questsToggle.off}</Text>
      </Pressable>
    </View>
  );
}
