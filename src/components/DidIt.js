// "I did something": pick the skill, how hard it was (play, train, push) and roughly how long. Rules in game/didit.js.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DID_LEVELS, DID_ORDER, OWN_SKILLS, maxNextDate, STAND_IN_MAX, cleanOwn, didId, didQuest, didSkills, openQuestFor, standInMains, standInOk } from "../game/didit";
import { EVERYDAY, activityById, searchDid } from "../game/activities";
import { skillAliases } from "../game/custom";
import { EXERCISES, exerciseById } from "../game/gym";
import { effortMinutes, exSaved, exercisesFor, savedSets, setReps, setsMinutes, setsMuscles } from "../game/routines";
import { byName, skillById } from "../game/guild";
import { questCoins, questXp } from "../game/economy";
import { exProgress } from "../game/dayCheck";
import { todayKey } from "../game/quests";
import { saveGymSets } from "../lib/gym";
import { FOCUS, familyById, familyIds, foldFamilies, moreThanBase, topMuscles } from "../game/exFamilies";
import { LATE_MAX, completeQuest, currentDay, getQuest, logYesterday } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Coins, Label, SysButton } from "./sys";
import MovePicker from "./MovePicker";
import { hasMoves, moveName } from "../game/moves";
import { showSystem } from "../lib/popup";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import KeyboardFit from "./KeyboardFit";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Chip({ label, on, onPress, wide, sub }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ flex: wide ? 1 : undefined, minHeight: 42, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.24), backgroundColor: on ? alpha(color.accent, 0.16) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
      {sub ? <Text style={{ fontFamily: font.body, fontSize: 10, color: color.muted }}>{sub}</Text> : null}
    </Pressable>
  );
}

export default function DidIt({ user, player, onClose, onDone, initialSkill = null, initialMoves = {}, initialAct = null }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  // Opened on an activity (the gym's sports): it brings its skill, usual level and length, like picking it here.
  const a0 = initialAct ? activityById[initialAct] ?? null : null;
  const a0Chip = a0 && DID_LEVELS[a0.level].minutes.includes(a0.minutes);
  const [skill, setSkill] = useState(a0?.skill ?? initialSkill);
  const [act, setAct] = useState(a0); // an everyday activity (game/activities.js) that names the entry
  const [ex, setEx] = useState({}); // exercise id → { sets, reps } (reps = seconds for holds)
  const [allEx, setAllEx] = useState(false);
  const [openFam, setOpenFam] = useState(null); // an open exercise family (push-ups, pull-ups): all its variations
  const [level, setLevel] = useState(a0?.level ?? "play");
  const [chipMin, setChipMin] = useState(a0Chip ? a0.minutes : null); // null = not chosen: estimated from the sets, or the level's default
  const [typedMin, setTypedMin] = useState(a0 && !a0Chip ? String(a0.minutes) : "");
  const [moves, setMoves] = useState(initialMoves); // { moveId: { min, stage? } }
  const movesMin = Object.values(moves).reduce((n, v) => n + (Number(v.min) || 0), 0);
  const picked = Object.entries(ex).filter(([, v]) => v.sets > 0);
  const minutes = Math.min(240, Math.round(Number(typedMin)) || chipMin || (movesMin || (picked.length ? setsMinutes(ex) : DID_LEVELS[level].def)));
  const setMinutes = (m) => { setChipMin(m); setTypedMin(""); };
  // A new set starts like the same set last time (gymLast: reps and kg), else like the set before it; each
  // set's reps and weight can then be changed on its own. Gym exercises (not done at home) start with weights.
  const addSet = (e) => setEx((x) => withSets(x, e.id, (x[e.id]?.sets ?? 0) + 1, e.reps));
  const withSets = (x, id, n, def) => {
    const e = exerciseById[id];
    const last = player?.gymLast?.[id] ?? [];
    const v = x[id] ?? { sets: 0, reps: def, ...(e?.place !== "home" || last.some((l) => l?.w > 0) ? { kg: [] } : {}) };
    const list = setReps(v, def ?? 10);
    const each = Array.from({ length: Math.max(0, n) }, (_, i) => (i < (v.sets ?? 0) ? list[i] : last[i]?.r || list[list.length - 1] || v.reps || def));
    const kg = Array.isArray(v.kg) ? Array.from({ length: Math.max(0, n) }, (_, i) => (i < (v.sets ?? 0) ? v.kg[i] ?? "" : (last[i]?.w ? String(last[i].w) : v.kg[i - 1] ?? ""))) : undefined;
    return { ...x, [id]: { ...v, sets: Math.max(0, n), each, ...(kg ? { kg } : {}) } };
  };
  const setOneKg = (id, i, w) => setEx((x) => {
    const v = x[id];
    const kg = [...(v.kg ?? [])];
    kg[i] = String(w).replace(/[^0-9.,]/g, "").slice(0, 5);
    return { ...x, [id]: { ...v, kg } };
  });
  const addWeights = (id) => setEx((x) => ({ ...x, [id]: { ...x[id], kg: Array.from({ length: x[id]?.sets ?? 0 }, () => "") } }));
  const setOneRep = (id, i, r) => setEx((x) => {
    const v = x[id];
    const each = setReps(v, exerciseById[id]?.reps ?? 10);
    each[i] = Number(String(r).replace(/[^0-9]/g, "").slice(0, 4)) || 0;
    return { ...x, [id]: { ...v, each } };
  });
  const clearEx = (id) => setEx((x) => { const { [id]: _gone, ...rest } = x; return rest; });
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [own, setOwn] = useState(null); // something you typed that isn't in the list: your own words name the entry
  const [stand, setStand] = useState(null); // a hard session just logged: { r, id, i } while asking whether it counts as a main
  const [late, setLate] = useState(false); // log it for yesterday (forgot to)
  const [lateErr, setLateErr] = useState(null);
  const mine = didSkills(player);
  const found = searchDid(q, skillAliases);
  const day = currentDay(player, user.uid);
  // Hardest ever is always its own entry (the record book, its pay); the day check still counts it for a quest.
  const open = skill && level !== "play" && level !== "max" && !late ? openQuestFor(day, skill, (id) => getQuest(id, player)) : null;
  const preview = skill ? didQuest(didId(skill, level, minutes, act?.id)) : null;
  // More sets or reps pay more, even past the time you picked (lib/day.js does the same).
  const pay = preview && picked.length ? { ...preview, minutes: Math.max(preview.minutes, Math.min(240, Math.max(setsMinutes(ex), effortMinutes(ex, player)))) } : preview;
  const reward = pay ? { coins: questCoins(pay), xp: questXp(pay) } : null;
  // Open set-based mains your sets here count for, with them added (game/dayCheck.js exProgress). Not the quest
  // this entry finishes anyway (same skill), not for yesterday.
  const linked = picked.length && day && !late ? (() => {
    const look = (id) => getQuest(id, player);
    const before = exProgress(day, player, look);
    const entry = { skill, ex: Object.fromEntries(picked.map(([id, v]) => [id, exSaved(v, exerciseById[id]?.reps ?? 10)])) };
    const after = exProgress({ ...day, did: [...(day.did ?? []), entry] }, player, look);
    return Object.entries(after).filter(([id, v]) => id !== open?.id && v.a > (before[id]?.a ?? 0)).map(([id, v]) => ({ id, title: look(id)?.title ?? id, ...v }));
  })() : [];

  // One exercise: tap = one set, hold = remove. `total` = sets of the whole family (on its base chip),
  // `label` = a short name (finger count), `muscles` = the two muscles it works most, under the name.
  function exChip(e, { total, label, muscles } = {}) {
    if (!e) return null;
    const n = total ?? ex[e.id]?.sets ?? 0;
    return (
      <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={fill(t.did.exSets, { name: e.name, n: ex[e.id]?.sets ?? 0 })} accessibilityHint={t.did.exHint}
        onPress={() => { tapFeel(); addSet(e); }} onLongPress={() => clearEx(e.id)}
        style={{ minHeight: 40, paddingHorizontal: 12, paddingVertical: muscles ? 5 : 0, justifyContent: "center", borderWidth: 1, borderColor: n ? color.frame : alpha(color.accent, 0.24), backgroundColor: n ? alpha(color.accent, 0.16) : "transparent" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: n ? "#FFFFFF" : color.text }}>{label ?? e.name}</Text>
          {n ? <Text style={{ fontFamily: font.num, fontSize: 13, color: color.purple }}>{`×${n}`}</Text> : null}
        </View>
        {muscles ? <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{FOCUS[e.id] ?? (moreThanBase(e).length ? fill(t.did.famMoreOf, { list: moreThanBase(e).join(", ") }) : topMuscles(e).join(", "))}</Text> : null}
      </Pressable>
    );
  }

  function pickLevel(l) { setLevel(l); setChipMin(null); }
  // An activity brings its skill, usual level and length; an exercise brings its skill and a first set.
  function pick(r) {
    tapFeel();
    if (r.kind === "move") { setAct(null); setSkill(r.skill); setLevel("train"); setMoves({ [r.id]: { min: 5 } }); return; }
    if (r.kind === "act") { const a = activityById[r.id]; setAct(a); setSkill(a.skill); setLevel(a.level);
      // Its usual length: a chip when there is one, else typed in (still easy to change).
      if (DID_LEVELS[a.level].minutes.includes(a.minutes)) { setChipMin(a.minutes); setTypedMin(""); } else { setChipMin(null); setTypedMin(String(a.minutes)); }
      return; }
    setAct(null); setSkill(r.skill);
    if (r.kind === "ex") { const e = exerciseById[r.id]; if (e) { setLevel("train"); addSet(e); } }
  }
  function back() { setMoves({}); setSkill(null); setAct(null); setOwn(null); setEx({}); setChipMin(null); setTypedMin(""); setLevel("play"); }
  async function save() {
    if (!skill || busy) return;
    setBusy(true);
    setError(false);
    setLateErr(null);
    if (late) {
      // Yesterday: counts for training and stats, EXP only (lib/day.js logYesterday).
      try {
        const r = await logYesterday(user.uid, didId(skill, level, minutes, act?.id), { note, ...(own ? { own } : {}) });
        doneFeel();
        showSystem({ title: t.did.lateDone, tone: "buff", lines: [fill(t.did.lateLine, { what: r.title, xp: r.xp })] });
        onClose?.();
      } catch (e) {
        setLateErr(e?.message === "late-max" ? fill(t.did.lateMax, { n: LATE_MAX }) : t.did.failed);
        setBusy(false);
      }
      return;
    }
    const id = open ? open.id : didId(skill, level, minutes, act?.id);
    const sets = Object.fromEntries(picked.map(([id, v]) => [id, v.sets]));
    const logged = Object.fromEntries(picked.map(([id, v]) => [id, exSaved(v, exerciseById[id]?.reps ?? 10)]));
    const gym = picked.length ? { gym: { muscles: setsMuscles(sets), minutes } } : {};
    try {
      const mv = Object.keys(moves).length ? { moves } : {};
      const r = await completeQuest(user.uid, id, open ? open.slot : "did", null, open ? { ...gym, ...mv } : { note, ex: logged, ...gym, ...mv, ...(own ? { own } : {}) });
      doneFeel();
      // Sets with weights also go to the gym history: last time, bests, progression, the week's volume.
      const heavy = Object.entries(logged).filter(([, x]) => x.ws).map(([eid, x]) => ({ id: eid, sets: savedSets(x).filter((z) => z.r > 0) })).filter((x) => x.sets.length);
      if (heavy.length && !late) saveGymSets(user.uid, player, heavy, {}, false).catch(() => {});
      // First time landed or clean: say it.
      if (r?.moveFirsts?.length) {
        showSystem({ title: t.moves.firstTitle, tone: "buff", lines: r.moveFirsts.map((f) => fill(t.moves.firstLine[f.stage], { move: moveName(skill, f.id, player) })) });
      }
      // A hard session with main quests still open: ask whether it counts as one of them (game/didit.js).
      if (!open && r?.didIndex != null && standInOk({ level, minutes }) && standInMains(day).length && (day.standIns ?? 0) < STAND_IN_MAX) {
        setStand({ r, id, i: r.didIndex });
        setBusy(false);
        return;
      }
      onDone?.(r, id);
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  // It stands in for this main: the board counts it (the all-clear and streak too); its result joins the session's.
  async function standFor(mainId) {
    setBusy(true);
    try {
      const r2 = await completeQuest(user.uid, mainId, "main", null, { standIn: stand.i });
      doneFeel();
      onDone?.({ ...stand.r, bonus: (stand.r.bonus ?? 0) + (r2.bonus ?? 0), streak: r2.streak, allClear: r2.allClear, undoable: false }, stand.id);
    } catch {
      onDone?.(stand.r, stand.id);
    }
  }

  if (stand) {
    return (
      <Modal transparent animationType="slide" visible onRequestClose={() => onDone?.(stand.r, stand.id)}>
        <Pressable accessibilityLabel={t.did.close} onPress={() => onDone?.(stand.r, stand.id)} style={{ flex: 1, backgroundColor: alpha(color.bg, 0.6) }} />
        <View style={{ backgroundColor: color.bg, borderTopWidth: 1, borderColor: color.purple }}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20, gap: 10, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF", textAlign: "center" }}>{t.did.standTitle}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text, textAlign: "center" }}>{t.did.standSub}</Text>
            {standInMains(day).map((m) => (
              <Pressable key={m.id} accessibilityRole="button" disabled={busy} onPress={() => { tapFeel(); standFor(m.id); }}
                style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.purple, 0.55), backgroundColor: pressed ? alpha(color.purple, 0.16) : "transparent" })}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{getQuest(m.id, player)?.title ?? m.id}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => onDone?.(stand.r, stand.id)} style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.did.standNo}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    );
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}><KeyboardFit>
      <Pressable accessibilityLabel={t.did.close} onPress={onClose} style={{ flex: 1, backgroundColor: alpha(color.bg, 0.6) }} />
      <View style={{ maxHeight: "86%", backgroundColor: color.bg, borderTopWidth: 1, borderColor: color.frame }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF", textAlign: "center" }}>{late ? t.did.titleLate : t.did.title}</Text>
          <View style={{ flexDirection: "row", gap: 6, justifyContent: "center" }}>
            <Chip label={t.did.today} on={!late} onPress={() => setLate(false)} />
            <Chip label={t.did.yesterday} on={late} onPress={() => setLate(true)} />
          </View>
          {late ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, textAlign: "center" }}>{t.did.lateHow}</Text> : null}

          {!skill ? (
            <>
              <TextInput value={q} onChangeText={setQ} placeholder={t.did.search} placeholderTextColor={color.muted} accessibilityLabel={t.did.search} autoCorrect={false}
                style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
              {own ? (
                <>
                  {/* Your own words: what does it count for? */}
                  <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{own}</Text>
                  <Label tone={color.hi}>{t.did.ownCounts}</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {[...new Set([...OWN_SKILLS, ...mine.slice(0, 10)])].filter((id) => skillById[id]).sort((a, b) => byName(skillById[a], skillById[b])).map((id) => (
                      <Chip key={id} label={skillById[id].name} onPress={() => { tapFeel(); setSkill(id); setLevel("play"); setChipMin(null); setTypedMin(""); }} />
                    ))}
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => setOwn(null)} style={{ minHeight: 40, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.did.change}</Text>
                  </Pressable>
                </>
              ) : q.trim().length >= 2 ? (
                <>
                  {found.length ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {found.map((r) => <Chip key={`${r.kind}${r.id}`} label={r.label} sub={r.kind === "act" || r.kind === "move" ? skillById[r.skill]?.name : t.did.kinds[r.kind]} onPress={() => pick(r)} />)}
                    </View>
                  ) : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.did.nothing}</Text>}
                  {/* Not in the list (or not quite): log it in your own words. */}
                  <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOwn(cleanOwn(q)); }}
                    style={({ pressed }) => ({ minHeight: 46, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderStyle: "dashed", borderColor: alpha(color.accent, 0.4), backgroundColor: pressed ? alpha(color.accent, 0.1) : "transparent" })}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(t.did.ownLog, { text: cleanOwn(q) })}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Label tone={color.hi}>{t.did.everyday}</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {EVERYDAY.map((id) => activityById[id]).filter(Boolean).sort(byName).map((a) => <Chip key={a.id} label={a.name} onPress={() => pick({ kind: "act", id: a.id })} />)}
                  </View>
                  {mine.length ? <Label tone={color.hi}>{t.did.yours}</Label> : null}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {mine.slice(0, 15).sort((a, b) => byName(skillById[a], skillById[b])).map((id) => <Chip key={id} label={skillById[id].name} onPress={() => pick({ kind: "skill", id, skill: id })} />)}
                  </View>
                </>
              )}
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>{own ?? (act ? act.name : skillById[skill].name)}</Text>
                  {act || own ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.did.countsFor, { skill: skillById[skill].name })}</Text> : null}
                </View>
                <Pressable accessibilityRole="button" onPress={back} hitSlop={8} style={{ minHeight: 40, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.did.change}</Text>
                </Pressable>
              </View>
              {DID_ORDER.map((l) => {
                const on = level === l;
                // Hardest ever: once a week; until then it says when it's back.
                const wait = l === "max" ? maxNextDate(player, todayKey()) : null;
                const gold = l === "max";
                return (
                  <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !!wait }} disabled={!!wait} onPress={() => { tapFeel(); pickLevel(l); }}
                    style={{ padding: 12, gap: 2, opacity: wait ? 0.5 : 1, borderWidth: 1, borderColor: on ? (gold ? color.gold : color.frame) : gold ? alpha(color.gold, 0.35) : alpha(color.accent, 0.2), backgroundColor: on ? (gold ? alpha(color.gold, 0.12) : alpha(color.accent, 0.12)) : "transparent" }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? "#FFFFFF" : gold ? color.gold : color.text }}>{t.did.levels[l]}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{wait ? fill(t.did.maxWait, { date: wait.slice(8, 10) + "-" + wait.slice(5, 7) }) : t.did.levelSub[l]}</Text>
                  </Pressable>
                );
              })}
              {/* What you did: tap an exercise for a set, then set the reps (or seconds) per set. */}
              {hasMoves(skill, player) ? <MovePicker uid={user.uid} player={player} skill={skill} value={moves} onChange={setMoves} /> : null}
              {exercisesFor(skill, EXERCISES).length ? (
                <>
                  <Label tone={color.hi}>{t.did.exercises}</Label>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.did.exercisesSub}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {foldFamilies(exercisesFor(skill, EXERCISES)).slice(0, allEx ? 99 : 12).map((it) => {
                      if (it.ex) return exChip(it.ex);
                      // A family (push-ups, pull-ups): the base exercise, plus a button that opens every variation.
                      const f = it.family;
                      const base = exerciseById[f.base];
                      const all = familyIds(f);
                      const n = all.reduce((a, id) => a + (ex[id]?.sets ?? 0), 0);
                      const isOpen = openFam === f.id;
                      return (
                        <View key={f.id} style={{ flexDirection: "row" }}>
                          {exChip(base, { total: n })}
                          <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} accessibilityLabel={fill(t.did.famOpen, { name: base?.name, n: all.length - 1 })}
                            onPress={() => setOpenFam(isOpen ? null : f.id)}
                            style={{ minHeight: 40, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderLeftWidth: 0, borderColor: isOpen ? color.frame : alpha(color.accent, 0.24), backgroundColor: isOpen ? alpha(color.accent, 0.12) : "transparent" }}>
                            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{fill(isOpen ? t.did.famLess : t.did.famMore, { n: all.length - 1 })}</Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                  {openFam && familyById[openFam] ? (
                    <View style={{ gap: 10, padding: 12, borderWidth: 1, borderColor: color.line, backgroundColor: alpha(color.panelBottom, 0.55) }}>
                      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.did.famSub}</Text>
                      {familyById[openFam].groups.map((g) => (
                        <View key={g.key} style={{ gap: 6 }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, color: color.hi }}>{t.did.famGroups[g.key] ?? g.key}</Text>
                          {g.fingers ? (
                            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                              <Text style={{ fontFamily: font.body, fontSize: 13, color: color.text }}>{t.did.fingers}</Text>
                              {g.fingers.filter(([, id]) => exerciseById[id]).map(([k, id]) => exChip(exerciseById[id], { label: fill(t.did.fingersN, { n: k }) }))}
                            </View>
                          ) : (
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                              {g.ids.filter((id) => exerciseById[id]).map((id) => exChip(exerciseById[id], { muscles: true }))}
                            </View>
                          )}
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {!allEx && foldFamilies(exercisesFor(skill, EXERCISES)).length > 12 ? (
                    <Pressable accessibilityRole="button" onPress={() => setAllEx(true)} style={{ minHeight: 40, justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(t.did.moreEx, { n: foldFamilies(exercisesFor(skill, EXERCISES)).length - 12 })}</Text>
                    </Pressable>
                  ) : null}
                  {picked.map(([id, v]) => {
                    const e = exerciseById[id];
                    const secs = e?.unit === "secs";
                    const list = setReps(v, e?.reps ?? 10);
                    return (
                      <View key={id} style={{ gap: 6, paddingVertical: 6, borderTopWidth: 1, borderTopColor: color.line }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{e?.name ?? id}</Text>
                          <Pressable accessibilityRole="button" accessibilityLabel={t.did.lessSets} onPress={() => setEx((x) => withSets(x, id, v.sets - 1, e?.reps))} style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
                            <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>−</Text>
                          </Pressable>
                          <Text style={{ fontFamily: font.num, fontSize: 15, color: color.purple }}>{fill(v.sets === 1 ? t.did.setsOne : t.did.setsN, { n: v.sets })}</Text>
                          <Pressable accessibilityRole="button" accessibilityLabel={t.did.moreSets} onPress={() => setEx((x) => withSets(x, id, v.sets + 1, e?.reps))} style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
                            <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>+</Text>
                          </Pressable>
                        </View>
                        {/* With weights: each set its own kg and reps (heavier and fewer, lighter and more…). */}
                        {Array.isArray(v.kg) && !secs ? (
                          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                            {list.map((r, i) => (
                              <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                                <Text style={{ width: 16, fontFamily: font.num, fontSize: 13, color: color.muted }}>{i + 1}</Text>
                                <TextInput value={v.kg[i] ?? ""} onChangeText={(x) => setOneKg(id, i, x)} keyboardType="decimal-pad" selectTextOnFocus placeholder={e?.place === "home" ? "+0" : "kg"} placeholderTextColor={color.muted}
                                  accessibilityLabel={fill(t.did.kgN, { i: i + 1 })}
                                  style={{ width: 56, minHeight: 40, textAlign: "center", fontFamily: font.num, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.did.kgX}</Text>
                                <TextInput value={r ? String(r) : ""} onChangeText={(x) => setOneRep(id, i, x)} keyboardType="number-pad" selectTextOnFocus
                                  accessibilityLabel={fill(t.did.setN, { i: i + 1 })}
                                  style={{ width: 44, minHeight: 40, textAlign: "center", fontFamily: font.num, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                              </View>
                            ))}
                          </View>
                        ) : null}
                        {/* Each set's reps (or seconds) on its own: the second set can be lower than the first. */}
                        {Array.isArray(v.kg) && !secs ? null : (
                        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                          <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{secs ? t.did.secsPerSet : t.did.repsPerSet}</Text>
                          {list.map((r, i) => (
                            <TextInput key={i} value={r ? String(r) : ""} onChangeText={(x) => setOneRep(id, i, x)} keyboardType="number-pad" selectTextOnFocus
                              accessibilityLabel={fill(t.did.setN, { i: i + 1 })}
                              style={{ width: 48, minHeight: 40, textAlign: "center", fontFamily: font.num, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                          ))}
                          {!secs ? (
                            <Pressable accessibilityRole="button" onPress={() => addWeights(id)} style={{ minHeight: 40, paddingHorizontal: 6, justifyContent: "center" }}>
                              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.did.addKg}</Text>
                            </Pressable>
                          ) : null}
                        </View>
                        )}
                      </View>
                    );
                  })}
                  {/* The main quests these sets count for (game/dayCheck.js): logged here, they tick the quest. */}
                  {linked.map((l) => (
                    <Text key={l.id} style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: color.gold }}>
                      {fill(l.a >= l.b ? t.did.linkDone : t.did.linkPart, { title: l.title, a: l.a, b: l.b })}
                    </Text>
                  ))}
                </>
              ) : null}
              <Label tone={color.hi}>{picked.length ? t.did.howLongOpt : t.did.howLong}</Label>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {DID_LEVELS[level].minutes.map((m) => <Chip key={m} wide label={fill(t.did.min, { n: m })} on={!typedMin && chipMin === m} onPress={() => setMinutes(chipMin === m ? null : m)} />)}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.text }}>{t.did.typeMin}</Text>
                <TextInput value={typedMin} onChangeText={(v) => setTypedMin(v.replace(/[^0-9]/g, "").slice(0, 3))} keyboardType="number-pad" placeholder="–" placeholderTextColor={color.muted} accessibilityLabel={t.did.typeMin}
                  style={{ width: 70, minHeight: 44, textAlign: "center", fontFamily: font.num, fontSize: 18, color: "#FFFFFF", borderWidth: 1, borderColor: typedMin ? color.frame : alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.sheet.minutesShort}</Text>
              </View>
              {!typedMin && chipMin == null ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(movesMin || picked.length ? t.did.estimate : t.did.defaultMin, { n: minutes })}</Text> : null}
              <TextInput value={note} onChangeText={setNote} maxLength={80} placeholder={t.did.notePlaceholder} placeholderTextColor={color.muted} accessibilityLabel={t.did.note}
                style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
              {open ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: color.gold }}>{fill(t.did.counts, { quest: open.title })}</Text> : null}
              {reward && !open && late ? <Text style={{ fontFamily: font.num, fontSize: 14, color: color.accent }}>{`+${reward.xp} EXP`}</Text> : null}
              {reward && !open && !late ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Coins value={reward.coins} sign="+" size={15} />
                  <Text style={{ fontFamily: font.num, fontSize: 14, color: color.accent }}>{`+${reward.xp} EXP`}</Text>
                </View>
              ) : null}
              {error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.did.failed}</Text> : null}
              {lateErr ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{lateErr}</Text> : null}
              <SysButton label={busy ? t.did.saving : t.did.save} onPress={save} disabled={busy} />
            </>
          )}
        </ScrollView>
      </View>
    </KeyboardFit></Modal>
  );
}
