// The three lines of the evening journal: tonight on the quest screen (Evening.js) or any other day (DaySheet.js).
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { doneFeel } from "../lib/haptics";
import { SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { clearDraft, useDraft } from "../lib/draft";

function Line({ label, value, onChange }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline accessibilityLabel={label} maxLength={500}
        style={{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.body, fontSize: 15, lineHeight: 20, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.28), backgroundColor: alpha(color.panelBottom, 0.7) }} />
    </View>
  );
}

// The three lines, for tonight or for any other day (the day's page). What you type stays as a draft for that day
// until it's saved (lib/draft.js). onSave gets the lines and returns a promise.
export default function JournalForm({ date, entry = null, label, onSave }) {
  const { color, font } = useTheme();
  const d = `journal:${date}`;
  const [well, setWell] = useDraft(`${d}:well`, entry?.well ?? "");
  const [better, setBetter] = useDraft(`${d}:better`, entry?.better ?? "");
  const [tomorrow, setTomorrow] = useDraft(`${d}:tomorrow`, entry?.tomorrow ?? "");
  const [state, setState] = useState(null); // null | "saving" | "error"
  async function save() {
    setState("saving");
    try { await onSave({ well, better, tomorrow }); clearDraft(`${d}:well`, `${d}:better`, `${d}:tomorrow`); doneFeel(); } catch { setState("error"); }
  }
  return (
    <View style={{ gap: 12 }}>
      <Line label={t.evening.well} value={well} onChange={setWell} />
      <Line label={t.evening.better} value={better} onChange={setBetter} />
      <Line label={t.evening.tomorrow} value={tomorrow} onChange={setTomorrow} />
      {state === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.evening.failed}</Text> : null}
      <SysButton label={state === "saving" ? t.evening.saving : label} onPress={save} disabled={state === "saving"} />
    </View>
  );
}
