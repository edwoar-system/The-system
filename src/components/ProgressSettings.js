// Settings › Look and feel › Progress and effects: Past you, Then and now, the screen effect, the year in squares and
// the collection's look (game/progress.js). Everything here is on by default and can be switched off.
import { Pressable, Text, View } from "react-native";
import { COLLECTION_THEMES, progressOpts } from "../game/progress";
import { setProgress } from "../lib/progress";
import { tapFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";

function Switch({ on, title, sub, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{title}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{sub}</Text>
      </View>
      <View style={{ width: 46, height: 26, borderWidth: 1, borderColor: on ? color.accent : "rgba(159,203,255,0.35)", backgroundColor: on ? "rgba(159,203,255,0.25)" : "transparent", justifyContent: "center", paddingHorizontal: 3 }}>
        <View style={{ width: 18, height: 18, backgroundColor: on ? "#FFFFFF" : color.muted, alignSelf: on ? "flex-end" : "flex-start" }} />
      </View>
    </Pressable>
  );
}

export default function ProgressSettings({ user, player, track = (p) => p }) {
  const { color, font } = useTheme();
  const o = progressOpts(player);
  const s = t.progress.settings;
  const set = (patch) => { tapFeel(); track(setProgress(user.uid, patch)).catch(() => {}); };
  return (
    <View style={{ gap: 4 }}>
      <Switch on={o.ghost} title={s.ghost} sub={s.ghostSub} onPress={() => set({ ghost: !o.ghost })} />
      <Switch on={o.thenNow} title={s.thenNow} sub={s.thenNowSub} onPress={() => set({ thenNow: !o.thenNow })} />
      <Switch on={o.fx} title={s.fx} sub={s.fxSub} onPress={() => set({ fx: !o.fx })} />
      <Switch on={o.pixels} title={s.pixels} sub={s.pixelsSub} onPress={() => set({ pixels: !o.pixels })} />
      <View style={{ gap: 8, paddingTop: 8 }}>
        <View style={{ gap: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{s.collection}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{s.collectionSub}</Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[...COLLECTION_THEMES, "off"].map((id) => {
            const on = o.collection === id;
            return (
              <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => set({ collection: id })}
                style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.accent : color.line,
                  backgroundColor: on ? "rgba(159,203,255,0.1)" : pressed ? "rgba(159,203,255,0.05)" : "transparent" })}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? color.hi : color.text }}>{t.collection.themes[id]}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.collection.themeSub[o.collection]}</Text>
      </View>
    </View>
  );
}
