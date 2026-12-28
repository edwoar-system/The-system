// Learn: everything to read in one place. Quotes, philosophy, languages, skill guides and the System's words,
// plus a search that falls back to Wikipedia (shown in the System's style) and, past that, the web.
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { QUOTES } from "../game/quotes";
import { GUILD, PHILOSOPHY, byName, skillById } from "../game/guild";
import { HIRAGANA, KATAKANA, LANGUAGES, languageById } from "../game/learn";
import { STATS } from "../game/quests";
import { TERMS, Glossary } from "./Explain";
import { COURSES, courseById, courseForSkill, courseStats } from "../game/courses";
import { useCourse } from "../lib/courses";
import { toggleFavQuote } from "../lib/player";
import { webSearchUrl, wikiArticle, wikiSearch } from "../lib/wiki";
import Course from "./Course";
import Paths from "./Paths";
import { PATHS } from "../game/paths";
import QuoteLibrary from "./QuoteLibrary";
import Philosophy from "./Philosophy";
import Routine from "./Routine";
import WordOfDay from "./WordOfDay";
import { WORDS } from "../game/words";
import { ROUTINES, routineMinutes } from "../game/routines";
import { EXERCISES, exerciseById } from "../game/gym";
import { BOOKS, POEMS } from "../game/library";
import Library from "./Library";
import { FAMILIES, FOCUS, familyIds, familyOf, moreThanBase, topMuscles } from "../game/exFamilies";

import { SCHOOLS } from "../game/philo";
import QuotePage from "./QuotePage";
import { Frame, Glow, Label, SysButton } from "./sys";
import { learnDefaults, splitRooms } from "../game/rooms";
import { interestSkills } from "../game/profile";
import { useRooms } from "../lib/rooms";
import { tapFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";
import SwipeBack from "./SwipeBack";
import Toolbox from "./Toolbox";
import { TOOLS, TOOL_WORDS } from "../game/tools";
import { EXERCISES as EXERCISES_Q, OPEN as OPEN_Q, THOUGHT_WORDS } from "../game/questions";
import ThoughtsHome from "./Thoughts";
const EX_CATS = ["push", "pull", "legs", "core", "skill", "grip", "balance", "cardio", "stretch"];

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const has = (text, q) => String(text ?? "").toLowerCase().includes(q);

// A full-screen page with a back link.
function Page({ back, title, sub, onClose, children }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, maxWidth: 560, width: "100%", alignSelf: "center", gap: 12 }}>
          <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${back ?? t.learn.title}`}</Text>
          </Pressable>
          {title ? <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{title}</Text> : null}
          {sub ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{sub}</Text> : null}
          {children}
        </ScrollView>
      </View>
          </SwipeBack>
    </Modal>
  );
}

function Row({ title, sub, onPress, first }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1, gap: 2, paddingVertical: 9 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{title}</Text>
        {sub ? <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{sub}</Text> : null}
      </View>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text>
    </Pressable>
  );
}

function LinkButton({ label, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{label}</Text>
    </Pressable>
  );
}

// A Wikipedia article in the System's style.
function Article({ title, onClose }) {
  const { color, font } = useTheme();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    wikiArticle(title).then((a) => live && setState({ a })).catch(() => live && setState({ error: true }));
    return () => { live = false; };
  }, [title]);
  const a = state.a;
  return (
    <Page back={t.learn.title} title={a?.title ?? title} sub={a?.description} onClose={onClose}>
      {state.loading ? <ActivityIndicator color={color.accent} style={{ marginTop: 30 }} /> : null}
      {state.error ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{t.learn.articleFailed}</Text>
          <LinkButton label={t.learn.searchWeb} onPress={() => Linking.openURL(webSearchUrl(title))} />
        </Frame>
      ) : null}
      {a ? (
        <>
          {a.image ? <Image source={{ uri: a.image }} accessibilityIgnoresInvertColors style={{ width: "100%", height: 200, resizeMode: "contain", backgroundColor: "rgba(159,203,255,0.05)" }} /> : null}
          {a.intro ? <Text selectable style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: "#DCE6F7" }}>{a.intro}</Text> : null}
          {a.sections.map((s, i) => (
            <View key={i} style={{ gap: 6, marginTop: s.level === 2 ? 8 : 0 }}>
              {s.title ? (s.level === 2 ? <Label tone={color.hi}>{s.title.toUpperCase()}</Label>
                : <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{s.title}</Text>) : null}
              <Text selectable style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: "#CAD6EC" }}>{s.text}</Text>
            </View>
          ))}
          <View style={{ borderTopWidth: 1, borderTopColor: color.line, paddingTop: 8 }}>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.learn.fromWiki}</Text>
            <LinkButton label={t.learn.openWiki} onPress={() => Linking.openURL(a.url)} />
            <LinkButton label={t.learn.searchWeb} onPress={() => Linking.openURL(webSearchUrl(a.title))} />
          </View>
        </>
      ) : null}
    </Page>
  );
}

function KanaGrid({ list }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
      {list.map(([k, r], i) => (
        <View key={k || `gap${i}`} style={{ width: "18.5%", minHeight: 58, paddingVertical: 6, alignItems: "center", borderWidth: 1, borderColor: k ? "rgba(159,203,255,0.2)" : "transparent" }}>
          <Text style={{ fontSize: 24, color: "#FFFFFF" }}>{k}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{r}</Text>
        </View>
      ))}
    </View>
  );
}

// A course in the list, with how far you are.
function CourseRow({ user, course, first, onPress }) {
  const progress = useCourse(user.uid, course.id);
  const st = courseStats(course, progress);
  return <Row first={first} title={course.name} sub={fill(t.course.learned, { n: st.learned, of: st.total })} onPress={onPress} />;
}

// The button on a language page: start or continue its course.
function CourseButton({ user, course, onOpen }) {
  const progress = useCourse(user.uid, course.id);
  const st = courseStats(course, progress);
  return <SysButton label={st.learned ? fill(t.course.resume, { n: st.learned, of: st.total }) : t.course.start} onPress={onOpen} />;
}

function LanguagePage({ id, user, onClose, onWiki, onOpenSkill, onOpenCourse }) {
  const { color, font } = useTheme();
  const l = languageById[id];
  const [kana, setKana] = useState("hira");
  const course = l.skill ? courseForSkill(l.skill) : null;
  return (
    <Page title={l.name} sub={l.intro} onClose={onClose}>
      {course && onOpenCourse ? <CourseButton user={user} course={course} onOpen={() => onOpenCourse(course.id)} /> : null}
      <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
        <Label tone={color.hi}>{t.learn.howToStart}</Label>
        {l.steps.map((s, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <Text style={{ fontFamily: font.num, fontSize: 14, color: color.accent, width: 16 }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{s}</Text>
          </View>
        ))}
      </Frame>
      {l.kana ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {[["hira", t.learn.hiragana], ["kata", t.learn.katakana]].map(([k, label]) => (
              <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: kana === k }} onPress={() => setKana(k)}
                style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: kana === k ? color.frame : "rgba(159,203,255,0.22)", backgroundColor: kana === k ? "rgba(159,203,255,0.16)" : "transparent" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, color: kana === k ? "#FFFFFF" : color.muted }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <KanaGrid list={kana === "hira" ? HIRAGANA : KATAKANA} />
        </Frame>
      ) : null}
      {(l.tables ?? []).map((tb) => (
        <Frame key={tb.title} cut={12} contentStyle={{ padding: 14, gap: 6 }}>
          <Label tone={color.hi}>{tb.title.toUpperCase()}</Label>
          {tb.rows.map(([a, b]) => (
            <View key={a} style={{ flexDirection: "row", gap: 10 }}>
              <Text style={{ width: 130, fontFamily: a.length <= 2 ? undefined : font.bodyBold, fontSize: a.length <= 2 ? 22 : 14, color: "#FFFFFF" }}>{a}</Text>
              <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, color: color.muted }}>{b}</Text>
            </View>
          ))}
        </Frame>
      ))}
      {l.phrases.length ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
          <Label tone={color.hi}>{t.learn.phrases}</Label>
          {l.phrases.map(([a, r, m]) => (
            <View key={a} style={{ gap: 1 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{a}{r ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.accent }}>{`  ${r}`}</Text> : null}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{m}</Text>
            </View>
          ))}
        </Frame>
      ) : null}
      {l.skill && onOpenSkill ? <SysButton label={fill(t.learn.trainIt, { name: l.name.toUpperCase() })} onPress={() => onOpenSkill(l.skill)} /> : null}
      <LinkButton label={fill(t.learn.readMore, { what: l.wiki })} onPress={() => onWiki(l.wiki)} />
    </Page>
  );
}

function SkillsPage({ onClose, onOpenSkill }) {
  const { color } = useTheme();
  return (
    <Page title={t.learn.shelves.skills.title} sub={t.learn.shelves.skills.sub} onClose={onClose}>
      {STATS.map((st) => (
        <Frame key={st} cut={12} contentStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
          <Label tone={color.hi}>{t.stats[st].toUpperCase()}</Label>
          {GUILD[st].map((s, i) => <Row key={s.id} first={i === 0} title={s.name} sub={s.quest} onPress={() => onOpenSkill?.(s.id)} />)}
        </Frame>
      ))}
    </Page>
  );
}

export default function Learn({ user, player, onOpenSkill, onGoToQuest, focusCourse, onCourseFocusDone }) {
  const { used, mark, away } = useRooms("learn"); // what you opened lately is big, the rest small (game/rooms.js)
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [wiki, setWiki] = useState(null); // { q, loading, results, error }
  const [page, setPage] = useState(null); // { kind, id }
  const [libFam, setLibFam] = useState(null); // an open exercise family in the library
  const [routine, setRoutine] = useState(null);
  const [course, setCourse] = useState(null); // course id open on top of everything

  // Sent here from a quest or skill page: open that course. The wait lets the
  // sheet we came from finish closing first (two sliding windows at once can crash iOS).
  const focusTimer = useRef(null);
  const doneRef = useRef(onCourseFocusDone);
  useEffect(() => { doneRef.current = onCourseFocusDone; }, [onCourseFocusDone]);
  useEffect(() => {
    if (!focusCourse) return;
    clearTimeout(focusTimer.current);
    // "philosophy-home" = the Philosophy screen (a philosophy quest: read the next page), else a course.
    focusTimer.current = setTimeout(() => { if (focusCourse === "philosophy-home") setPage({ kind: "philoList" }); else setCourse(focusCourse); doneRef.current?.(); }, 600);
  }, [focusCourse]);
  useEffect(() => () => clearTimeout(focusTimer.current), []);
  const [quote, setQuote] = useState(null);
  const favs = player.favQuotes ?? [];
  const star = (id) => toggleFavQuote(user.uid, id, !favs.includes(id)).catch(() => {});
  const openWiki = (title) => setPage({ kind: "wiki", id: title });
  // A course opened from a page (the course list, a language): iOS can't show a full page on top of another one
  // (it waited until you went back), so the page steps aside and comes back when you close the course.
  const [courseBack, setCourseBack] = useState(null);
  const openCourse = (cid) => { setCourseBack(page); setPage(null); setCourse(cid); };
  const closeCourse = () => { setCourse(null); if (courseBack) setPage(courseBack); setCourseBack(null); };
  const openSkill = (id) => { setPage(null); onOpenSkill?.(id); };

  // Local results while you type: languages, tools, philosophy, skills, System words, books, poems and quotes.
  const needle = q.trim().toLowerCase();
  const local = needle.length < 2 ? [] : [
    ...LANGUAGES.filter((l) => has(l.name, needle)).map((l) => ({ key: `l${l.id}`, title: l.name, sub: t.learn.kinds.language, go: () => setPage({ kind: "lang", id: l.id }) })),
    ...TOOLS.filter((id) => has(t.tools[id].title, needle) || (TOOL_WORDS[id] ?? []).some((w) => w.includes(needle) || needle.includes(w))).map((id) => ({ key: `tool${id}`, title: t.tools[id].title, sub: t.learn.shelves.tools.title, go: () => setPage({ kind: "tools", start: id }) })),
    ...(has(t.thoughts.title, needle) || THOUGHT_WORDS.some((w) => w.includes(needle) || needle.includes(w)) ? [{ key: "thoughts", title: t.thoughts.title, sub: t.learn.shelves.thoughts.sub, go: () => setPage({ kind: "thoughts" }) }] : []),
    ...EXERCISES_Q.filter((e) => has(e.name, needle)).map((e) => ({ key: `ex${e.id}`, title: e.name, sub: `${t.thoughts.title}: ${e.who}`, go: () => setPage({ kind: "thoughts" }) })),
    ...PHILOSOPHY.filter((p) => has(p.name, needle) || has(p.who, needle)).map((p) => ({ key: `p${p.id}`, title: p.name, sub: t.learn.kinds.philosophy, go: () => setPage({ kind: "philo", id: p.id }) })),
    ...SCHOOLS.flatMap((s) => s.lessons.map((l, n) => ({ s, l, n }))).filter(({ l }) => has(l.title, needle) || has(l.source, needle) || l.terms.some(([k]) => has(k, needle))).slice(0, 8)
      .map(({ s, l, n }) => ({ key: `pl${s.id}${n}`, title: l.title, sub: `${t.learn.kinds.philosophy}: ${s.name}`, go: () => setPage({ kind: "philo", id: s.id, n }) })),
    ...Object.values(skillById).filter((s) => has(s.name, needle)).map((s) => ({ key: `s${s.id}`, title: s.name, sub: t.learn.kinds.skill, go: () => openSkill(s.id) })),
    ...TERMS.filter((k) => has(t.explain.terms[k].title, needle)).map((k) => ({ key: `t${k}`, title: t.explain.terms[k].title, sub: t.learn.kinds.word, go: () => setPage({ kind: "words" }) })),
    ...BOOKS.filter((b) => has(b.title, needle) || has(b.author, needle)).slice(0, 5).map((b) => ({ key: `b${b.id}`, title: b.title, sub: `${t.learn.kinds.book}: ${b.author}`, go: () => setPage({ kind: "library", book: b.id }) })),
    ...POEMS.filter((p) => has(p.title, needle) || has(p.author, needle)).slice(0, 4).map((p) => ({ key: `po${p.id}`, title: p.title, sub: `${t.learn.kinds.poem}: ${p.author}`, go: () => setPage({ kind: "poems", poem: p.id }) })),
    ...QUOTES.filter((x) => has(x.text, needle) || has(x.who, needle)).slice(0, 6).map((x) => ({ key: `q${x.id}`, title: `“${x.text}”`, sub: x.who ?? t.learn.kinds.quote, go: () => setQuote(x) })),
  ].slice(0, 12);

  function search() {
    const query = q.trim();
    if (!query) return;
    setWiki({ q: query, loading: true });
    wikiSearch(query).then((results) => setWiki({ q: query, results })).catch(() => setWiki({ q: query, error: true }));
  }

  const shelves = [
    { id: "paths", go: () => setPage({ kind: "paths" }), n: PATHS.length },
    { id: "courses", go: () => setPage({ kind: "courseList" }), n: COURSES.length },
    { id: "quotes", go: () => setPage({ kind: "quotes" }), n: QUOTES.length },
    { id: "philosophy", go: () => setPage({ kind: "philoList" }), n: PHILOSOPHY.length },
    { id: "library", go: () => setPage({ kind: "library" }), n: BOOKS.length },
    { id: "poems", go: () => setPage({ kind: "poems" }), n: POEMS.length },
    { id: "word", go: () => setPage({ kind: "word" }), n: WORDS.length },
    { id: "workouts", go: () => setPage({ kind: "workouts" }), n: ROUTINES.length },
    { id: "exercises", go: () => setPage({ kind: "exercises" }), n: EXERCISES.length },
    { id: "languages", go: () => setPage({ kind: "langList" }), n: LANGUAGES.length },
    { id: "skills", go: () => setPage({ kind: "skills" }), n: Object.keys(skillById).length },
    { id: "words", go: () => setPage({ kind: "words" }), n: TERMS.length },
    { id: "tools", go: () => setPage({ kind: "tools" }), n: TOOLS.length },
    { id: "thoughts", go: () => setPage({ kind: "thoughts" }), n: EXERCISES_Q.length + OPEN_Q.length },
  ];
  const shelfById = Object.fromEntries(shelves.map((x) => [x.id, x]));
  // Poems became their own room on Dec 28: if you used Books and poems lately, Poems starts as yours too.
  const usedNow = used.poems || !used.library ? used : { ...used, poems: used.library };
  const rooms = splitRooms(shelves.map((x) => x.id), usedNow, Date.now(), learnDefaults([...(interestSkills(player.profile ?? {}) ?? [])]));

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 40, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center", gap: 12 }}>
        <Glow height={380} at={0.2} />
        <View style={{ alignItems: "center", gap: 4, marginTop: 10, marginBottom: 6 }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, letterSpacing: 1, color: "#FFFFFF" }}>{t.learn.title}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, color: color.muted, textAlign: "center" }}>{t.learn.sub}</Text>
        </View>

        <View style={{ flexDirection: "row", gap: 6 }}>
          <TextInput value={q} onChangeText={(v) => { setQ(v); if (!v.trim()) setWiki(null); }} onSubmitEditing={search} returnKeyType="search"
            placeholder={t.learn.searchPh} placeholderTextColor={color.muted} accessibilityLabel={t.learn.searchPh} autoCorrect={false}
            style={{ flex: 1, minHeight: 48, paddingHorizontal: 14, borderWidth: 1, borderColor: "rgba(159,203,255,0.35)", backgroundColor: "rgba(5,10,24,0.8)", color: "#FFFFFF", fontFamily: font.body, fontSize: 15 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={t.learn.search} onPress={search} disabled={!q.trim()}
            style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? "rgba(159,203,255,0.2)" : "rgba(159,203,255,0.08)", opacity: q.trim() ? 1 : 0.5 })}>
            <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1, color: "#FFFFFF" }}>{t.learn.search.toUpperCase()}</Text>
          </Pressable>
        </View>

        {local.length ? (
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
            <Label tone={color.hi}>{t.learn.inSystem}</Label>
            {local.map((r, i) => <Row key={r.key} first={i === 0} title={r.title} sub={r.sub} onPress={r.go} />)}
          </Frame>
        ) : null}

        {needle && !wiki ? (
          <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.learn.pressSearch, { q: q.trim() })}</Text>
        ) : null}

        {wiki ? (
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
            <Label tone={color.hi}>{t.learn.fromWikiTitle}</Label>
            {wiki.loading ? <ActivityIndicator color={color.accent} style={{ marginVertical: 14 }} /> : null}
            {wiki.error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted, paddingVertical: 8 }}>{t.learn.searchFailed}</Text> : null}
            {wiki.results && !wiki.results.length ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted, paddingVertical: 8 }}>{t.learn.noResults}</Text> : null}
            {(wiki.results ?? []).map((r, i) => <Row key={r.title} first={i === 0} title={r.title} sub={r.snippet} onPress={() => openWiki(r.title)} />)}
            <LinkButton label={fill(t.learn.searchWebFor, { q: wiki.q })} onPress={() => Linking.openURL(webSearchUrl(wiki.q))} />
          </Frame>
        ) : null}

        {!needle ? rooms.big.map((id) => shelfById[id]).map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityHint={t.learn.awayHint} onPress={() => { mark(s.id); s.go(); }}
            onLongPress={() => { tapFeel(); away(s.id); }} delayLongPress={450} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <Frame cut={14} contentStyle={{ padding: 16, gap: 4 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{t.learn.shelves[s.id].title}</Text>
                <Text style={{ fontFamily: font.num, fontSize: 14, color: color.muted }}>{s.n}</Text>
              </View>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.learn.shelves[s.id].sub}</Text>
            </Frame>
          </Pressable>
        )) : null}
        {/* The rest, small: one tap away, and opening one makes it one of yours (big). */}
        {!needle && rooms.small.length ? (
          <View style={{ gap: 8, marginTop: 6 }}>
            <Label tone={color.muted}>{t.learn.moreRooms}</Label>
            {rooms.big.length ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.learn.awayHint}</Text> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {rooms.small.map((id) => shelfById[id]).map((s) => (
                <Pressable key={s.id} accessibilityRole="button" onPress={() => { mark(s.id); s.go(); }}
                  style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.24)", backgroundColor: pressed ? "rgba(159,203,255,0.12)" : "transparent" })}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{t.learn.shelves[s.id].title}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {page?.kind === "quotes" ? <QuoteLibrary mine={player.profile?.schools ?? []} favs={favs} onStar={star} onClose={() => setPage(null)} user={user} own={player.myQuotes ?? []} /> : null}
      {page?.kind === "philoList" ? <Philosophy user={user} player={player} onClose={() => setPage(null)} onFlashcards={() => { setPage(null); setCourse("philosophy"); }} /> : null}
      {page?.kind === "paths" ? (
        <Page title={t.learn.shelves.paths.title} sub={t.learn.shelves.paths.sub} onClose={() => setPage(null)}>
          <Paths user={user} player={player} />
        </Page>
      ) : null}
      {page?.kind === "courseList" ? (
        <Page title={t.learn.shelves.courses.title} sub={t.learn.shelves.courses.sub} onClose={() => setPage(null)}>
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {[...COURSES].sort(byName).map((c, i) => <CourseRow key={c.id} first={i === 0} user={user} course={c} onPress={() => openCourse(c.id)} />)}
          </Frame>
        </Page>
      ) : null}
      {page?.kind === "langList" ? (
        <Page title={t.learn.shelves.languages.title} sub={t.learn.shelves.languages.sub} onClose={() => setPage(null)}>
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {LANGUAGES.map((l, i) => <Row key={l.id} first={i === 0} title={l.name} sub={l.intro} onPress={() => setPage({ kind: "lang", id: l.id, back: "langList" })} />)}
          </Frame>
        </Page>
      ) : null}
      {page?.kind === "lang" ? <LanguagePage id={page.id} user={user} onClose={() => setPage(page.back ? { kind: page.back } : null)} onWiki={openWiki} onOpenSkill={openSkill}
        onOpenCourse={openCourse} /> : null}
      {page?.kind === "philo" ? <Philosophy user={user} player={player} start={page.n != null ? { kind: "lesson", id: page.id, n: page.n } : { kind: "school", id: page.id }} onClose={() => setPage(null)} /> : null}
      {page?.kind === "skills" ? <SkillsPage onClose={() => setPage(null)} onOpenSkill={openSkill} /> : null}
      {page?.kind === "workouts" ? (
        <Page title={t.learn.shelves.workouts.title} sub={t.learn.shelves.workouts.sub} onClose={() => setPage(null)}>
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {[...ROUTINES].sort(byName).map((r, i) => <Row key={r.id} first={i === 0} title={r.name} sub={`${skillById[r.skill]?.name ?? r.skill}. ${fill(r.rounds > 1 ? t.routine.metaRounds : t.routine.meta, { level: r.level, min: routineMinutes(r), rounds: r.rounds })}`} onPress={() => setRoutine(r)} />)}
          </Frame>
        </Page>
      ) : null}
      {page?.kind === "exercises" ? (
        <Page title={t.learn.shelves.exercises.title} sub={t.learn.shelves.exercises.sub} onClose={() => setPage(null)}>
          {/* Push-ups and pull-ups: one entry each that opens every variation, grouped, with what each works. */}
          {FAMILIES.map((f) => {
            const isOpen = libFam === f.id;
            const base = exerciseById[f.base];
            return (
              <View key={f.id} style={{ gap: 8 }}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setLibFam(isOpen ? null : f.id)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Label tone={color.hi}>{fill(t.learn.famTitle, { name: base?.name ?? f.id, n: familyIds(f).length })}</Label>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{isOpen ? t.did.famLess : t.learn.famOpen}</Text>
                </Pressable>
                {isOpen ? (
                  <Frame cut={12} contentStyle={{ padding: 14, gap: 14 }}>
                    {[{ key: "base", ids: [f.base] }, ...f.groups].map((g) => (
                      <View key={g.key} style={{ gap: 10 }}>
                        {g.key !== "base" ? <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, color: color.hi }}>{t.did.famGroups[g.key] ?? g.key}</Text> : null}
                        {(g.ids ?? g.fingers.map(([, id]) => id)).map((id) => exerciseById[id]).filter(Boolean).map((e) => (
                          <View key={e.id} style={{ gap: 2 }}>
                            <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{e.name}</Text>
                            <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.gold }}>{fill(t.learn.works, { list: topMuscles(e, 3).join(", ") })}</Text>
                            {FOCUS[e.id] ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.accent }}>{FOCUS[e.id]}</Text> : null}
                            {moreThanBase(e, 3).length ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.accent }}>{fill(t.learn.worksMore, { name: base?.name ?? "", list: moreThanBase(e, 3).join(", ") })}</Text> : null}
                            {e.how ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{e.how}</Text> : null}
                          </View>
                        ))}
                      </View>
                    ))}
                  </Frame>
                ) : null}
              </View>
            );
          })}
          {EX_CATS.map((c) => (
            <View key={c} style={{ gap: 8 }}>
              <Label tone={color.hi}>{t.routine.cats[c]}</Label>
              <Frame cut={12} contentStyle={{ padding: 14, gap: 12 }}>
                {EXERCISES.filter((e) => e.cat === c && !familyOf(e.id)).map((e) => (
                  <View key={e.id} style={{ gap: 2 }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{`${e.name}${e.place === "gym" ? `  ${t.routine.gymTag}` : ""}`}</Text>
                    {e.how ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{e.how}</Text> : null}
                  </View>
                ))}
              </Frame>
            </View>
          ))}
        </Page>
      ) : null}
      {page?.kind === "library" ? <Library user={user} player={player} startBook={page.book ?? null} listBack onClose={() => setPage(null)} /> : null}
      {page?.kind === "poems" ? <Library mode="poems" user={user} player={player} startPoem={page.poem ?? null} listBack onClose={() => setPage(null)} /> : null}
      {page?.kind === "tools" ? <Toolbox user={user} player={player} start={page.start ?? null} onClose={() => setPage(null)} /> : null}
      {page?.kind === "thoughts" ? <ThoughtsHome user={user} player={player} onClose={() => setPage(null)} /> : null}
      {page?.kind === "word" ? <WordOfDay user={user} player={player} onClose={() => setPage(null)} /> : null}
      {routine ? <Routine user={user} player={player} routine={routine} onClose={() => setRoutine(null)} /> : null}
      {page?.kind === "words" ? <Page title={t.learn.shelves.words.title} sub={t.learn.shelves.words.sub} onClose={() => setPage(null)}><Glossary /></Page> : null}
      {page?.kind === "wiki" ? <Article title={page.id} onClose={() => setPage(null)} /> : null}
      {quote ? <QuotePage quote={quote} starred={favs.includes(quote.id)} onStar={() => star(quote.id)} onClose={() => setQuote(null)} /> : null}
      {course && courseById[course] ? <Course user={user} player={player} course={courseById[course]} onClose={closeCourse} /> : null}
    </View>
  );
}
