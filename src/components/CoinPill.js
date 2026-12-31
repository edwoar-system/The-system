// Your coins, always at the top right of the tabs (Shell draws it over every tab but Status, which has its own
// Shop button). Tap = the shop.
import { Pressable, View } from "react-native";
import { Coins } from "./sys";
import { openShop } from "../lib/shop";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

export const COIN_PILL_W = 76; // room a tab header keeps free on the right for it

export default function CoinPill({ coins, top }) {
  const { color } = useTheme();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top, right: 0, left: 0, alignItems: "center", zIndex: 20 }}>
      <View pointerEvents="box-none" style={{ width: "100%", maxWidth: 520, alignItems: "flex-end", paddingRight: 14 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t.shop.open}, ${coins}`} onPress={() => { tapFeel(); openShop(); }} hitSlop={8}
          style={({ pressed }) => ({ minHeight: 32, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.gold, 0.35),
            backgroundColor: pressed ? alpha(color.gold, 0.16) : color.bg })}>
          <Coins value={coins} size={16} />
        </Pressable>
      </View>
    </View>
  );
}
