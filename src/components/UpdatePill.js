// "New version ready · tap to restart" (lib/ota.js): over the app, and inside full screens that would cover that one.
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { canUpdate, lookForUpdate, restartForUpdate, runningVersion, useOta } from "../lib/ota";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { fill } from "./skillParts";

export default function UpdatePill({ over = false, style }) {
  const { ready } = useOta();
  const insets = useSafeAreaInsets();
  const { color } = useTheme();
  if (!ready) return null;
  return (
    <View pointerEvents="box-none" style={[{ alignItems: "center" }, over && { position: "absolute", top: insets.top + 6, left: 0, right: 0 }, style]}>
      <Pressable accessibilityRole="button" onPress={restartForUpdate}
        style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 16, justifyContent: "center", borderWidth: 1, borderColor: color.accent, backgroundColor: pressed ? color.btnTop : color.panelTop })}>
        <Text style={{ fontFamily: "Oxanium_700Bold", fontSize: 13, letterSpacing: 1, color: "#FFFFFF" }}>{t.stage.updateReady}</Text>
      </Pressable>
    </View>
  );
}

// Which version runs on this phone, and a look for a newer one (Settings → Account).
export const versionText = () => {
  const v = runningVersion();
  if (!v) return null;
  const when = v.at ? v.at.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "?";
  return fill(v.builtIn ? t.stage.asInstalled : t.stage.updated, { v: v.app ?? "?", when });
};
export function VersionLine() {
  const { color, font } = useTheme();
  const { ready, looking, said } = useOta();
  const text = versionText();
  if (!text) return null;
  const label = ready ? t.stage.updateReady : looking ? t.stage.looking : said === "latest" ? t.stage.latest : said === "failed" ? t.stage.lookFailed : t.stage.look;
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{text}</Text>
      {canUpdate() ? (
        <Pressable accessibilityRole="button" disabled={looking} onPress={ready ? restartForUpdate : lookForUpdate} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: ready ? color.gold : color.accent }}>{label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
