// The top of a tab: SYSTEM on the left, room for the coins on the right (CoinPill.js draws those), the name in the
// middle. One place, so Skills, Learn, Friends and Settings start the same way.
import { Text, View } from "react-native";
import { COIN_PILL_W } from "./CoinPill";
import { Label } from "./sys";
import { t } from "../i18n";
import { alpha, useTheme } from "../theme";

export default function TabHead({ title, sub, style }) {
  const { color, font } = useTheme();
  return (
    <View style={style}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4 }}>
        <Label tone={color.hi} style={{ letterSpacing: 5, fontSize: 12 }}>{t.status.system}</Label>
        <View style={{ width: COIN_PILL_W, height: 32 }} />
      </View>
      <Text accessibilityRole="header" style={{ marginTop: 20, textAlign: "center", fontFamily: font.bold, fontSize: 26, letterSpacing: 1, color: "#FFFFFF" }}>{title}</Text>
      {sub ? <Text style={{ marginTop: 4, fontFamily: font.body, fontSize: 14, color: alpha(color.text, 0.82), textAlign: "center" }}>{sub}</Text> : null}
    </View>
  );
}
