// A small link to a skill's page (ranks, quests, your log), from wherever the skill is practised: a course,
// the word of the day, philosophy, a priority, a plan for the week. Uses go() (lib/nav.js), so the back pill
// brings you back.
import { Pressable, Text } from "react-native";
import { skillById } from "../game/guild";
import { go } from "../lib/nav";
import { useTheme } from "../theme";
import { t } from "../i18n";

export default function SkillLink({ skill, from, style, label }) {
  const { color, font } = useTheme();
  const s = skillById[skill];
  if (!s) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => go({ tab: "skills", skillFocus: skill }, from)} hitSlop={4}
      style={({ pressed }) => [{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start", opacity: pressed ? 0.6 : 1 }, style]}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{label ?? t.skillLink.open.split("{name}").join(s.name)}</Text>
    </Pressable>
  );
}
