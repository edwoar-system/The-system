// A skill guide you read in the app (game/guides.js): steps with algorithms and practice, and for some skills
// a move library. A move shows what it builds on (with a tick when you're there), its progression and a plan;
// "Practise this" makes it the skill's Your way focus, so its quests are about that move.
import { useState } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { guideFor, moveById } from "../game/guides";
import { skillById } from "../game/guild";
import { skillView } from "../game/skills";
import { RANKS } from "../game/ladders";
import { patchProfile } from "../lib/player";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, SysButton } from "./sys";
import SwipeBack from "./SwipeBack";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, monospace" });

function Link({ label, url }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => {})} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{label}</Text>
    </Pressable>
  );
}

function Steps({ steps }) {
  const { color, font } = useTheme();
  return steps.map((s) => (
    <Frame key={s.title} cut={12} contentStyle={{ padding: 16, gap: 10 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{s.title}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: color.text }}>{s.body}</Text>
      {s.code ? (
        <View style={{ padding: 12, backgroundColor: alpha(color.panelBottom, 0.9), borderLeftWidth: 2, borderLeftColor: color.frame }}>
          <Text selectable style={{ fontFamily: MONO, fontSize: 15, lineHeight: 23, color: "#FFFFFF" }}>{s.code}</Text>
        </View>
      ) : null}
      {s.practice ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.gold }}>{`${t.guide.practice} ${s.practice}`}</Text> : null}
    </Frame>
  ));
}

// "Builds on" item: a skill (with an optional rank) or another move of the same guide.
function Need({ need, skill, player, onMove, onSkill }) {
  const { color, font } = useTheme();
  let label;
  let met = false;
  let press = null;
  if (need.move) {
    const m = moveById(skill, need.move);
    label = m?.name ?? need.move;
    press = () => onMove(need.move);
  } else {
    const v = skillView(need.skill, player.skills?.[need.skill]);
    label = skillById[need.skill]?.name ?? need.skill;
    if (need.rank != null) { label = `${label}: ${need.note ?? `rank ${RANKS[need.rank]}`}`; met = v.rank >= need.rank; }
    press = onSkill ? () => onSkill(need.skill) : null;
  }
  return (
    <Pressable accessibilityRole="button" onPress={press} disabled={!press}
      style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: met ? color.purple : alpha(color.accent, 0.28) }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: met ? color.purple : color.text }}>{met ? `✓ ${label}` : label}</Text>
    </Pressable>
  );
}

function Move({ user, player, skill, move, go, onSkill }) {
  const { color, font } = useTheme();
  const focus = player.profile?.skillPrefs?.[skill]?.focus ?? "";
  const on = focus.toLowerCase() === move.name.toLowerCase();
  const [state, setState] = useState(null);
  async function practise() {
    setState("saving");
    try { await patchProfile(user.uid, { [`skillPrefs.${skill}`]: { ...(player.profile?.skillPrefs?.[skill] ?? {}), focus: on ? null : move.name } }); tapFeel(); setState(null); } catch { setState("error"); }
  }
  const after = (guideFor(skill).moves ?? []).filter((m) => m.builds.some((b) => b.move === move.id));
  return (
    <>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{fill(t.guide.moveMeta, { kind: move.kind, weeks: move.weeks })}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.text }}>{move.what}</Text>
      {move.builds.length ? (
        <View style={{ gap: 8 }}>
          <Label tone={color.hi}>{t.guide.buildsOn}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {move.builds.map((b, i) => <Need key={i} need={b} skill={skill} player={player} onMove={(id) => go({ kind: "move", id })} onSkill={onSkill} />)}
          </View>
        </View>
      ) : null}
      <Label tone={color.hi}>{t.guide.progression}</Label>
      <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
        {move.steps.map((s, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <Text style={{ width: 20, fontFamily: font.num, fontSize: 15, color: color.purple }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{s}</Text>
          </View>
        ))}
      </Frame>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.gold }}>{move.plan ?? fill(t.guide.defaultPlan, { weeks: move.weeks })}</Text>
      {after.length ? (
        <View style={{ gap: 8 }}>
          <Label tone={color.hi}>{t.guide.leadsTo}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {after.map((m) => <Need key={m.id} need={{ move: m.id }} skill={skill} player={player} onMove={(id) => go({ kind: "move", id })} />)}
          </View>
        </View>
      ) : null}
      <SysButton label={state === "saving" ? t.guide.saving : on ? t.guide.practising : t.guide.practise} onPress={practise} disabled={state === "saving"} />
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{on ? t.guide.practisingSub : t.guide.practiseSub}</Text>
      {state === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.guide.failed}</Text> : null}
      <Link label={fill(t.guide.watch, { what: move.name })} url={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${move.name} ${skillById[skill]?.name ?? ""} tutorial`)}`} />
    </>
  );
}

export default function Guide({ user, player, skill, onClose, onSkill }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const g = guideFor(skill);
  const [stack, setStack] = useState([{ kind: "home" }]);
  const top = stack[stack.length - 1];
  const go = (p) => setStack((s) => [...s, p]);
  const back = () => (stack.length > 1 ? setStack((s) => s.slice(0, -1)) : onClose());
  const move = top.kind === "move" ? moveById(skill, top.id) : null;
  const name = skillById[skill]?.name ?? skill;
  return (
    <Modal animationType="slide" visible onRequestClose={back}>
      <SwipeBack home onBack={back}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView key={`${top.kind}${top.id ?? ""}`} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48, paddingHorizontal: 16, maxWidth: 620, width: "100%", alignSelf: "center", gap: 14 }}>
            <Pressable accessibilityRole="button" onPress={back} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${stack.length > 1 ? fill(t.guide.title, { name }) : name}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: "#FFFFFF" }}>{move ? move.name : fill(t.guide.title, { name })}</Text>
            {move ? <Move user={user} player={player} skill={skill} move={move} go={go} onSkill={onSkill} /> : (
              <>
                <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.text }}>{g.intro}</Text>
                {g.video ? <Link label={t.guide.video} url={g.video} /> : null}
                <Steps steps={g.steps} />
                {g.moves?.length ? (
                  <>
                    <Label tone={color.hi}>{t.guide.moves}</Label>
                    <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
                      {g.moves.map((m, i) => (
                        <Pressable key={m.id} accessibilityRole="button" onPress={() => go({ kind: "move", id: m.id })}
                          style={({ pressed }) => ({ minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
                          <View style={{ flex: 1, paddingVertical: 10, gap: 2 }}>
                            <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{m.name}</Text>
                            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.guide.moveMeta, { kind: m.kind, weeks: m.weeks })}</Text>
                          </View>
                          <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text>
                        </Pressable>
                      ))}
                    </Frame>
                  </>
                ) : null}
              </>
            )}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
