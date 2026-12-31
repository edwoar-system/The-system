// A course page: how far you are, cards due for review, and every set in order (done, the one you're on, locked).
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { courseStats, currentSet, dueCards, isOpen, setPassed } from "../game/courses";
import { dayNum } from "../game/skills";
import { todayKey } from "../game/quests";
import { setCourseOpt, useCourse } from "../lib/courses";
import Lesson from "./Lesson";
import { Frame, Glow, Label, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import QuestsToggle from "./QuestsToggle";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import SwipeBack from "./SwipeBack";
import SkillLink from "./SkillLink";

// "A bit every morning": a card on Quests until noon that opens this course (players.morningCourses).
function MorningToggle({ user, player, id }) {
  const { color, font } = useTheme();
  const list = player.morningCourses ?? [];
  const on = list.includes(id);
  const flip = () => updateDoc(doc(db, "players", user.uid), { morningCourses: on ? list.filter((x) => x !== id) : [...list, id].slice(-3), updatedAt: serverTimestamp() }).catch(() => {});
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}>
      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{on ? t.morningCourse.onSub : t.morningCourse.offSub}</Text>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={t.morningCourse.label} onPress={flip}
        style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.text }}>{on ? t.morningCourse.on : t.morningCourse.off}</Text>
      </Pressable>
    </View>
  );
}

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export default function Course({ user, player = null, course, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const progress = useCourse(user.uid, course.id);
  const [lesson, setLesson] = useState(null); // { set } | { review: [items] }
  const opts = player?.courseOpts?.[course.id] ?? {};
  const hasReading = course.sets.some((s) => s.items.some((it) => it.reading));
  if (!progress) return null;
  const st = courseStats(course, progress);
  const cur = currentSet(course, progress);
  const due = dueCards(course, progress, dayNum(todayKey()));
  const stages = course.stages;

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center", gap: 12 }}>
          <Glow height={360} at={0.18} />
          <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.learn.title}`}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={{ textAlign: "center", fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{fill(t.course.title, { name: course.name })}</Text>
          <Text style={{ textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.course.how}</Text>
          {course.skill ? <QuestsToggle user={user} player={player} skill={course.skill} /> : null}
          {course.skill ? <SkillLink skill={course.skill} from={{ tab: "learn", course: course.id }} style={{ alignSelf: "center" }} /> : null}
          {player ? <MorningToggle user={user} player={player} id={course.id} /> : null}
          {/* Sound (reading each new card aloud) and the pronunciation line (romaji, pinyin…), each on or off. */}
          {player && course.speech !== "none" ? (
            <View style={{ flexDirection: "row", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              {[["sound", opts.sound !== false], ...(hasReading ? [["reading", opts.reading !== false]] : [])].map(([k, on]) => (
                <Pressable key={k} accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => setCourseOpt(user.uid, course.id, k, !on).catch(() => {})}
                  style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.24), backgroundColor: on ? alpha(color.accent, 0.12) : "transparent" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{fill(on ? t.course.optOn : t.course.optOff, { what: k === "sound" ? t.course.optSound : t.course.readingName[course.id] ?? t.course.readingName.other })}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <Label tone={color.hi}>{t.course.progress}</Label>
              <Text style={{ fontFamily: font.num, fontSize: 14, color: color.text }}>{fill(t.course.learned, { n: st.learned, of: st.total })}</Text>
            </View>
            <View style={{ height: 6, backgroundColor: alpha(color.accent, 0.1) }}>
              <View style={{ width: `${(st.learned / st.total) * 100}%`, height: "100%", backgroundColor: color.purple }} />
            </View>
            {cur ? <SysButton label={fill(t.course.continue, { n: course.sets.indexOf(cur) + 1 })} onPress={() => setLesson({ set: cur })} /> : <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.purple }}>{t.course.allDone}</Text>}
            {due.length ? (
              <Pressable accessibilityRole="button" onPress={() => setLesson({ review: due })}
                style={({ pressed }) => ({ minHeight: 48, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.15) : alpha(color.accent, 0.06) })}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1, color: "#FFFFFF" }}>{fill(t.course.reviewDue, { n: due.length })}</Text>
              </Pressable>
            ) : st.passed ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.course.noReview}</Text> : null}
          </Frame>

          {/* Exams: the tests a rank trial asks for (no mistakes). */}
          {course.exams?.length ? (
            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.gold}>{t.course.examsTitle}</Label>
              {course.exams.map((ex) => {
                const n = course.sets.filter((s) => ex.stages.includes(s.stage)).reduce((a, s) => a + s.items.length, 0);
                const passedOn = player?.exams?.[course.id]?.[ex.id];
                return (
                  <Pressable key={ex.id} accessibilityRole="button" onPress={() => setLesson({ exam: ex })}
                    style={({ pressed }) => ({ minHeight: 56, padding: 12, gap: 2, borderWidth: 1, borderColor: alpha(color.gold, 0.4), backgroundColor: pressed ? alpha(color.gold, 0.1) : "transparent" })}>
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{t.course.exams[ex.id]}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(ex.ordered ? t.course.examSubOrdered : t.course.examSub, { n, rank: ["F", "E", "D", "C"][ex.rank] })}{passedOn ? `  ·  ${t.course.examPassedTag}` : ""}</Text>
                  </Pressable>
                );
              })}
            </Frame>
          ) : null}

          {stages.map((stage) => {
            const sets = course.sets.filter((s) => s.stage === stage);
            return (
              <Frame key={stage} cut={12} contentStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>
                <Label tone={color.hi}>{t.course.stages[stage]}</Label>
                {sets.map((s) => {
                  const n = course.sets.indexOf(s) + 1;
                  const passed = setPassed(progress, s.id);
                  const open = isOpen(course, progress, s.id);
                  return (
                    <Pressable key={s.id} accessibilityRole="button" disabled={!open} onPress={() => setLesson({ set: s })}
                      style={({ pressed }) => ({ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderTopColor: color.line, opacity: open ? (pressed ? 0.7 : 1) : 0.4 })}>
                      <Text style={{ width: 26, fontFamily: font.num, fontSize: 13, color: passed ? color.purple : color.muted }}>{passed ? "✓" : n}</Text>
                      <View style={{ flex: 1, paddingVertical: 8, gap: 2 }}>
                        {/* Study courses (no speech: Morse, first aid, medicine…): the set's name is clearer than its cards. */}
                        {course.speech === "none" && s.label ? (
                          <Text numberOfLines={1} style={{ fontFamily: font.bodyBold, fontSize: 16, color: "#FFFFFF" }}>{s.label}</Text>
                        ) : <Text numberOfLines={1} style={{ fontSize: 17, color: "#FFFFFF" }}>{s.items.map((it) => it.front).slice(0, s.stage === "words" || s.stage === "phrases" || s.stage === "grammar" || s.stage === "terms" || s.stage === "thinkers" ? 3 : 10).join(s.stage === "words" || s.stage === "phrases" || s.stage === "grammar" || s.stage === "terms" || s.stage === "thinkers" ? ", " : " ")}{s.stage === "words" && s.items.length > 4 ? " …" : ""}</Text>}
                        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>
                          {s.label && !(course.speech === "none") ? `${s.label} · ` : s.theme ? `${t.course.themes[s.theme]} · ` : ""}{fill(t.course.cards, { n: s.items.length })}{passed ? ` · ${t.course.passed}` : open ? ` · ${t.course.open}` : ""}
                        </Text>
                      </View>
                      {open ? <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text> : null}
                    </Pressable>
                  );
                })}
              </Frame>
            );
          })}
        </ScrollView>
        {lesson ? <Lesson user={user} course={course} set={lesson.set ?? null} review={lesson.review ?? null} exam={lesson.exam ?? null} opts={opts} onClose={() => setLesson(null)} /> : null}
      </View>
          </SwipeBack>
    </Modal>
  );
}
