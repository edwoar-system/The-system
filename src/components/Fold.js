// One line per thing you rarely change: what it is, what it's set to, and the rest opens in place (Dec 29, Edward:
// "more logical"). FoldList draws the group, Fold one line. Used by App blocking and Settings.
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";

export function FoldList({ children, style, onLayout }) {
  const { color } = useTheme();
  return <View onLayout={onLayout} style={[{ borderLeftWidth: 1, borderLeftColor: alpha(color.accent, 0.45), borderBottomWidth: 1, borderBottomColor: alpha(color.accent, 0.14), backgroundColor: alpha(color.panelBottom, 0.6) }, style]}>{children}</View>;
}

// onBody: where the opened part starts inside this line (to scroll to something in it).
export default function Fold({ title, value, tone, open = false, onToggle, onLayout, onBody, children }) {
  const { color, font } = useTheme();
  return (
    <View onLayout={onLayout} style={{ borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.14), backgroundColor: open ? alpha(color.panelTop, 0.75) : "transparent" }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={value ? `${title}, ${value}` : title} onPress={() => { tapFeel(); onToggle?.(); }}
        style={({ pressed }) => ({ minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? alpha(color.accent, 0.08) : "transparent" })}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: tone ?? "#FFFFFF" }}>{title}</Text>
          {value ? <Text numberOfLines={open ? undefined : 1} style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{value}</Text> : null}
        </View>
        <Svg width={14} height={14} viewBox="0 0 24 24" style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}><Path d="M9 5l7 7-7 7" fill="none" stroke={open ? color.accent : color.muted} strokeWidth={2} /></Svg>
      </Pressable>
      {open ? <View onLayout={onBody ? (e) => onBody(e.nativeEvent.layout.y) : undefined} style={{ paddingHorizontal: 14, paddingTop: 2, paddingBottom: 18, gap: 10 }}>{children}</View> : null}
    </View>
  );
}
