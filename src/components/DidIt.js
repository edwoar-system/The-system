// "I did something": pick the skill, how hard it was (play, train, push) and roughly how long. Rules in game/didit.js.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DID_LEVELS, DID_ORDER, didId, didQuest, didSkills, openQuestFor } from "../game/didit";
import { searchSkills } from "../game/goals";
import { EXERCISES } from "../game/gym";
import { exercisesFor, setsMuscles } from "../game/routines";
import { skillById } from "../game/guild";
import { questCoins, questXp } from "../game/economy";
import { completeQuest, currentDay, getQuest } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Coins, Label, SysButton } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Chip({ label, on, onPress, wide }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ flex: wide ? 1 : undefined, minHeight: 42, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : "rgba(159,203,255,0.24)", backgroundColor: on ? "rgba(159,203,255,0.16)" : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
}

export default function DidIt({ user, player, onClose, onDone, initialSkill = null }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [skill, setSkill] = useState(initialSkill);
  const [ex, setEx] = useState({}); // exercise id → sets
  const [allEx, setAllEx] = useState(false);
  const [level, setLevel] = useState("play");
  const [chipMin, setChipMin] = useState(DID_LEVELS.play.def);
  const [typedMin, setTypedMin] = useState("");
  const minutes = Math.min(240, Math.round(Number(typedMin)) || chipMin);
  const setMinutes = (m) => { setChipMin(m); setTypedMin(""); };
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const mine = didSkills(player);
  const found = searchSkills(q);
  const day = currentDay(player, user.uid);
  const open = skill && level !== "play" ? openQuestFor(day, skill, (id) => getQuest(id, player)) : null;
  const preview = skill ? didQuest(didId(skill, level, minutes)) : null;
  const reward = preview ? { coins: questCoins(preview), xp: questXp(preview) } : null;

  function pickLevel(l) { setLevel(l); if (!typedMin) setChipMin(DID_LEVELS[l].def); }
  async function save() {
    if (!skill || busy) return;
    setBusy(true);
    setError(false);
    const id = open ? open.id : didId(skill, level, minutes);
    const sets = Object.fromEntries(Object.entries(ex).filter(([, n]) => n > 0));
    const gym = Object.keys(sets).length ? { gym: { muscles: setsMuscles(sets), minutes } } : {};
    try {
      const r = await completeQuest(user.uid, id, open ? open.slot : "did", null, open ? gym : { note, ex: sets, ...gym });
      doneFeel();
      onDone?.(r, id);
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable accessibilityLabel={t.did.close} onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(1,4,10,0.6)" }} />
      <View style={{ maxHeight: "86%", backgroundColor: color.bg, borderTopWidth: 1, borderColor: color.frame }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF", textAlign: "center" }}>{t.did.title}</Text>

          {!skill ? (
            <>
              {mine.length ? <Label tone={color.hi}>{t.did.yours}</Label> : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {mine.slice(0, 15).map((id) => <Chip key={id} label={skillById[id].name} onPress={() => { tapFeel(); setSkill(id); }} />)}
              </View>
              <TextInput value={q} onChangeText={setQ} placeholder={t.did.search} placeholderTextColor={color.muted} accessibilityLabel={t.did.search}
                style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)" }} />
              {found.length ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {found.map((id) => <Chip key={id} label={skillById[id].name} onPress={() => { tapFeel(); setSkill(id); }} />)}
                </View>
              ) : null}
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>{skillById[skill].name}</Text>
                <Pressable accessibilityRole="button" onPress={() => setSkill(null)} hitSlop={8} style={{ minHeight: 40, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.did.change}</Text>
                </Pressable>
              </View>
              {DID_ORDER.map((l) => {
                const on = level === l;
                return (
                  <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tapFeel(); pickLevel(l); }}
                    style={{ padding: 12, gap: 2, borderWidth: 1, borderColor: on ? color.frame : "rgba(159,203,255,0.2)", backgroundColor: on ? "rgba(159,203,255,0.12)" : "transparent" }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? "#FFFFFF" : color.text }}>{t.did.levels[l]}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.did.levelSub[l]}</Text>
                  </Pressable>
                );
              })}
              <Label tone={color.hi}>{t.did.howLong}</Label>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {DID_LEVELS[level].minutes.map((m) => <Chip key={m} wide label={fill(t.did.min, { n: m })} on={!typedMin && minutes === m} onPress={() => setMinutes(m)} />)}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.text }}>{t.did.typeMin}</Text>
                <TextInput value={typedMin} onChangeText={(v) => setTypedMin(v.replace(/[^0-9]/g, "").slice(0, 3))} keyboardType="number-pad" placeholder="–" placeholderTextColor={color.muted} accessibilityLabel={t.did.typeMin}
                  style={{ width: 70, minHeight: 44, textAlign: "center", fontFamily: font.num, fontSize: 18, color: "#FFFFFF", borderWidth: 1, borderColor: typedMin ? color.frame : "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)" }} />
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.sheet.minutesShort}</Text>
              </View>
              {exercisesFor(skill, EXERCISES).length ? (
                <>
                  <Label tone={color.hi}>{t.did.exercises}</Label>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.did.exercisesSub}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {exercisesFor(skill, EXERCISES).slice(0, allEx ? 99 : 12).map((e) => {
                      const n = ex[e.id] ?? 0;
                      return (
                        <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={fill(t.did.exSets, { name: e.name, n })} accessibilityHint={t.did.exHint}
                          onPress={() => { tapFeel(); setEx((x) => ({ ...x, [e.id]: n + 1 })); }} onLongPress={() => setEx((x) => ({ ...x, [e.id]: 0 }))}
                          style={{ minHeight: 40, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: n ? color.frame : "rgba(159,203,255,0.24)", backgroundColor: n ? "rgba(159,203,255,0.16)" : "transparent" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: n ? "#FFFFFF" : color.text }}>{e.name}</Text>
                          {n ? <Text style={{ fontFamily: font.num, fontSize: 13, color: color.purple }}>{`×${n}`}</Text> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                  {!allEx && exercisesFor(skill, EXERCISES).length > 12 ? (
                    <Pressable accessibilityRole="button" onPress={() => setAllEx(true)} style={{ minHeight: 40, justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(t.did.moreEx, { n: exercisesFor(skill, EXERCISES).length - 12 })}</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : null}
              <TextInput value={note} onChangeText={setNote} maxLength={80} placeholder={t.did.notePlaceholder} placeholderTextColor={color.muted} accessibilityLabel={t.did.note}
                style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)" }} />
              {open ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: color.gold }}>{fill(t.did.counts, { quest: open.title })}</Text> : null}
              {reward && !open ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Coins value={reward.coins} sign="+" size={15} />
                  <Text style={{ fontFamily: font.num, fontSize: 14, color: color.accent }}>{`+${reward.xp} EXP`}</Text>
                </View>
              ) : null}
              {error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.did.failed}</Text> : null}
              <SysButton label={busy ? t.did.saving : t.did.save} onPress={save} disabled={busy} />
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
