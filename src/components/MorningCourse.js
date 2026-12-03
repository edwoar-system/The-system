// "A bit every morning" for a course (switched on on the course page, players.morningCourses = [ids]):
// a small card on Quests until noon that opens the course. It hides once you practised it today or tap "Not today".
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCourse } from "../lib/courses";
import { courseById, currentSet, dueCards } from "../game/courses";
import { todayKey } from "../game/quests";
import { dayNum } from "../game/skills";
import Course from "./Course";
import { Frame, Label, SysButton } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function One({ user, player, id }) {
  const { color, font } = useTheme();
  const course = courseById[id];
  const progress = useCourse(user.uid, id);
  const [open, setOpen] = useState(false);
  const today = todayKey();
  if (!course || !progress) return null;
  const practised = progress.updatedAt?.toDate?.() ? todayKey(progress.updatedAt.toDate()) === today : false;
  if (!open && (practised || player?.morningCourseSeen?.[id] === today)) return null;
  const due = dueCards(course, progress, dayNum(today)).length;
  const cur = currentSet(course, progress);
  const hide = () => setDoc(doc(db, "players", user.uid), { morningCourseSeen: { [id]: today }, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  return (
    <>
      <Frame cut={10} contentStyle={{ padding: 12, gap: 6 }}>
        <Label tone={color.hi}>{fill(t.morningCourse.title, { name: course.name.toUpperCase() })}</Label>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>
          {due ? fill(t.morningCourse.due, { n: due }) : cur ? fill(t.morningCourse.next, { n: course.sets.indexOf(cur) + 1 }) : t.morningCourse.review}
        </Text>
        <SysButton label={t.morningCourse.go} onPress={() => setOpen(true)} />
        <Pressable accessibilityRole="button" onPress={hide} style={{ minHeight: 36, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.morningCourse.skip}</Text>
        </Pressable>
      </Frame>
      {open ? <Course user={user} player={player} course={course} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export default function MorningCourse({ user, player }) {
  const ids = (player?.morningCourses ?? []).filter((id) => courseById[id]).slice(0, 3);
  if (!ids.length || new Date().getHours() >= 12) return null;
  return <View style={{ gap: 8 }}>{ids.map((id) => <One key={id} user={user} player={player} id={id} />)}</View>;
}
