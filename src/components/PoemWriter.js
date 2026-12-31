// The poem writer (Dec 26, Edward: "you can't really see what you're writing, the keyboard is in the way… help how
// to write a poem… it instantly needs to log… find your poems back"):
//   - full screen; the writing area fills what's left above the keyboard and scrolls inside itself, so the line
//     you're typing always stays in sight (KeyboardFit = KeyboardAvoidingView on iOS)
//   - a coach on top that helps you write instead of showing an example: the steps of a guided way (what to write,
//     how, questions to find the words), or the craft toolbox for a blank page; an example line only if you ask
//   - SAVE puts it in Your poems and counts the time you wrote as a Poems & quotes session right away (it finishes
//     an open poetry quest on today's board); editing a saved poem doesn't count again
// Opened from Library → Write and from a poetry quest ("Write it here").
import { useEffect, useRef, useState } from "react";
import { Keyboard, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import KeyboardFit from "./KeyboardFit";
import { Label } from "./sys";
import { guideById } from "../game/poemGuides";
import { CRAFT, POLISH, STUCK, countPoem, thinkFor, writeMinutes } from "../game/poemCraft";
import { addMyPoem, updateMyPoem } from "../lib/player";
import { completeQuest, getQuest } from "../lib/day";
import { didId } from "../game/didit";
import { boardKey } from "../game/penalty";
import { skillById } from "../game/guild";
import { showClear } from "../lib/popup";
import { clearDraft, useDraft } from "../lib/draft";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// An open poetry quest on today's board: saving a poem finishes it.
export function openPoetryQuest(player) {
  const day = player?.day;
  if (!day || day.date !== boardKey(player)) return null;
  const isPoetry = (id) => getQuest(id, player)?.skill === "poetry";
  const m = (day.mains ?? []).find((x) => !x.done && isPoetry(x.id));
  if (m) return { id: m.id, slot: "main" };
  const g = (day.guild ?? []).find((x) => !x.done && isPoetry(x.id));
  return g ? { id: g.id, slot: "guild" } : null;
}

export default function PoemWriter({ user, player, way = null, prompt = null, edit = null, onClose, onSeePoems, onSaved }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const guide = way ? guideById[way] : null;
  const draftKey = edit ? null : `poemw:${way ?? "blank"}`;
  const [draftText, setDraftText] = useDraft(draftKey ? `${draftKey}:text` : "poemw:edit:text");
  const [draftTitle, setDraftTitle] = useDraft(draftKey ? `${draftKey}:title` : "poemw:edit:title");
  const [editText, setEditText] = useState(edit?.text ?? "");
  const [editTitle, setEditTitle] = useState(edit?.title ?? "");
  const text = edit ? editText : draftText;
  const setText = edit ? setEditText : setDraftText;
  const title = edit ? editTitle : draftTitle;
  const setTitle = edit ? setEditTitle : setDraftTitle;
  const [step, setStep] = useState(0);
  const [tip, setTip] = useState(0);
  const [example, setExample] = useState(false);
  const [open, setOpen] = useState(true);
  const [kb, setKb] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null); // { minutes, coins, xp, quest }
  const [err, setErr] = useState(false);
  const started = useRef(null);
  const input = useRef(null);

  // While the keyboard is up, the coach folds to one line so the poem gets the room.
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => { setKb(true); setOpen(false); });
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKb(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const steps = guide?.steps ?? [];
  const last = steps.length ? step >= steps.length : false;
  const s = steps[Math.min(step, steps.length - 1)];
  const { words, lines } = countPoem(text);
  const ok = String(text ?? "").trim().length >= 3;
  const onType = (v) => { if (!started.current) started.current = Date.now(); setText(v.slice(0, 4000)); };

  async function save() {
    if (busy || !ok) return;
    setBusy(true);
    setErr(false);
    try {
      const name = String(title ?? "").trim();
      if (edit) {
        await updateMyPoem(user.uid, edit.id, name, text);
        doneFeel();
        setSaved({ edited: true });
        return;
      }
      await addMyPoem(user.uid, name, text);
      // Counts right away: the time you wrote, as a Poems & quotes session (or the open poetry quest it finishes).
      const minutes = writeMinutes(started.current);
      const quest = openPoetryQuest(player);
      const first = String(text).split("\n").find((l) => l.trim()) ?? "";
      let r = null;
      try {
        r = quest ? await completeQuest(user.uid, quest.id, quest.slot, null, { quick: true })
          : await completeQuest(user.uid, didId("poetry", "train", minutes), "did", null, { note: (name || first).slice(0, 80) });
      } catch { /* the poem is saved; the session just didn't count */ }
      if (draftKey) { clearDraft(`${draftKey}:text`); clearDraft(`${draftKey}:title`); }
      doneFeel();
      setSaved({ minutes, coins: r ? (r.coins ?? 0) + (r.bonus ?? 0) : 0, xp: r?.xp ?? 0, quest: !!quest });
      onSaved?.();
      // Every main quest done with this one: the big moment plays when you're back on the board.
      if (r?.allClear) showClear({ title: r.title ?? t.poemWriter.title, coins: (r.coins ?? 0) + (r.bonus ?? 0), bonus: r.bonus, xp: r.xp, streak: r.streak, allClear: true, loot: r.loot ?? null });
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  }

  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 48 }}>
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.poemWriter.back}`}</Text>
      </Pressable>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: "center", fontFamily: font.bold, fontSize: 12, letterSpacing: 2.5, color: color.muted }}>{(guide?.t ?? t.poemWriter.title).toUpperCase()}</Text>
      {saved ? <View style={{ width: 64 }} /> : (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ok || busy }} disabled={!ok || busy} onPress={save}
          style={({ pressed }) => ({ minHeight: 40, minWidth: 64, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: ok ? color.accent : color.line, backgroundColor: ok ? alpha(color.accent, 0.16) : "transparent", opacity: busy ? 0.5 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1.5, color: ok ? "#FFFFFF" : color.muted }}>{t.poemWriter.save}</Text>
        </Pressable>
      )}
    </View>
  );

  // The coach: the step you're on (a guided way), or a craft tip (a blank page). Folded = one line.
  const coachLine = guide ? (last ? t.poemWriter.polishTitle : fill(t.poemWriter.stepOf, { n: step + 1, of: steps.length, ask: s.ask })) : fill(t.poemWriter.tipOf, { n: tip + 1, of: CRAFT.length, t: CRAFT[tip].t });
  const coach = (
    <View style={{ marginHorizontal: 14, borderWidth: 1, borderColor: color.line, backgroundColor: alpha(color.panelBottom, 0.6) }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { tapFeel(); setOpen((x) => !x); if (!open) Keyboard.dismiss(); }}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 12 }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 13, color: color.hi }}>{coachLine}</Text>
        <Text style={{ fontFamily: font.bold, fontSize: 13, color: color.accent }}>{open ? "▴" : "▾"}</Text>
      </Pressable>
      {open ? (
        <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12, gap: 8 }} keyboardShouldPersistTaps="handled">
          {guide && !last ? (
            <>
              {step === 0 ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{prompt ?? guide.idea}</Text> : null}
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{s.hint}</Text>
              <Label tone={color.gold}>{t.poemWriter.think}</Label>
              {thinkFor(s.ask).map((q) => <Text key={q} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{`·  ${q}`}</Text>)}
              {example ? (
                <View style={{ paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: color.gold, gap: 2 }}>
                  {s.lines.map((l, k) => <Text key={k} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, fontStyle: "italic", color: color.muted }}>{l}</Text>)}
                  <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.gold }}>{s.note}</Text>
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => setExample(true)} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.poemWriter.showExample}</Text>
                </Pressable>
              )}
            </>
          ) : guide && last ? (
            POLISH.map((x) => <Text key={x} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{`·  ${x}`}</Text>)
          ) : (
            <>
              {prompt ? <Text style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{prompt}</Text> : null}
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{CRAFT[tip].x}</Text>
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 19, color: color.gold }}>{fill(t.poemWriter.tryThis, { x: CRAFT[tip].try })}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.poemWriter.stuck, { x: STUCK[tip % STUCK.length] })}</Text>
            </>
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable accessibilityRole="button" disabled={guide ? step === 0 : tip === 0} onPress={() => { setExample(false); if (guide) setStep((x) => Math.max(0, x - 1)); else setTip((x) => Math.max(0, x - 1)); }}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line, opacity: (guide ? step === 0 : tip === 0) ? 0.4 : 1 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{t.poemWriter.prev}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={guide ? last : tip >= CRAFT.length - 1} onPress={() => { setExample(false); if (guide) setStep((x) => Math.min(steps.length, x + 1)); else setTip((x) => Math.min(CRAFT.length - 1, x + 1)); }}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.accent, opacity: (guide ? last : tip >= CRAFT.length - 1) ? 0.4 : 1 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: "#FFFFFF" }}>{guide && step === steps.length - 1 ? t.poemWriter.done : t.poemWriter.next}</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <KeyboardFit>
        <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top + 4, paddingBottom: kb ? 6 : insets.bottom + 6, maxWidth: 640, width: "100%", alignSelf: "center" }}>
          {head}
          {saved ? (
            <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }}>
              <Label tone={color.gold}>{saved.edited ? t.poemWriter.editedTitle : t.poemWriter.savedTitle}</Label>
              {!saved.edited ? (
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>
                  {fill(saved.quest ? t.poemWriter.savedQuest : t.poemWriter.savedLine, { n: saved.minutes, skill: skillById.poetry?.name ?? "Poems", coins: saved.coins, xp: saved.xp })}
                </Text>
              ) : null}
              {title ? <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{title}</Text> : null}
              <Text selectable style={{ fontFamily: font.body, fontSize: 16, lineHeight: 25, color: color.text }}>{text}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.poemWriter.where}</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {onSeePoems ? (
                  <Pressable accessibilityRole="button" onPress={onSeePoems} style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.accent }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{t.poemWriter.seePoems}</Text>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" onPress={onClose} style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{t.poemWriter.close}</Text>
                </Pressable>
              </View>
            </ScrollView>
          ) : (
            <>
              {coach}
              <TextInput value={title} onChangeText={(v) => setTitle(v.slice(0, 80))} placeholder={t.poemWriter.titlePh} placeholderTextColor={color.muted} accessibilityLabel={t.poemWriter.titlePh}
                returnKeyType="next" onSubmitEditing={() => input.current?.focus()} blurOnSubmit={false}
                style={{ marginHorizontal: 14, marginTop: 10, minHeight: 44, paddingHorizontal: 2, fontFamily: font.bold, fontSize: 18, color: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: color.line }} />
              {/* The page: fills what's left above the keyboard and scrolls inside itself. */}
              <TextInput ref={input} value={text} onChangeText={onType} multiline scrollEnabled autoFocus={!!edit} placeholder={t.poemWriter.textPh} placeholderTextColor={color.muted} accessibilityLabel={t.poemWriter.textPh}
                style={{ flex: 1, marginHorizontal: 14, marginTop: 8, paddingTop: 8, paddingHorizontal: 2, fontFamily: font.body, fontSize: 17, lineHeight: 27, color: "#FFFFFF", textAlignVertical: "top" }} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 32 }}>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 12, color: err ? color.gold : color.muted }}>{err ? t.poemWriter.failed : fill(t.poemWriter.count, { w: words, l: lines })}</Text>
                {kb ? (
                  <Pressable accessibilityRole="button" onPress={() => Keyboard.dismiss()} hitSlop={8} style={{ minHeight: 32, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.poemWriter.hideKeyboard}</Text>
                  </Pressable>
                ) : null}
              </View>
            </>
          )}
        </View>
      </KeyboardFit>
    </Modal>
  );
}
