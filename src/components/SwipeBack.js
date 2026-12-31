// Swipe from the left edge to go back, like everywhere on iPhone. Wrap a full-screen page in it; taps and
// vertical scrolling inside still work, only a sideways swipe that starts at the edge is taken.
import { useEffect, useMemo, useRef } from "react";
import { PanResponder, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { go } from "../lib/nav";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const EDGE = 30;

export function useSwipeBack(onBack, enabled = true) {
  const back = useRef(onBack);
  useEffect(() => { back.current = onBack; }, [onBack]);
  return useMemo(() => {
    if (Platform.OS === "web" || !enabled) return {};
    return PanResponder.create({
      // Bubbling, not capture: the innermost page (a skill page inside a tab) gets the swipe first.
      onMoveShouldSetPanResponder: (e, g) => g.x0 < EDGE && g.dx > 14 && Math.abs(g.dy) < g.dx * 0.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (e, g) => { if (g.dx > 70 || g.vx > 0.5) back.current?.(); },
    }).panHandlers;
  }, [enabled]);
}

// home: a full-screen page over the tab bar (a Modal) also gets a small ⌂ at the top right: straight back to the
// quest board, however deep you are (go() closes every page of the tab on the way).
export const HOME_W = 92; // room a page's own top row keeps free on the right for it (coins sat under it, Dec 29)
export default function SwipeBack({ onBack, enabled = true, style, home = false, children }) {
  const pan = useSwipeBack(onBack, enabled);
  return (
    <View style={[{ flex: 1 }, style]} {...pan}>
      {children}
      {home ? <HomeButton /> : null}
    </View>
  );
}

export function HomeButton() {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t.back.home} hitSlop={8} onPress={() => { tapFeel(); go({ tab: "quests" }); }}
      style={({ pressed }) => ({ position: "absolute", top: insets.top + 8, right: 12, height: 36, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6,
        borderWidth: 1, borderColor: alpha(color.accent, 0.35), backgroundColor: pressed ? alpha(color.btnTop, 0.98) : alpha(color.panelBottom, 0.92) })}>
      <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1, color: color.accent }}>{t.back.homeShort}</Text>
    </Pressable>
  );
}
