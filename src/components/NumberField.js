// A number you type yourself (8.5 minutes, 7 unlocks, 12 coins): commits when you finish typing.
// Out-of-range values are clamped; a comma works as a decimal point.
import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useTheme } from "../theme";

export default function NumberField({ label, value, unit, min = 0, max = 9999, decimals = 0, onCommit, disabled, width = 84 }) {
  const { color, font } = useTheme();
  const show = (v) => (v == null || Number.isNaN(v) ? "" : String(v));
  const [text, setText] = useState(show(value));
  useEffect(() => { setText(show(value)); }, [value]);
  function commit() {
    const n = Number(String(text).replace(",", ".").trim());
    if (!String(text).trim() || Number.isNaN(n)) { setText(show(value)); return; }
    const f = 10 ** decimals;
    const v = Math.min(max, Math.max(min, Math.round(n * f) / f));
    setText(show(v));
    if (v !== value) onCommit?.(v);
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, opacity: disabled ? 0.45 : 1 }}>
      {label ? <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: color.text }}>{label}</Text> : null}
      <TextInput value={text} onChangeText={setText} onBlur={commit} onSubmitEditing={commit} editable={!disabled}
        keyboardType={decimals ? "decimal-pad" : "number-pad"} returnKeyType="done" selectTextOnFocus accessibilityLabel={label}
        style={{ width, minHeight: 40, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.bodyBold, fontSize: 14, textAlign: "right" }} />
      {unit ? <Text style={{ minWidth: 34, fontFamily: font.body, fontSize: 13, color: color.muted }}>{unit}</Text> : null}
    </View>
  );
}
