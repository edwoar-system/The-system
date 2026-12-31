// Injuries (game/injury.js): add one (where, how bad), the weekly "Is it better?", and the card on the quest board.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import { Frame, Label, SysButton } from "./sys";
import { BONE_KINDS, INJURY_KINDS, INJURY_LEVELS, INJURY_MODES, INJURY_PARTS, MAX_INJURIES, SPORT_CHOICES, WHEN, activeInjuries, checkDue, injuryDays, injuryPhase, seeSomeone, sinceFor } from "../game/injury";
import { answerInjury, deleteInjury, editInjury, saveInjury, setInjuryMode } from "../lib/injury";
import { todayKey } from "../game/quests";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { BatteryMark, BatterySheet } from "./LowBattery";
import { batteryOn } from "../game/battery";
import { isHard } from "../game/hard";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function Choice({ on, label, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );
}

// Where it is in healing, in one sentence (game/injury.js injuryPhase).
function PhaseLine({ inj, today }) {
  const { color, font } = useTheme();
  const ph = injuryPhase(inj, today);
  return <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.injury.phases[ph.phase], { week: ph.week ?? "", day: ph.day ?? "" })}</Text>;
}

export function InjurySheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const list = activeInjuries(player);
  const [part, setPart] = useState(null);
  const [kind, setKind] = useState(null);
  const [when, setWhen] = useState("today");
  const [sport, setSport] = useState("none");
  const [exercises, setExercises] = useState(false);
  const [level, setLevel] = useState("mild");
  const [mode, setMode] = useState(player?.injuryMode === "easy" ? "easy" : "push");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const today = todayKey();
  async function go(fn) { setBusy(true); try { await fn(); doneFeel(); } finally { setBusy(false); } }
  const text = { fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text };
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardFit>
          <View style={{ flex: 1, backgroundColor: color.bg }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{`‹ ${t.windDown.back}`}</Text>
              </Pressable>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.injury.title}</Text>
              <Text style={{ ...text, color: color.muted }}>{t.injury.sub}</Text>

              {list.length ? (
                <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                  <Label tone={color.hi}>{t.injury.modeTitle}</Label>
                  <View style={{ gap: 6 }}>
                    {INJURY_MODES.map((m) => <Choice key={m} on={(player?.injuryMode === "easy" ? "easy" : "push") === m} label={t.injury.modes[m]} onPress={() => go(() => setInjuryMode(user.uid, m))} />)}
                  </View>
                  <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.injury.modeSub}</Text>
                </Frame>
              ) : null}

              {list.map((x) => (
                <Frame key={x.id} cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{t.injury.partsTitle[x.part]}</Text>
                    <Pressable accessibilityRole="button" disabled={busy} onPress={() => go(() => deleteInjury(user.uid, x.id))} hitSlop={8} style={{ minHeight: 36, justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.injury.remove}</Text>
                    </Pressable>
                  </View>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{`${t.injury.kindShort[x.kind ?? "strain"]} · ${t.injury.levels[x.level]} · ${fill(t.injury.since, { date: dateText(x.since), n: injuryDays(x, today) })}`}</Text>
                  <PhaseLine inj={x} today={today} />
                  {x.note ? <Text style={text}>{x.note}</Text> : null}
                  {x.sport ? (
                    <View style={{ gap: 6 }}>
                      <Label tone={color.hi}>{t.injury.sportTitle}</Label>
                      <View style={{ gap: 6 }}>
                        {SPORT_CHOICES.map((c) => <Choice key={c} on={x.sport === c} label={t.injury.sports[c]} onPress={() => go(() => editInjury(user.uid, x.id, { sport: c }))} />)}
                      </View>
                    </View>
                  ) : null}
                  {BONE_KINDS.includes(x.kind) ? (
                    <View style={{ gap: 6 }}>
                      <Label tone={color.hi}>{t.injury.exTitle}</Label>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        <Choice on={!!x.exercises} label={t.injury.exYes} onPress={() => go(() => editInjury(user.uid, x.id, { exercises: true }))} />
                        <Choice on={!x.exercises} label={t.injury.exNo} onPress={() => go(() => editInjury(user.uid, x.id, { exercises: false }))} />
                      </View>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {["better", "same", "worse", "healed"].map((a) => <Choice key={a} label={t.injury.answers[a]} onPress={() => go(() => answerInjury(user.uid, x.id, a))} />)}
                  </View>
                  {seeSomeone(x, today) ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 19, color: color.gold }}>{t.injury.physio}</Text> : null}
                </Frame>
              ))}

              {list.length < MAX_INJURIES ? (
                <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                  <Label tone={color.hi}>{t.injury.where}</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {INJURY_PARTS.map((p) => <Choice key={p} on={part === p} label={t.injury.partsTitle[p]} onPress={() => { tapFeel(); setPart(p); setKind(p === "head" ? "concussion" : kind === "concussion" ? null : kind); }} />)}
                  </View>
                  <Label tone={color.hi}>{t.injury.what}</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {INJURY_KINDS.filter((k) => (k === "concussion") === (part === "head")).map((k) => <Choice key={k} on={kind === k} label={t.injury.kinds[k]} onPress={() => { tapFeel(); setKind(k); }} />)}
                  </View>
                  {BONE_KINDS.includes(kind) ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{part === "collarbone" ? `${t.injury.boneNote} ${t.injury.collarbone}` : t.injury.boneNote}</Text> : null}
                  {kind === "concussion" ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{t.injury.concussionNote}</Text> : null}
                  <Label tone={color.hi}>{t.injury.when}</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {Object.keys(WHEN).map((w) => <Choice key={w} on={when === w} label={t.injury.whens[w]} onPress={() => setWhen(w)} />)}
                  </View>
                  {BONE_KINDS.includes(kind) || kind === "concussion" ? (
                    <>
                      <Label tone={color.hi}>{t.injury.sportTitle}</Label>
                      <View style={{ gap: 6 }}>
                        {SPORT_CHOICES.map((c) => <Choice key={c} on={sport === c} label={t.injury.sports[c]} onPress={() => setSport(c)} />)}
                      </View>
                    </>
                  ) : null}
                  {BONE_KINDS.includes(kind) ? (
                    <>
                      <Label tone={color.hi}>{t.injury.exTitle}</Label>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        <Choice on={exercises} label={t.injury.exYes} onPress={() => setExercises(true)} />
                        <Choice on={!exercises} label={t.injury.exNo} onPress={() => setExercises(false)} />
                      </View>
                    </>
                  ) : null}
                  <Label tone={color.hi}>{t.injury.how}</Label>
                  <View style={{ gap: 6 }}>
                    {INJURY_LEVELS.map((l) => <Choice key={l} on={level === l} label={t.injury.levels[l]} onPress={() => setLevel(l)} />)}
                  </View>
                  {!list.length ? (
                    <>
                      <Label tone={color.hi}>{t.injury.modeTitle}</Label>
                      <View style={{ gap: 6 }}>
                        {INJURY_MODES.map((m) => <Choice key={m} on={mode === m} label={t.injury.modes[m]} onPress={() => setMode(m)} />)}
                      </View>
                    </>
                  ) : null}
                  <TextInput value={note} onChangeText={(v) => setNote(v.slice(0, 120))} placeholder={t.injury.note} placeholderTextColor={color.muted} accessibilityLabel={t.injury.note}
                    style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                  <SysButton label={t.injury.save} disabled={!part || !kind || busy} onPress={() => go(async () => {
                    await saveInjury(user.uid, { part, kind, level, since: sinceFor(when, today), sport, exercises, note: note.trim(), ...(!list.length ? { mode } : {}) });
                    setPart(null); setKind(null); setWhen("today"); setSport("none"); setExercises(false); setNote(""); setLevel("mild");
                  })} />
                </Frame>
              ) : <Text style={{ ...text, color: color.muted }}>{t.injury.max}</Text>}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.injury.redFlags}</Text>
            </ScrollView>
          </View>
        </KeyboardFit>
      </SwipeBack>
    </Modal>
  );
}

// On the quest board: the injury and, once a week, "Is it better?".
export function InjuryCard({ user, player }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const [battery, setBattery] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = activeInjuries(player);
  if (!list.length) return null;
  const today = todayKey();
  const due = list.find((x) => checkDue(x, today));
  const physio = list.find((x) => seeSomeone(x, today));
  return (
    <Frame cut={10} contentStyle={{ padding: 12, gap: 8 }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={{ gap: 4 }}>
        <Label tone={color.gold}>{t.injury.cardTitle}</Label>
        {list.map((x) => (
          <View key={x.id} style={{ gap: 2 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.text }}>{`${t.injury.partsTitle[x.part]} · ${t.injury.kindShort[x.kind ?? "strain"]}`}</Text>
            <PhaseLine inj={x} today={today} />
          </View>
        ))}
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{player?.injuryMode === "easy" ? t.injury.cardEasy : t.injury.cardPush}</Text>
      </Pressable>
      {due ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{fill(t.injury.check, { part: t.injury.parts[due.part] })}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {["better", "same", "worse", "healed"].map((a) => (
              <Pressable key={a} accessibilityRole="button" disabled={busy} onPress={async () => { setBusy(true); try { await answerInjury(user.uid, due.id, a); doneFeel(); } finally { setBusy(false); } }}
                style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{t.injury.answers[a]}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {physio ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.gold }}>{t.injury.physio}</Text> : null}
      {/* Can't do much and tired too: Low battery is one tap away (game/battery.js). */}
      {!batteryOn(player, today) && !isHard(player) ? (
        <Pressable accessibilityRole="button" onPress={() => setBattery(true)} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <BatteryMark bars={1} tone={color.gold} />
          <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 12, lineHeight: 17, color: color.accent }}>{`${t.battery.injuryTip} ›`}</Text>
        </Pressable>
      ) : null}
      {open ? <InjurySheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
      {battery ? <BatterySheet user={user} player={player} onClose={() => setBattery(false)} /> : null}
    </Frame>
  );
}
