// In the quest window of an open main quest: "I have something else planned today" (say what and how long; it
// takes the quest's place) and "Done something harder?" (a hard session you logged stands in for it).
// Rules in game/planned.js and game/didit.js; writes in lib/day.js.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Frame, Label, SysButton } from "./sys";
import { PLAN_MINUTES, PLAN_TEXT_MAX, PLAN_TEXT_MIN, canPlanInstead } from "../game/planned";
import { standInChoices, standInFor } from "../game/didit";
import { searchDid, activityById } from "../game/activities";
import { skillAliases } from "../game/custom";
import { skillById } from "../game/guild";
import { completeQuest, planInstead } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { isHard } from "../game/hard";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const nearest = (m) => PLAN_MINUTES.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));

function Chip({ label, on, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
}

// A logged session, in a few words: "Bouldering, 90 min, to my limit".
export function didLabel(d) {
  const name = d.act && activityById[d.act] ? activityById[d.act].name : d.own ?? skillById[d.skill]?.name ?? d.skill;
  return fill(t.planned.didLine, { name, min: d.minutes, level: String(t.did.levels[d.level] ?? "").toLowerCase() });
}

export default function PlanInstead({ user, player, day, questId, onClose, onResult }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pick, setPick] = useState(null); // a matched activity or skill: { kind, id, skill, label }
  const [minutes, setMinutes] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const can = canPlanInstead(day, questId, { hard: isHard(player) });
  const stands = standInFor(questId) ? standInChoices(day) : [];
  if (!can.ok && !stands.length) return null;

  const matches = text.trim().length >= 2 && !pick ? searchDid(text, skillAliases, 8).filter((r) => r.kind === "act" || r.kind === "skill").slice(0, 3) : [];
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await planInstead(user.uid, questId, { text, minutes, skill: pick?.skill ?? null, act: pick?.kind === "act" ? pick.id : null });
      doneFeel();
      onClose();
    } catch (e) {
      setError(t.planned.errors[e.message] ?? t.planned.errors.failed);
      setBusy(false);
    }
  }
  async function standIn(i) {
    setBusy(true);
    setError(null);
    try {
      const r = await completeQuest(user.uid, questId, "main", null, { standIn: i });
      doneFeel();
      onClose();
      setTimeout(() => onResult?.(r), 380);
    } catch {
      setError(t.planned.errors.failed);
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {stands.length ? (
        <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
          <Label tone={color.purple}>{t.planned.harderTitle}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.planned.harderSub}</Text>
          {stands.map((d) => (
            <Pressable key={d.i} accessibilityRole="button" disabled={busy} onPress={() => { tapFeel(); standIn(d.i); }}
              style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.purple, 0.5), backgroundColor: pressed ? alpha(color.purple, 0.16) : "transparent" })}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{fill(t.planned.countIt, { what: didLabel(d) })}</Text>
            </Pressable>
          ))}
        </Frame>
      ) : null}
      {can.ok && !open ? (
        <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.planned.open}</Text>
        </Pressable>
      ) : null}
      {can.ok && open ? (
        <Frame cut={10} contentStyle={{ padding: 14, gap: 10 }}>
          <Label tone={color.hi}>{t.planned.title}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.planned.sub}</Text>
          <TextInput value={text} onChangeText={(v) => { setText(v.slice(0, PLAN_TEXT_MAX)); setPick(null); }} placeholder={t.planned.placeholder} placeholderTextColor={alpha(color.muted, 0.75)}
            accessibilityLabel={t.planned.what} autoFocus returnKeyType="done"
            style={{ minHeight: 48, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
          {pick ? (
            <Pressable accessibilityRole="button" onPress={() => setPick(null)} style={{ minHeight: 36, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{fill(t.planned.counts, { skill: skillById[pick.skill]?.name ?? pick.label })}<Text style={{ color: color.muted }}>{`   ${t.planned.unlink}`}</Text></Text>
            </Pressable>
          ) : matches.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {matches.map((r) => (
                <Chip key={`${r.kind}${r.id}`} label={r.label} onPress={() => {
                  tapFeel();
                  setPick(r);
                  if (r.kind === "act" && activityById[r.id]) setMinutes(nearest(activityById[r.id].minutes));
                  if (text.trim().length < PLAN_TEXT_MIN || r.kind === "act") setText(r.label);
                }} />
              ))}
            </View>
          ) : null}
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.planned.howLong}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {PLAN_MINUTES.map((m) => <Chip key={m} label={`${m} min`} on={minutes === m} onPress={() => setMinutes(m)} />)}
          </View>
          <SysButton label={t.planned.save} disabled={busy || text.trim().length < PLAN_TEXT_MIN} onPress={save} />
          <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.planned.cancel}</Text>
          </Pressable>
        </Frame>
      ) : null}
      {error ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.dangerSoft }}>{error}</Text> : null}
    </View>
  );
}
