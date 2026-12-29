// A reset you can trust (Dec 29): what goes, what stays, and a second tap before it happens. Used by App blocking and
// Settings → Reset. onReset returns a promise: true = done, false = you stepped back.
import { useState } from "react";
import { Text, View } from "react-native";
import { SysButton } from "./sys";
import { doneFeel, tapFeel } from "../lib/haptics";
import { t } from "../i18n";
import { useTheme } from "../theme";

export default function StartOver({ goes, stays, button, done, stop, onReset, errText }) {
  const { color, font } = useTheme();
  const [step, setStep] = useState("ask"); // ask | sure | busy | done
  const [error, setError] = useState(null);
  const w = t.startOver;
  async function go() {
    setStep("busy"); setError(null);
    try {
      const ok = await onReset();
      if (ok) doneFeel();
      setStep(ok ? "done" : "ask");
    } catch (e) { setError(errText?.(e) ?? w.failed); setStep("ask"); }
  }
  const Line = ({ label, text }) => (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <Text style={{ width: 44, fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.muted }}>{label}</Text>
      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{text}</Text>
    </View>
  );
  if (step === "done") return <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: color.accent }}>{done}</Text>;
  return (
    <View style={{ gap: 10 }}>
      <Line label={w.goes} text={goes} />
      {stays ? <Line label={w.stays} text={stays} /> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{error}</Text> : null}
      {stop ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{stop}</Text>
        : step === "ask" ? <SysButton label={button} tone={color.line} onPress={() => { tapFeel(); setError(null); setStep("sure"); }} />
          : (
            <View style={{ gap: 8 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{w.sure}</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <SysButton label={w.keep} tone={color.line} disabled={step === "busy"} onPress={() => { tapFeel(); setStep("ask"); }} style={{ flex: 1 }} />
                <SysButton label={step === "busy" ? w.busy : w.yes} tone={color.danger} disabled={step === "busy"} onPress={go} style={{ flex: 1 }} />
              </View>
            </View>
          )}
    </View>
  );
}
