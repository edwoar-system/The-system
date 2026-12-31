// Today's new word (game/words.js): meaning, where it comes from, how it's used, two sentences of your own,
// and "I used it today", which trains the New words skill (or ticks its quest). Below: your word bank.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { wordByWord, wordOfDay } from "../game/words";
import { todayKey } from "../game/quests";
import { didId } from "../game/didit";
import { completeQuest, currentDay } from "../lib/day";
import { markWordUsed, saveWordSentences } from "../lib/player";
import { doneFeel } from "../lib/haptics";
import { Frame, Label, SysButton } from "./sys";
import SwipeBack from "./SwipeBack";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import SkillLink from "./SkillLink";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// The word itself, as a card (also shown in the quest window).
export function WordCard({ w }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 30, color: "#FFFFFF" }}>{w.word}</Text>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{w.pos}</Text>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 25, color: color.gold }}>{w.meaning}</Text>
    </View>
  );
}

export default function WordOfDay({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const today = todayKey();
  const w = wordOfDay(user.uid, today);
  const mine = player.words?.[w.word] ?? {};
  const [s1, setS1] = useState(mine.s?.[0] ?? "");
  const [s2, setS2] = useState(mine.s?.[1] ?? "");
  const [state, setState] = useState(null);
  const usedToday = mine.used === today;
  const bank = Object.entries(player.words ?? {}).filter(([word, v]) => wordByWord[word] && v.used).sort((a, b) => String(b[1].used).localeCompare(String(a[1].used)));

  async function saveSentences() {
    setState("saving");
    try { await saveWordSentences(user.uid, w.word, [s1, s2]); setState("saved"); } catch { setState("error"); }
  }
  async function used() {
    setState("saving");
    try {
      if (s1 || s2) await saveWordSentences(user.uid, w.word, [s1, s2]);
      const onBoard = (currentDay(player, user.uid).guild ?? []).some((g) => g.id === "g:newwords" && !g.done);
      await completeQuest(user.uid, onBoard ? "g:newwords" : didId("newwords", "train", 10), onBoard ? "guild" : "did", null, onBoard ? {} : { note: w.word });
      await markWordUsed(user.uid, w.word, today);
      doneFeel();
      setState("used");
    } catch {
      setState("error");
    }
  }

  const input = { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.body, fontSize: 15, lineHeight: 21, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) };
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48, paddingHorizontal: 16, maxWidth: 600, width: "100%", alignSelf: "center", gap: 16 }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.learn.title}`}</Text>
            </Pressable>
            <Label tone={color.hi}>{t.words.title}</Label>
            <WordCard w={w} />
            <SkillLink skill="newwords" from={{ tab: "learn" }} />
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{fill(t.words.origin, { origin: w.origin })}</Text>
            <View style={{ gap: 8 }}>
              <Label tone={color.hi}>{t.words.examples}</Label>
              <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                {w.examples.map((e, i) => <Text key={i} style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{`“${e}”`}</Text>)}
              </Frame>
            </View>
            <View style={{ gap: 8 }}>
              <Label tone={color.hi}>{t.words.yours}</Label>
              <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{w.prompts[0]}</Text>
              <TextInput value={s1} onChangeText={setS1} multiline maxLength={200} accessibilityLabel={w.prompts[0]} style={input} />
              <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{w.prompts[1]}</Text>
              <TextInput value={s2} onChangeText={setS2} multiline maxLength={200} accessibilityLabel={w.prompts[1]} style={input} />
              {(s1 || s2) && state !== "used" ? (
                <Pressable accessibilityRole="button" onPress={saveSentences} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{state === "saved" ? t.words.saved : t.words.save}</Text>
                </Pressable>
              ) : null}
            </View>
            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{t.words.mission}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.words.missionSub}</Text>
              {usedToday || state === "used" ? (
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.purple }}>{t.words.usedDone}</Text>
              ) : (
                <SysButton label={state === "saving" ? t.words.saving : t.words.used} onPress={used} disabled={state === "saving"} />
              )}
              {state === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.words.failed}</Text> : null}
            </Frame>
            {bank.length ? (
              <View style={{ gap: 8 }}>
                <Label tone={color.hi}>{fill(t.words.bank, { n: bank.length })}</Label>
                <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                  {bank.map(([word, v]) => (
                    <View key={word} style={{ gap: 2 }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{word}</Text>
                      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{wordByWord[word].meaning}</Text>
                      {v.s?.[0] ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text, fontStyle: "italic" }}>{v.s[0]}</Text> : null}
                    </View>
                  ))}
                </Frame>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
