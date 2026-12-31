// "What did you train?" inside "I did something": pick moves or tricks of the skill (flare, 2000, frontside 180…),
// minutes for each, and say when you landed one or got it clean. Your own moves can be added.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { DEFAULT_MOVE_MIN, OWN_MAX, STAGES, movesFor, ownMoveId, searchMoves } from "../game/moves";
import { tapFeel } from "../lib/haptics";
import { Label } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export function addOwnMove(uid, player, skill, name) {
  const clean = String(name ?? "").trim().slice(0, 40);
  if (!clean) return null;
  const list = player?.myMoves?.[skill] ?? [];
  const id = ownMoveId(clean);
  if (list.some((m) => m.id === id) || list.length >= OWN_MAX) return list.find((m) => m.id === id) ?? null;
  const move = { id, name: clean };
  setDoc(doc(db, "players", uid), { myMoves: { [skill]: [...list, move] }, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  return move;
}

// value = { id: { min, stage? } }
export default function MovePicker({ uid, player, skill, value, onChange }) {
  const { color, font } = useTheme();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [own, setOwn] = useState("");
  const [extra, setExtra] = useState([]); // own moves added just now (before the player doc updates)
  const prog = player?.moves?.[skill] ?? {};
  const all = [...extra.filter((m) => !movesFor(skill, player).some((x) => x.id === m.id)).map((m) => ({ ...m, group: "Yours", own: true })), ...movesFor(skill, player)];
  const found = q.trim() ? searchMoves(skill, q, player) : all;
  const byId = Object.fromEntries(all.map((m) => [m.id, m]));
  const chosen = Object.keys(value);

  const set = (id, v) => onChange({ ...value, [id]: { ...(value[id] ?? { min: DEFAULT_MOVE_MIN }), ...v } });
  const toggle = (id) => { tapFeel(); if (value[id]) { const n = { ...value }; delete n[id]; onChange(n); } else set(id, {}); };
  function addOwn() {
    const m = addOwnMove(uid, player, skill, own);
    if (m) { setExtra((x) => [...x, m]); set(m.id, {}); }
    setOwn(""); setAdding(false);
  }

  const chip = (on) => ({ minHeight: 36, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.2), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" });
  const stepBtn = { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) };

  return (
    <View style={{ gap: 8 }}>
      <Label tone={color.hi}>{t.moves.title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.moves.sub}</Text>

      {chosen.map((id) => {
        const m = byId[id];
        const v = value[id];
        const was = prog[id]?.stage ?? "learning";
        const stage = v.stage ?? was;
        return (
          <View key={id} style={{ padding: 10, gap: 8, borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.accent, 0.06) }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{m?.name ?? id}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t.moves.less} onPress={() => set(id, { min: Math.max(1, (v.min ?? DEFAULT_MOVE_MIN) - 1) })} style={stepBtn}><Text style={{ color: "#FFFFFF", fontSize: 18 }}>−</Text></Pressable>
              <Text style={{ minWidth: 52, textAlign: "center", fontFamily: font.num, fontSize: 15, color: "#FFFFFF" }}>{fill(t.moves.min, { n: v.min ?? DEFAULT_MOVE_MIN })}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t.moves.more} onPress={() => set(id, { min: Math.min(120, (v.min ?? DEFAULT_MOVE_MIN) + 1) })} style={stepBtn}><Text style={{ color: "#FFFFFF", fontSize: 18 }}>+</Text></Pressable>
            </View>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {STAGES.map((s) => {
                const on = stage === s;
                const back = STAGES.indexOf(s) < STAGES.indexOf(was); // progress only goes forward
                return (
                  <Pressable key={s} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: back }} disabled={back} onPress={() => { tapFeel(); set(id, { stage: s }); }}
                    style={{ ...chip(on), flex: 1, alignItems: "center", opacity: back ? 0.4 : 1 }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? (s === "learning" ? "#FFFFFF" : color.accent) : color.text }}>{t.moves.stages[s]}</Text>
                  </Pressable>
                );
              })}
            </View>
            {prog[id]?.min ? <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{fill(t.moves.sofar, { min: Math.round(prog[id].min), n: prog[id].n })}</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => toggle(id)} style={{ alignSelf: "flex-start", minHeight: 28, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{t.moves.remove}</Text>
            </Pressable>
          </View>
        );
      })}

      {all.length > 10 ? (
        <TextInput value={q} onChangeText={setQ} placeholder={t.moves.search} placeholderTextColor={color.muted} accessibilityLabel={t.moves.search} autoCorrect={false}
          style={{ minHeight: 40, paddingHorizontal: 10, fontFamily: font.body, fontSize: 14, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {found.filter((m) => !value[m.id]).slice(0, q ? 30 : 18).map((m) => (
          <Pressable key={m.id} accessibilityRole="button" onPress={() => toggle(m.id)} style={chip(false)}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{m.name}{prog[m.id]?.stage && prog[m.id].stage !== "learning" ? " ✓" : ""}</Text>
          </Pressable>
        ))}
        {adding ? null : (
          <Pressable accessibilityRole="button" onPress={() => { setAdding(true); setOwn(q); }} style={chip(false)}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.hi }}>{t.moves.addOwn}</Text>
          </Pressable>
        )}
      </View>
      {adding ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput value={own} onChangeText={setOwn} onSubmitEditing={addOwn} autoFocus placeholder={t.moves.ownPh} placeholderTextColor={color.muted} accessibilityLabel={t.moves.ownPh} maxLength={40}
            style={{ flex: 1, minHeight: 40, paddingHorizontal: 10, fontFamily: font.body, fontSize: 14, color: "#FFFFFF", borderWidth: 1, borderColor: color.frame }} />
          <Pressable accessibilityRole="button" onPress={addOwn} style={{ ...chip(true), paddingHorizontal: 14 }}><Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{t.moves.add}</Text></Pressable>
        </View>
      ) : null}
    </View>
  );
}
