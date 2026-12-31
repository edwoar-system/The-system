// Tune the System: the questionnaire, in parts. Optional, any order, each part saved on its own.
// Every question changes something (see game/profile.js); a question that changes nothing isn't asked.
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { patchProfile } from "../lib/player";
import { bedTonight, bedWeeksLeft, DRIVES, DUTIES, dutyById, dutyDay, ENERGY, INTERESTS, interestSkills, LEVELS, MOUNTAIN_LEVELS, MOUNTAINS, PARTS, partsDone, pickedGroups, rawTimes, wakeTonight } from "../game/profile";
import { SCHOOL_NAMES } from "../game/quotes";
import { byName, skillById } from "../game/guild";
import { useTrack } from "./saved";
import { HelpDot } from "./Explain";
import { isHard } from "../game/hard";
import { alpha, useTheme } from "../theme";
import { Label } from "./sys";
import { t } from "../i18n";
import TimeInput from "./TimeInput";
import GearAsk from "./GearAsk";
import { gearOf, hasGear } from "../game/gear";
import { HORIZONS, MAX_GOALS, searchSkills, suggestFor } from "../game/goals";
import { FIT, SESSION_MIN, mondayOf, targets } from "../game/activity";
import { todayKey } from "../game/quests";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const hhmm = (h) => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function Chip({ label, sub, on, onPress, flex }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ flex: flex ? 1 : undefined, minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, justifyContent: "center", alignItems: flex ? "center" : "flex-start", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.16) : "transparent" }}>
      <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
      {sub ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{sub}</Text> : null}
    </Pressable>
  );
}

// How often you do things now and how often you want to: the weekly target climbs from one to the other.
function ActivityForm({ draft, set }) {
  const { color, font } = useTheme();
  const a = draft.activity ?? {};
  const put = (area, v) => set({ activity: { ...a, [area]: { ...(a[area] ?? {}), ...v }, since: mondayOf(todayKey()) } });
  const days = (area, key, from = 0) => (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {Array.from({ length: 8 - from }, (_, i) => i + from).map((n) => (
        <Chip key={n} flex label={n === 7 ? "7" : String(n)} on={a[area]?.[key] === n} onPress={() => put(area, { [key]: n })} />
      ))}
    </View>
  );
  const q = (text) => <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{text}</Text>;
  const preview = (area) => {
    const p = a[area];
    if (p?.now == null || p?.want == null) return null;
    const tg = targets({ activity: { [area]: p } }, area, []);
    const weeks = Math.max(0, p.want - tg[0]);
    return (
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.accent }}>
        {p.want <= p.now ? fill(t.activity.keep, { n: p.want }) : fill(t.activity.plan, { start: tg[0], want: p.want, weeks: weeks + 1 })}
      </Text>
    );
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: "#FFFFFF" }}>{t.activity.sport}</Text>
      {q(t.activity.nowQ)}
      {days("sport", "now")}
      {q(t.activity.lengthQ)}
      <View style={{ flexDirection: "row", gap: 4 }}>{SESSION_MIN.map((m) => <Chip key={m} flex label={fill(t.activity.min, { n: m })} on={a.sport?.min === m} onPress={() => put("sport", { min: m })} />)}</View>
      {q(t.activity.wantQ)}
      {days("sport", "want", 1)}
      {preview("sport")}
      {q(t.activity.fitQ)}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{FIT.map((f) => <Chip key={f} label={t.activity.fit[f]} on={a.fit === f} onPress={() => set({ activity: { ...a, fit: f } })} />)}</View>
      {a.fit ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.activity.fitTip[a.fit]}</Text> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: "#FFFFFF", marginTop: 6 }}>{t.activity.read}</Text>
      {q(t.activity.nowQRead)}
      {days("read", "now")}
      {q(t.activity.wantQRead)}
      {days("read", "want", 1)}
      {preview("read")}
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: "#FFFFFF", marginTop: 6 }}>{t.activity.mind}</Text>
      {q(t.activity.nowQMind)}
      {days("mind", "now")}
      {q(t.activity.wantQMind)}
      {days("mind", "want", 1)}
      {preview("mind")}
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.activity.how}</Text>
    </View>
  );
}

// A compact time (TimeInput: tap, hold or type).
function MiniTime({ label, value, onChange, min, max }) {
  return <TimeInput label={label} value={value} onChange={onChange} min={min} max={max} compact />;
}
// A time window: label, then from – to.
function TimeRange({ label, from, to, onFrom, onTo, min, max }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <MiniTime label={`${label} ${t.tune.from}`} value={from} onChange={onFrom} min={min} max={max} />
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.muted }}>–</Text>
        <MiniTime label={`${label} ${t.tune.to}`} value={to} onChange={onTo} min={min} max={max} />
      </View>
    </View>
  );
}

function NumberInput({ label, value, onChangeText, keyboardType, width }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 6, width, flex: width ? undefined : 1 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} accessibilityLabel={label}
        style={{ minHeight: 46, paddingHorizontal: 12, fontFamily: font.bodyMedium, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
    </View>
  );
}

// Interests: pick the exact skills you want (only those give you quests). Groups fold open one at a time.
function InterestsForm({ draft, set, user, player }) {
  const { color, font } = useTheme();
  const [openId, setOpenId] = useState(null);
  // Older profiles picked whole groups: start from what those meant.
  const picked = draft.picked ?? [...interestSkills(draft)];
  const levels = draft.levels ?? {};
  const groups = pickedGroups(picked);
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 6 };
  return (
    <View style={{ gap: 12 }}>
      {[...INTERESTS].sort(byName).map((g) => {
        const n = g.skills.filter((s) => picked.includes(s)).length;
        const open = openId === g.id;
        return (
          <View key={g.id} style={{ gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpenId(open ? null : g.id)}
              style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: n ? color.frame : alpha(color.accent, 0.22), backgroundColor: n ? alpha(color.accent, 0.1) : "transparent" }}>
              <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 14, color: n ? "#FFFFFF" : color.text }}>{g.name}</Text>
              {n ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{fill(t.tune.pickedCount, { n })}</Text> : null}
              <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.muted }}>{open ? "−" : "+"}</Text>
            </Pressable>
            {open ? (
              <View style={row}>
                {g.skills.filter((id) => skillById[id]).sort((a, b) => byName(skillById[a], skillById[b])).map((id) => (
                  <Chip key={id} label={skillById[id].name} on={picked.includes(id)} onPress={() => set({ picked: toggle(picked, id) })} />
                ))}
              </View>
            ) : null}
            {/* Ticked a skill that needs something? Its question comes right away. */}
            {user ? g.skills.filter((id) => picked.includes(id) && gearOf(id) && hasGear(player?.profile, id) === undefined).map((id) => (
              <GearAsk key={`gear-${id}`} user={user} player={player} skill={id} boxed showName />
            )) : null}
          </View>
        );
      })}
      {/* A follow-up for each group you picked from: how good you are already. */}
      {groups.length ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted, marginTop: 4 }}>{t.tune.levelAsk}</Text> : null}
      {groups.map((id) => (
        <View key={id} style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{INTERESTS.find((i) => i.id === id)?.name}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {LEVELS.map((lv) => <Chip key={lv} flex label={t.tune.levelNames[lv]} on={levels[id] === lv} onPress={() => set({ levels: { ...levels, [id]: lv } })} />)}
          </View>
        </View>
      ))}
    </View>
  );
}

// Goals for the coming months: each one links the skills that get you there.
const newGoal = () => ({ id: Math.random().toString(36).slice(2, 9), text: "", by: "1y", skills: [] });
function GoalRow({ goal, onChange, onRemove }) {
  const { color, font } = useTheme();
  const [q, setQ] = useState("");
  const linked = goal.skills ?? [];
  const ideas = suggestFor(goal.text).filter((id) => !linked.includes(id));
  const found = searchSkills(q).filter((id) => !linked.includes(id));
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 6 };
  const sub = { fontFamily: font.bodyBold, fontSize: 12, color: color.muted };
  return (
    <View style={{ gap: 8, padding: 10, borderWidth: 1, borderColor: alpha(color.accent, 0.22) }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput value={goal.text} onChangeText={(text) => onChange({ text })} placeholder={t.tune.goalPlaceholder} placeholderTextColor={color.muted} accessibilityLabel={t.tune.goalPlaceholder} multiline
          style={{ flex: 1, minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.bodyMedium, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
        <Pressable accessibilityRole="button" accessibilityLabel={t.tune.goalRemove} onPress={onRemove} hitSlop={6} style={{ minWidth: 40, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>×</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {HORIZONS.map((h) => <Chip key={h} flex label={t.tune.horizons[h]} on={goal.by === h} onPress={() => onChange({ by: h })} />)}
      </View>
      <Text style={sub}>{t.tune.goalSkills}</Text>
      {linked.length ? <View style={row}>{linked.map((id) => <Chip key={id} label={skillById[id]?.name ?? id} on onPress={() => onChange({ skills: linked.filter((x) => x !== id) })} />)}</View> : null}
      {ideas.length ? (
        <>
          <Text style={sub}>{t.tune.goalIdeas}</Text>
          <View style={row}>{ideas.map((id) => <Chip key={id} label={`+ ${skillById[id].name}`} onPress={() => onChange({ skills: [...linked, id] })} />)}</View>
        </>
      ) : null}
      <TextInput value={q} onChangeText={setQ} placeholder={t.tune.goalSearch} placeholderTextColor={color.muted} accessibilityLabel={t.tune.goalSearch}
        style={{ minHeight: 40, paddingHorizontal: 12, fontFamily: font.body, fontSize: 14, color: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: alpha(color.accent, 0.3) }} />
      {found.length ? <View style={row}>{found.map((id) => <Chip key={id} label={`+ ${skillById[id].name}`} onPress={() => { onChange({ skills: [...linked, id] }); setQ(""); }} />)}</View> : null}
    </View>
  );
}
function GoalsForm({ draft, set }) {
  const { color, font } = useTheme();
  const goals = draft.goals?.length ? draft.goals : [newGoal()];
  const put = (list) => set({ goals: list });
  return (
    <View style={{ gap: 10 }}>
      {/* The best version of you: the person these goals add up to. */}
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{t.bestSelf.tuneLabel}</Text>
      <TextInput value={draft.bestSelf ?? ""} onChangeText={(bestSelf) => set({ bestSelf })} multiline maxLength={400} placeholder={t.bestSelf.placeholder} placeholderTextColor={color.muted} accessibilityLabel={t.bestSelf.tuneLabel}
        style={{ minHeight: 70, padding: 12, fontFamily: font.body, fontSize: 15, lineHeight: 21, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7), textAlignVertical: "top" }} />
      {goals.map((g, i) => (
        <GoalRow key={g.id ?? i} goal={g} onChange={(patch) => put(goals.map((x, k) => (k === i ? { ...x, ...patch } : x)))} onRemove={() => put(goals.filter((_, k) => k !== i))} />
      ))}
      {goals.length < MAX_GOALS ? (
        <Pressable accessibilityRole="button" onPress={() => put([...goals, newGoal()])} style={{ minHeight: 44, justifyContent: "center", alignItems: "center", borderWidth: 1, borderStyle: "dashed", borderColor: alpha(color.accent, 0.35) }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.tune.goalAdd}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// One part's questions. draft holds the answers until you save.
function PartForm({ part, draft, set, user, player }) {
  const { color, font } = useTheme();
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 6 };
  if (part === "day") {
    const r = rawTimes(draft);
    const g = { ...draft, goalAt: draft.goalAt ?? draft.bedGoalAt ?? Date.now() };
    const bedGoal = r.bedGoal ?? r.bed;
    const wakeGoal = r.wakeGoal ?? r.wake;
    const wakeGoalLate = r.wakeGoalLate ?? r.wakeLate;
    const hasGoal = r.bedGoal != null || r.wakeGoal != null;
    const wk = wakeTonight(g);
    const goalSet = (patch) => set({ ...patch, goalAt: Date.now() });
    return (
      <View style={{ gap: 14 }}>
        <Label>{t.tune.now}</Label>
        <TimeRange label={t.tune.sleepNow} from={r.bed} to={r.bedLate} min={19} max={28}
          onFrom={(v) => set({ bed: hhmm(v), ...(v > r.bedLate ? { bedLate: hhmm(v) } : {}) })} onTo={(v) => set({ bedLate: hhmm(Math.max(v, r.bed)) })} />
        <TimeRange label={t.tune.wakeNow} from={r.wake} to={r.wakeLate} min={4} max={13}
          onFrom={(v) => set({ wake: hhmm(v), ...(v > r.wakeLate ? { wakeLate: hhmm(v) } : {}) })} onTo={(v) => set({ wakeLate: hhmm(Math.max(v, r.wake)) })} />
        <Label tone={color.accent}>{t.tune.goal}</Label>
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{t.tune.bedGoal}</Text>
          <TimeInput label={t.tune.bedGoal} value={bedGoal} min={19} max={28} onChange={(v) => goalSet({ bedGoal: hhmm(v) })} />
        </View>
        <TimeRange label={t.tune.wakeGoal} from={wakeGoal} to={wakeGoalLate} min={4} max={13}
          onFrom={(v) => goalSet({ wakeGoal: hhmm(v), wakeGoalLate: hhmm(Math.max(v, wakeGoalLate)) })} onTo={(v) => goalSet({ wakeGoal: hhmm(wakeGoal), wakeGoalLate: hhmm(Math.max(v, wakeGoal)) })} />
        <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: hasGoal ? color.accent : color.muted }}>
          {hasGoal ? fill(t.tune.bedPlan, { tonight: hhmm(bedTonight(g)), from: hhmm(wk.wake), to: hhmm(wk.wakeLate), weeks: bedWeeksLeft(g) }) : t.tune.bedSame}
        </Text>
      </View>
    );
  }
  if (part === "goals") return <GoalsForm draft={draft} set={set} />;
  if (part === "activity") return <ActivityForm draft={draft} set={set} />;
  if (part === "interests") return <InterestsForm draft={draft} set={set} user={user} player={player} />;
  if (part === "drive") {
    return <View style={row}>{DRIVES.map((d) => <Chip key={d} label={t.tune.drives[d]} on={draft.drive === d} onPress={() => set({ drive: draft.drive === d ? null : d })} />)}</View>;
  }
  if (part === "energy") {
    return <View style={{ flexDirection: "row", gap: 6 }}>{ENERGY.map((e) => <Chip key={e} flex label={t.tune.energies[e]} on={draft.energy === e} onPress={() => set({ energy: draft.energy === e ? null : e })} />)}</View>;
  }
  if (part === "mountains") {
    const m = draft.mountains ?? {};
    return (
      <View style={{ gap: 12 }}>
        {MOUNTAINS.map((x) => (
          <View key={x.id} style={{ gap: 6 }}>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{x.name}</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {MOUNTAIN_LEVELS.map((lv) => (
                <Chip key={lv} flex label={t.tune.levels[lv]} on={m[x.id] === lv}
                  onPress={() => {
                    // At most two "very hard": a mountain is the one that stands out, not all of them.
                    if (lv === 4 && m[x.id] !== 4 && Object.values(m).filter((v) => v === 4).length >= 2) return;
                    const next = { ...m }; if (m[x.id] === lv) delete next[x.id]; else next[x.id] = lv; set({ mountains: next });
                  }} />
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }
  if (part === "duties") {
    const list = draft.duties ?? [];
    const days = draft.dutyDays ?? {};
    const weekly = list.filter((id) => dutyById[id]?.freq === "weekly");
    return (
      <View style={{ gap: 14 }}>
        <View style={row}>
          {DUTIES.map((d) => <Chip key={d.id} label={d.name} sub={`${d.minutes} min · ${t.tune.freq[d.freq]}`} on={list.includes(d.id)} onPress={() => set({ duties: toggle(list, d.id) })} />)}
        </View>
        {weekly.length ? (
          <View style={{ gap: 10 }}>
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.tune.dutyDayAsk}</Text>
            {weekly.map((id) => (
              <View key={id} style={{ gap: 6 }}>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{dutyById[id].name}</Text>
                <View style={{ flexDirection: "row", gap: 4 }}>
                  {t.gym.weekdays.map((w, k) => <Chip key={w} flex label={w} on={dutyDay(draft, id) === k} onPress={() => set({ dutyDays: { ...days, [id]: k } })} />)}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  }
  if (part === "mind") {
    const list = draft.schools ?? [];
    return <View style={{ gap: 6 }}>{Object.entries(SCHOOL_NAMES).map(([id, name]) => <Chip key={id} label={name} sub={t.philo.means[id]} on={list.includes(id)} onPress={() => set({ schools: toggle(list, id) })} />)}</View>;
  }
  // about
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <NumberInput label={t.settings.age} value={draft.ageText ?? ""} onChangeText={(v) => set({ ageText: v })} keyboardType="number-pad" width={90} />
        <NumberInput label={t.settings.weight} value={draft.weightText ?? ""} onChangeText={(v) => set({ weightText: v })} keyboardType="decimal-pad" />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.settings.sex}</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {["male", "female", "other"].map((s) => <Chip key={s} flex label={t.settings.sexes[s]} on={draft.sex === s} onPress={() => set({ sex: draft.sex === s ? null : s })} />)}
        </View>
      </View>
    </View>
  );
}

// What a part saves (only its own fields).
function patchFor(part, d) {
  const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return String(v ?? "").trim() && Number.isFinite(n) && n > 0 ? n : null; };
  if (part === "day") {
    const r = rawTimes(d);
    const bedGoal = r.bedGoal != null && r.bedGoal < (r.bed + r.bedLate) / 2 ? hhmm(r.bedGoal) : null;
    const wakeGoal = r.wakeGoal != null && (r.wakeGoal !== r.wake || r.wakeGoalLate !== r.wakeLate) ? hhmm(r.wakeGoal) : null;
    const goal = bedGoal || wakeGoal;
    return {
      wake: hhmm(r.wake), wakeLate: hhmm(r.wakeLate), bed: hhmm(r.bed), bedLate: hhmm(r.bedLate),
      bedGoal, wakeGoal, wakeGoalLate: wakeGoal ? hhmm(r.wakeGoalLate) : null,
      goalAt: goal ? d.goalAt ?? d.bedGoalAt ?? Date.now() : null,
    };
  }
  if (part === "goals") {
    const goals = (d.goals ?? []).map((g) => ({ id: g.id, text: String(g.text ?? "").trim().slice(0, 120), by: g.by ?? "1y", skills: g.skills ?? [] })).filter((g) => g.text || g.skills.length).slice(0, MAX_GOALS);
    // A skill linked to a goal is one you train: it's ticked under "What you're into" too.
    const picked = [...new Set([...(d.picked ?? [...interestSkills(d)]), ...goals.flatMap((g) => g.skills)])];
    return { goals, picked, interests: pickedGroups(picked), bestSelf: String(d.bestSelf ?? "").trim().slice(0, 400) || null };
  }
  if (part === "interests") { const picked = d.picked ?? []; return { picked, interests: pickedGroups(picked), levels: d.levels ?? {} }; }
  if (part === "drive") return { drive: d.drive ?? null };
  if (part === "activity") return { activity: d.activity ?? null };
  if (part === "energy") return { energy: d.energy ?? null };
  if (part === "mountains") return { mountains: d.mountains ?? {} };
  if (part === "duties") return { duties: d.duties ?? [], dutyDays: d.dutyDays ?? {} };
  if (part === "mind") return { schools: d.schools ?? [] };
  return { age: num(d.ageText), weight: num(d.weightText), sex: d.sex ?? null };
}

const startDraft = (p = {}) => ({ ...p, ageText: p.age ? String(p.age) : "", weightText: p.weight ? String(p.weight) : "" });

// Keeps the shown wake and bed times when someone is happy with them and never touched them.
export const saveDayDefaults = (uid, profile) => patchProfile(uid, patchFor("day", startDraft(profile ?? {})));

// only: show just that one part, already open (the first quests use this).
export default function Tune({ user, player, only = null }) {
  const { color, font } = useTheme();
  const track = useTrack();
  const onlyList = only ? [].concat(only) : null;
  const [open, setOpen] = useState(onlyList?.[0] ?? null);
  const [draft, setDraft] = useState(() => startDraft(player.profile));
  const done = partsDone(player.profile);
  const count = PARTS.filter((p) => done[p]).length;

  // Every answer saves itself a moment after you change it (or right away when you close the part).
  const pending = useRef(null);
  const timer = useRef(null);
  const flushRef = useRef(null);
  flushRef.current = () => {
    clearTimeout(timer.current);
    if (!pending.current) return;
    const { part, d } = pending.current;
    pending.current = null;
    track(patchProfile(user.uid, patchFor(part, d))).catch(() => {});
  };
  useEffect(() => () => flushRef.current(), []);
  function change(part, patch) {
    const next = { ...draft, ...patch };
    setDraft(next);
    pending.current = { part, d: next };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), 700);
  }

  // Hard mode locks your answers: you can read them, not change them.
  const locked = isHard(player);
  return (
    <View pointerEvents={locked ? "box-none" : "auto"}>
      {only ? null : <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.muted }}>{fill(t.tune.progress, { n: count, of: PARTS.length })}</Text>}
      {locked ? <Text style={{ marginTop: 6, fontFamily: font.bodyBold, fontSize: 13, lineHeight: 18, color: color.accent }}>{t.hard.tuneLocked}</Text> : null}
      {(onlyList ?? PARTS).map((part) => {
        const isOpen = open === part;
        return (
          <View key={part} style={{ borderTopWidth: 1, borderTopColor: color.line, marginTop: 10 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
              onPress={() => { flushRef.current(); setOpen(isOpen ? null : part); setDraft(startDraft(player.profile)); }}
              style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10 }}>
              <View style={{ width: 9, height: 9, transform: [{ rotate: "45deg" }], borderWidth: 1, borderColor: done[part] ? color.accent : color.muted, backgroundColor: done[part] ? color.accent : "transparent" }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{t.tune.parts[part].title}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.tune.parts[part].effect}</Text>
              </View>
              <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>{isOpen ? "−" : "+"}</Text>
            </Pressable>
            {isOpen ? (
              <View pointerEvents={locked ? "none" : "auto"} style={{ opacity: locked ? 0.6 : 1 }}>
              <View style={{ gap: 12, paddingTop: 8, paddingBottom: 10 }}>
                <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                  <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{t.tune.parts[part].ask}</Text>
                  {part === "mountains" || part === "duties" ? <HelpDot term={part} size={20} /> : null}
                </View>
                <PartForm part={part} draft={draft} set={(patch) => change(part, patch)} user={user} player={player} />
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.tune.autosave}</Text>
              </View>
              </View>
            ) : null}
          </View>
        );
      })}
      <Text style={{ marginTop: 14, fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.tune.note}</Text>
    </View>
  );
}
