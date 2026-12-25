// Skills tab: your trained skills first, then every skill: search, filter, fold per stat, or a random one.
import { shows } from "../game/reveal";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GUILD, byName, skillById } from "../game/guild";
import { STATS, todayKey } from "../game/quests";
import { dayNum, skillView } from "../game/skills";
import Guild from "./Guild";
import SkillPage from "./SkillPage";
import { Frame, Glow, Label } from "./sys";
import { COIN_PILL_W } from "./CoinPill";
import { AMBER, RankHex, StepBar, skillStatus } from "./skillParts";
import { useTheme } from "../theme";
import { t } from "../i18n";
import StatInfo from "./StatInfo";
import ProgramsSection, { Browse as ProgramBrowse } from "./Programs";
import { activeTapers } from "../game/taper";
import { go } from "../lib/nav";
import { interestSkills } from "../game/profile";
import { ladderById } from "../game/ladders";
import { tapFeel } from "../lib/haptics";
import { statValue } from "../game/economy";
import { searchText, similarSkills } from "../game/custom";
import AddSkill from "./AddSkill";
import Assess from "./Assess";
import SwipeBack from "./SwipeBack";
import { ChallengeSheet } from "./Challenges";
import GymHub, { GymCard } from "./GymHub";
import { TaperEntry, TaperSheet } from "./Taper";
import { challengeDay, daysDone } from "../game/challenges";
const FILTERS = ["all", "new", "trained", "rust", "liked"];

// One line of "more ways to train": a title, a short line, a chevron.
function MoreRow({ title, sub, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => { tapFeel(); onPress(); }}
      style={({ pressed }) => ({ minHeight: 54, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{title}</Text>
        {sub ? <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{sub}</Text> : null}
      </View>
      <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
    </Pressable>
  );
}
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Row({ v, name, onPress }) {
  const { color, font } = useTheme();
  const st = skillStatus(v);
  const tone = st.tone === "amber" ? AMBER : st.tone === "hi" ? color.accent : color.muted;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${t.skills.rank} ${v.letter}`} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, opacity: pressed ? 0.7 : 1 })}>
      <RankHex v={v} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: v.trained ? color.text : "#B8C7E3" }}>{name}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 11, letterSpacing: 0.5, color: tone }}>{st.text}</Text>
      </View>
      {v.trained ? <View style={{ width: 64 }}><StepBar value={v.bar} dim={v.draining || v.rusty} /></View> : null}
      <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
    </Pressable>
  );
}

export default function Skills({ user, player, onGoToQuest, focusSkill, onFocusDone, onOpenCourse, openAssess, onAssessDone, openGym, onGymDone, onGymQuest }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  // Opened from somewhere else (a quest or the body report): start on that skill's page.
  // Opens a moment later, so the window you came from has closed first (two at once crashes the iPhone app).
  const focusTimer = useRef(null);
  const [open, setOpen] = useState(null);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [taperOpen, setTaperOpen] = useState(false);
  // What runs now (its own card) and what's on offer (a line in the list).
  const tapersOn = activeTapers(player).length > 0;
  const programsOn = Object.keys(player.programs ?? {}).length > 0;
  const challengeOn = !!player.challenge?.name;
  const showPrograms = shows(player, "programs", todayKey());
  const showTaper = shows(player, "taper", todayKey());
  const picked = Array.isArray(player.profile?.picked) ? player.profile.picked.map((id) => skillById[id]?.name).filter(Boolean) : [];
  const focusSub = picked.length ? (picked.length > 3 ? fill(t.skills.moreWays.focusMore, { list: picked.slice(0, 3).join(", "), n: picked.length - 3 }) : picked.join(", ")) : t.skills.moreWays.focusNone;
  const [gymOpen, setGymOpen] = useState(false);
  // Sent to the gym (a link, or Back from a gym quest on the board): open it once the last window has closed.
  useEffect(() => {
    if (!openGym) return;
    onGymDone?.();
    focusTimer.current = setTimeout(() => { setOpen(null); setGymOpen(true); }, 600);
  }, [openGym, onGymDone]);
  useEffect(() => {
    if (!focusSkill) return;
    const f = focusSkill;
    onFocusDone?.();
    focusTimer.current = setTimeout(() => setOpen(f), 600);
  }, [focusSkill, onFocusDone]);
  useEffect(() => () => clearTimeout(focusTimer.current), []);
  const [guildFor, setGuildFor] = useState(null);
  const [info, setInfo] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [openStats, setOpenStats] = useState([]); // every group folded: the list stays short until you open one
  const [adding, setAdding] = useState(null); // name to start the "add your own skill" form with
  const [assessing, setAssessing] = useState(false);
  const [placeAt, setPlaceAt] = useState(null); // { id, rank }: open a skill page on a placement trial
  // Sent here to fill in your maxes (the welcome tip): open the assessment.
  useEffect(() => {
    if (!openAssess) return;
    onAssessDone?.();
    focusTimer.current = setTimeout(() => setAssessing(true), 600);
  }, [openAssess, onAssessDone]);
  const scroller = useRef(null);
  const searchY = useRef(0);
  const addTimer = useRef(null);
  useEffect(() => () => clearTimeout(addTimer.current), []);
  const toggle = (st) => setOpenStats((o) => (o.includes(st) ? o.filter((x) => x !== st) : [...o, st]));

  if (guildFor) return <SwipeBack onBack={() => setGuildFor(null)}><Guild user={user} player={player} initialSkill={guildFor} onClose={() => setGuildFor(null)} onAccepted={(id) => { const from = guildFor; setGuildFor(null); onGoToQuest?.({ id, slot: "guild" }, from); }} /></SwipeBack>;
  if (open) return <SwipeBack onBack={() => { setOpen(null); setPlaceAt(null); }}><SkillPage key={`${open}-${placeAt?.rank ?? ""}`} user={user} player={player} id={open} onBack={() => { setOpen(null); setPlaceAt(null); }} onRequest={() => setGuildFor(open)}
    initialPlacement={placeAt?.id === open && placeAt.rank > (skillView(open, player.skills?.[open]).rank + 1) ? placeAt.rank : null}
    onOpenCourse={onOpenCourse ? (cid) => onOpenCourse(cid, open) : null} onOpenSkill={(s) => { setOpen(s); setPlaceAt(null); }}
    onOpenGym={() => { setOpen(null); setPlaceAt(null); setGymOpen(true); }} /></SwipeBack>;

  const today = dayNum();
  const view = (id) => skillView(id, player.skills?.[id], today);
  const yours = Object.keys(skillById).map(view).filter((v) => v.trained)
    .sort((a, b) => byName(skillById[a.id], skillById[b.id]));

  // Browsing: search by name, filter by state, fold per stat.
  const liked = interestSkills(player.profile);
  const q = query.trim().toLowerCase();
  const searching = q.length > 0 || filter !== "all";
  const passes = (sk) => {
    if (q && !`${searchText(sk)} ${ladderById[sk.id]?.note ?? ""}`.toLowerCase().includes(q)) return false;
    const v = view(sk.id);
    if (filter === "new") return !v.trained;
    if (filter === "trained") return v.trained;
    if (filter === "rust") return v.rusty || v.draining || (v.rustIn != null && v.rustIn <= 3);
    if (filter === "liked") return liked.has(sk.id);
    return true;
  };
  const shown = (st) => GUILD[st].filter(passes);

  // A random skill you haven't trained yet (your interests twice as likely), from what the filter shows.
  function randomSkill() {
    const pool = STATS.flatMap(shown);
    const fresh = pool.filter((sk) => !view(sk.id).trained);
    const from = fresh.length ? fresh : pool.length ? pool : Object.values(skillById);
    const weighted = from.flatMap((sk) => (liked.has(sk.id) ? [sk, sk] : [sk]));
    const pick = weighted[Math.floor(Math.random() * weighted.length)];
    tapFeel();
    setOpen(pick.id);
  }

  const usesGym = !!(player.gym?.days?.length || player.gym?.mode === "free" || Object.keys(player.gymHist ?? {}).length || (player.profile?.picked ?? []).includes("gym"));
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {/* While you type, the page keeps room below the search box so it never slides under the keyboard. */}
      <ScrollView ref={scroller} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "web" ? "none" : "on-drag"} automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: q ? 480 : 40, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
        <Glow height={420} at={0.2} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4 }}>
          <Label tone={color.hi} style={{ letterSpacing: 5, fontSize: 12 }}>{t.status.system}</Label>
          <View style={{ width: COIN_PILL_W, height: 32 }} />
        </View>
        <View style={{ alignItems: "center", gap: 4, marginTop: 20, marginBottom: 18 }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, letterSpacing: 1, color: "#FFFFFF" }}>{t.skills.title}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, color: color.muted, textAlign: "center" }}>{t.skills.sub}</Text>
        </View>

        {/* The gym: today's session, your workouts, the exercise bank (components/GymHub.js). Big only when you use it
            (a split, gym history or the gym skill); otherwise one small line, still one tap away (game/rooms.js idea). */}
        {usesGym ? <GymCard user={user} player={player} onPress={() => { tapFeel(); setGymOpen(true); }} /> : (
          <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setGymOpen(true); }}
            style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, borderWidth: 1, borderColor: "rgba(159,203,255,0.24)", backgroundColor: pressed ? "rgba(159,203,255,0.1)" : "transparent" })}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.text }}>{t.skills.gymSmall}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.skills.gymSmallSub}</Text>
          </Pressable>
        )}
        {/* Your skills first: what you open most. Programs, challenges and the rest below. */}
        <Frame kind="premium" cut={16} style={{ marginTop: 12 }} contentStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
          <Label tone={color.hi}>{t.skills.yours}</Label>
          {yours.length ? (
            <View style={{ marginTop: 4 }}>
              {yours.map((v, i) => (
                <View key={v.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: color.line }}>
                  <Row v={v} name={skillById[v.id].name} onPress={() => setOpen(v.id)} />
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ marginTop: 10, marginBottom: 8, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{t.skills.yoursEmpty}</Text>
          )}
        </Frame>

        {gymOpen ? <GymHub user={user} player={player} onClose={() => setGymOpen(false)} onGymQuest={onGymQuest ? (f) => { setGymOpen(false); onGymQuest(f); } : null} /> : null}

        {/* What runs right now keeps its own card: slowly stop, your programs, a challenge. */}
        {tapersOn ? <TaperEntry user={user} player={player} style={{ marginTop: 14 }} /> : null}
        {programsOn ? <View style={{ marginTop: 14 }}><ProgramsSection user={user} player={player} hideFocus /></View> : null}
        {challengeOn ? <Pressable accessibilityRole="button" onPress={() => setChallengesOpen(true)} style={({ pressed }) => ({ marginTop: 14, opacity: pressed ? 0.8 : 1 })}>
          <Frame kind="quiet" tone="rgba(240,196,92,0.45)" cut={12} contentStyle={{ padding: 16, gap: 6 }}>
            <Label tone={color.gold}>{t.challenge.title.toUpperCase()}</Label>
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{fill(t.challenge.cardLine, { name: player.challenge.name, day: Math.min(player.challenge.days, challengeDay(player.challenge, todayKey())), of: player.challenge.days, done: daysDone(player.challenge) })}</Text>
          </Frame>
        </Pressable> : null}
        {/* KISS (Dec 25): the rest is one short list, one line each, instead of a card of text per thing. */}
        <Frame kind="quiet" cut={12} style={{ marginTop: 14, marginBottom: 10 }} contentStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
          <Label tone={color.hi}>{t.skills.moreWays.title}</Label>
          <MoreRow title={t.skills.moreWays.focus} sub={focusSub} onPress={() => go({ tab: "settings", settings: "s2" }, { tab: "skills" })} />
          {showPrograms && !programsOn ? <MoreRow title={t.skills.moreWays.programs} sub={t.skills.moreWays.programsSub} onPress={() => setBrowseOpen(true)} /> : null}
          {showPrograms && !challengeOn ? <MoreRow title={t.skills.moreWays.challenges} sub={t.skills.moreWays.challengesSub} onPress={() => setChallengesOpen(true)} /> : null}
          {showTaper && !tapersOn ? <MoreRow title={t.skills.moreWays.taper} sub={t.skills.moreWays.taperSub} onPress={() => setTaperOpen(true)} /> : null}
          <MoreRow title={t.skills.moreWays.assess} sub={t.skills.moreWays.assessSub} onPress={() => setAssessing(true)} />
        </Frame>
        {challengesOpen ? <ChallengeSheet user={user} player={player} onClose={() => setChallengesOpen(false)} /> : null}
        {browseOpen ? <ProgramBrowse user={user} player={player} onClose={() => setBrowseOpen(false)} /> : null}
        {taperOpen ? <TaperSheet user={user} player={player} onClose={() => setTaperOpen(false)} /> : null}

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 26, marginBottom: 10, paddingHorizontal: 4 }}>
          <Label>{fill(t.skills.allCount, { n: Object.keys(skillById).length })}</Label>
          <Pressable accessibilityRole="button" accessibilityHint={t.skills.randomHint} onPress={randomSkill} hitSlop={6}
            style={({ pressed }) => ({ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6, opacity: pressed ? 0.6 : 1 })}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z" fill="none" stroke={color.accent} strokeWidth={1.6} strokeLinejoin="round" />
              <Path d="M9 9.5h.01M15 9.5h.01M12 12h.01M9 14.5h.01M15 14.5h.01" stroke={color.accent} strokeWidth={2.6} strokeLinecap="round" />
            </Svg>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.skills.random}</Text>
          </Pressable>
        </View>
        <TextInput value={query} onChangeText={setQuery} placeholder={t.skills.search} placeholderTextColor="#4A5A7A" accessibilityLabel={t.skills.search}
          autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search"
          onLayout={(e) => { searchY.current = e.nativeEvent.layout.y; }}
          onFocus={() => setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, searchY.current - 12), animated: true }), Platform.OS === "web" ? 0 : 250)}
          style={{ minHeight: 46, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)", backgroundColor: "rgba(5,10,24,0.7)" }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
          {FILTERS.map((f) => {
            const on = filter === f;
            return (
              <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setFilter(f)}
                style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : "rgba(159,203,255,0.22)", backgroundColor: on ? "rgba(159,203,255,0.16)" : "transparent" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{t.skills.filters[f]}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {searching && !STATS.some((st) => shown(st).length) ? (
          <Frame cut={12} style={{ marginTop: 8 }} contentStyle={{ padding: 14, gap: 10 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.text }}>{q ? fill(t.skills.noMatchFor, { q: query.trim() }) : t.skills.noMatch}</Text>
            {q && similarSkills(q).length ? (
              <>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.skills.didYouMean}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {similarSkills(q).map((sk) => (
                    <Pressable key={sk.id} accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setOpen(sk.id); }}
                      style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? "rgba(159,203,255,0.2)" : "rgba(159,203,255,0.08)" })}>
                      <Text style={{ fontFamily: font.bold, fontSize: 13, color: "#FFFFFF" }}>{sk.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            {q ? (
              <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); const n = query.trim(); addTimer.current = setTimeout(() => setAdding(n), Platform.OS === "web" ? 0 : 250); }}
                style={({ pressed }) => ({ minHeight: 46, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.accent, backgroundColor: pressed ? "rgba(159,203,255,0.2)" : "transparent" })}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1, color: "#FFFFFF" }}>{fill(t.skills.addOwn, { q: query.trim() })}</Text>
              </Pressable>
            ) : null}
          </Frame>
        ) : null}
        {STATS.map((st) => {
          const list = shown(st);
          if (searching && !list.length) return null;
          const open = searching || openStats.includes(st);
          return (
            <Frame key={st} cut={14} style={{ marginTop: 8 }} contentStyle={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => toggle(st)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }}>
                  <Text style={{ width: 34, fontFamily: font.bold, fontSize: 12, letterSpacing: 1, color: color.accent }}>{st}</Text>
                  <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{t.stats[st]}</Text>
                  <Text style={{ fontFamily: font.num, fontSize: 15, color: color.muted }}>{list.length}</Text>
                  <Text style={{ width: 16, textAlign: "center", fontFamily: font.bold, fontSize: 18, color: color.muted }}>{open ? "−" : "+"}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`${t.statInfo.whatIs} ${t.stats[st]}`} onPress={() => setInfo(st)} hitSlop={8}
                  style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: color.muted, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 12, color: color.muted }}>?</Text>
                </Pressable>
              </View>
              {open ? (list.length ? list.map((sk) => (
                <View key={sk.id} style={{ borderTopWidth: 1, borderTopColor: color.line }}>
                  <Row v={view(sk.id)} name={sk.name} onPress={() => setOpen(sk.id)} />
                </View>
              )) : <Text style={{ paddingVertical: 10, fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.skills.noneHere}</Text>) : null}
            </Frame>
          );
        })}
      </ScrollView>
      {assessing ? <Assess user={user} player={player} onClose={() => setAssessing(false)}
        onTrial={(id, rank) => { setAssessing(false); setPlaceAt({ id, rank }); focusTimer.current = setTimeout(() => setOpen(id), 600); }} /> : null}
      {adding != null ? <AddSkill user={user} start={adding} onClose={() => setAdding(null)} onAdded={(id) => { setAdding(null); setQuery(""); addTimer.current = setTimeout(() => setOpen(id), 600); }} /> : null}
      <StatInfo stat={info} value={info ? statValue(player.statXp?.[info] ?? 0) : null} onClose={() => setInfo(null)} onOpenSkill={(id) => setOpen(id)} />
    </View>
  );
}
