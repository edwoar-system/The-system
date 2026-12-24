// A guided poem (game/poemGuides.js): write it step by step, or watch the example poem being built (playthrough).
// Shown inside Library's Write tab (not its own Modal: Library already is one).
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Frame, Label, SysButton } from "./sys";
import { assemble, playthroughUpTo } from "../game/poemGuides";
import { addMyPoem } from "../lib/player";
import { clearDraft, readDraft, useDraft } from "../lib/draft";
import { doneFeel, tapFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// One step's text box, its own draft (so leaving halfway keeps your lines).
function StepBox({ draftKey }) {
  const { color, font } = useTheme();
  const [v, setV] = useDraft(draftKey);
  return (
    <TextInput value={v} onChangeText={(x) => setV(x.slice(0, 800))} multiline placeholder={t.poemGuide.yourLines} placeholderTextColor={color.muted} accessibilityLabel={t.poemGuide.yourLines}
      style={{ minHeight: 110, padding: 12, fontFamily: font.body, fontSize: 16, lineHeight: 24, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)", textAlignVertical: "top" }} />
  );
}

export default function PoemGuide({ user, guide, prompt, onBack }) {
  const { color, font } = useTheme();
  const [mode, setMode] = useState("write"); // write | play | together | saved
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(0);
  const keys = guide.steps.map((_, k) => `guide:${guide.id}:${k}`);
  const [title, setTitle] = useDraft(`guide:${guide.id}:title`);
  const [whole, setWhole] = useState("");
  const [busy, setBusy] = useState(false);
  const step = guide.steps[i];
  const last = i === guide.steps.length - 1;
  const poemText = { fontFamily: font.body, fontSize: 16, lineHeight: 25, color: color.text };

  // Every step's lines (drafts, so they survive leaving halfway), put together.
  const together = async () => { const parts = await Promise.all(keys.map(readDraft)); setWhole(assemble(parts)); setMode("together"); };
  async function save() {
    if (busy || whole.trim().length < 3) return;
    setBusy(true);
    try {
      await addMyPoem(user.uid, title || guide.title || prompt || "", whole);
      keys.forEach(clearDraft); clearDraft(`guide:${guide.id}:title`);
      doneFeel(); setMode("saved");
    } catch { /* the save banner shows it */ } finally { setBusy(false); }
  }

  const back = (
    <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.poemGuide.allExercises}`}</Text>
    </Pressable>
  );

  if (mode === "saved") {
    return (
      <View style={{ gap: 12 }}>
        {back}
        <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>{t.poemGuide.saved}</Text>
        <Text selectable style={poemText}>{whole}</Text>
        <SysButton label={t.poemGuide.another} onPress={onBack} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {back}
      <Label tone={color.hi}>{guide.t.toUpperCase()}</Label>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{prompt ?? guide.idea}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[["write", t.poemGuide.write], ["play", t.poemGuide.play]].map(([id, label]) => {
          const on = (mode === "together" ? "write" : mode) === id;
          return (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tapFeel(); setMode(id); }}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : "rgba(159,203,255,0.22)", backgroundColor: on ? "rgba(159,203,255,0.14)" : "transparent" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {mode === "play" ? (
        <>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{fill(t.poemGuide.stepOf, { n: play + 1, of: guide.steps.length, ask: guide.steps[play].ask })}</Text>
          <Frame cut={10} contentStyle={{ padding: 14, gap: 2 }}>
            {guide.title ? <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF", marginBottom: 6 }}>{guide.title}</Text> : null}
            {playthroughUpTo(guide, play).map((line, k, all) => {
              const fresh = k >= all.length - guide.steps[play].lines.length;
              return <Text key={k} style={{ ...poemText, color: fresh ? "#FFFFFF" : color.muted }}>{line}</Text>;
            })}
          </Frame>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.gold }}>{guide.steps[play].note}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <SysButton label={t.poemGuide.prev} disabled={play === 0} onPress={() => setPlay((x) => Math.max(0, x - 1))} style={{ flex: 1 }} />
            {play < guide.steps.length - 1
              ? <SysButton label={t.poemGuide.next} onPress={() => setPlay((x) => x + 1)} style={{ flex: 1 }} />
              : <SysButton label={t.poemGuide.yourTurn} onPress={() => { setMode("write"); setI(0); }} style={{ flex: 1 }} />}
          </View>
        </>
      ) : mode === "together" ? (
        <>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.poemGuide.togetherSub}</Text>
          <TextInput value={title} onChangeText={(x) => setTitle(x.slice(0, 80))} placeholder={guide.title || t.library.titlePh} placeholderTextColor={color.muted} accessibilityLabel={t.library.titlePh}
            style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.bold, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)" }} />
          <TextInput value={whole} onChangeText={(x) => setWhole(x.slice(0, 4000))} multiline accessibilityLabel={t.library.textPh}
            style={{ minHeight: 220, padding: 12, fontFamily: font.body, fontSize: 16, lineHeight: 25, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)", textAlignVertical: "top" }} />
          <SysButton label={t.library.save} disabled={busy || whole.trim().length < 3} onPress={save} />
          <Pressable accessibilityRole="button" onPress={() => setMode("write")} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.poemGuide.backToSteps}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{fill(t.poemGuide.stepOf, { n: i + 1, of: guide.steps.length, ask: step.ask })}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{step.ask}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{step.hint}</Text>
          <View style={{ paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: color.gold, gap: 2 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.gold }}>{t.poemGuide.example}</Text>
            {step.lines.map((line, k) => <Text key={k} style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, fontStyle: "italic", color: color.muted }}>{line}</Text>)}
          </View>
          <StepBox key={keys[i]} draftKey={keys[i]} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <SysButton label={t.poemGuide.prev} disabled={i === 0} onPress={() => setI((x) => Math.max(0, x - 1))} style={{ flex: 1 }} />
            {last ? <SysButton label={t.poemGuide.together} onPress={together} style={{ flex: 1 }} />
              : <SysButton label={t.poemGuide.next} onPress={() => setI((x) => x + 1)} style={{ flex: 1 }} />}
          </View>
        </>
      )}
    </View>
  );
}
