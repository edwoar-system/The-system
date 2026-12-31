// "I'm sick": what's wrong (and where, for an injury), how bad, and what the System does about it.
// SickSheet = the sheet from the body icons; SickCard = the morning "Better?" card on Quests.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { markBetter, markSick, stillSick } from "../lib/sick";
import { doneFeel, tapFeel } from "../lib/haptics";
import { BODY_PARTS, DOCTOR_DAYS, SICK_KINDS, SICK_LEVELS, noSport, sickDays, sickNow } from "../game/sick";
import { todayKey } from "../game/quests";
import { alpha, useTheme } from "../theme";
import { InjurySheet } from "./Injury";
import { activeInjuries, injuryDays } from "../game/injury";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Chips({ list, on, pick, label }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {list.map((k) => {
        const sel = Array.isArray(on) ? on.includes(k) : on === k;
        return (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: sel }} onPress={() => { tapFeel(); pick(k); }}
            style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: sel ? color.frame : alpha(color.accent, 0.25), backgroundColor: sel ? alpha(color.accent, 0.16) : "transparent" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: sel ? "#FFFFFF" : color.text }}>{label(k)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// The notes that matter for this sickness (fever rule, see a doctor after a few days).
export function SickNotes({ player }) {
  const { color, font } = useTheme();
  const s = player?.sick;
  if (!s) return null;
  const days = sickDays(player, todayKey());
  const note = (x) => <Text key={x} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{x}</Text>;
  return (
    <>
      {s.kind === "fever" ? note(t.sick.feverRule) : null}
      {s.kind === "low" ? note(t.sick.lowNote) : null}
      {days >= DOCTOR_DAYS ? note(fill(t.sick.doctor, { n: days })) : null}
    </>
  );
}

// "Sick or injured" (Dec 28, Edward: "I can't find where I can really put in that I have a broken bone"): the
// thermometer under the body, + QUEST, Settings › Health and its search all lead here. Injured comes first, as a
// clear choice (a broken bone, a sprain, an operation, a concussion → Injuries, planned for weeks); being sick
// (a cold, a fever) is the form below. `injury`: open Injuries straight away.
export function SickSheet({ user, player, onClose, injury = false }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const now = player?.sick ?? null;
  const hurt = activeInjuries(player);
  const [kind, setKind] = useState(now?.kind ?? null);
  const [where, setWhere] = useState(now?.where ?? []);
  const [level, setLevel] = useState(now?.level ?? null);
  const [busy, setBusy] = useState(false);
  const [injuries, setInjuries] = useState(injury);
  const ready = kind && level && (kind !== "injury" || where.length);
  const effects = kind && level ? [
    t.sick.fx.safe,
    kind === "injury" && level === "light" ? fill(t.sick.fx.injury, { parts: where.map((p) => t.sick.parts[p]).join(", ") || "…" })
      : kind === "low" && level !== "bed" ? t.sick.fx.low
      : noSport({ kind, level }) ? t.sick.fx.rest : t.sick.fx.light,
    t.sick.fx.back,
  ] : [];

  async function go(fn) { setBusy(true); try { await fn(); doneFeel(); onClose(); } catch { setBusy(false); } }
  const text = { fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text };

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{`‹ ${t.windDown.back}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{now ? fill(t.sick.titleOn, { n: sickDays(player, todayKey()) }) : t.sick.title}</Text>
            <Text style={{ ...text, color: color.muted }}>{now ? t.sick.subOn : t.sick.sub}</Text>
            {/* Injured: a broken bone, a sprain, an operation, a concussion. Its own page (game/injury.js). */}
            <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.sick.hurtTitle}</Label>
              <Text style={text}>{t.sick.hurtSub}</Text>
              {hurt.map((x) => (
                <Text key={x.id} style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.gold }}>{fill(t.sick.hurtNow, { part: t.injury.partsTitle[x.part] ?? x.part, kind: t.injury.kindShort[x.kind ?? "strain"] ?? "", n: injuryDays(x, todayKey()) })}</Text>
              ))}
              <SysButton label={hurt.length ? t.sick.hurtOpen : t.sick.hurtAdd} onPress={() => setInjuries(true)} />
            </Frame>
            <Label tone={color.hi}>{t.sick.sickTitle}</Label>
            {now ? (
              <Frame cut={10} contentStyle={{ padding: 14, gap: 10 }}>
                <SickNotes player={player} />
                <SysButton label={t.sick.better} disabled={busy} onPress={() => go(() => markBetter(user.uid))} />
              </Frame>
            ) : null}
            <Frame cut={10} contentStyle={{ padding: 14, gap: 10 }}>
              <Label tone={color.hi}>{t.sick.whatQ}</Label>
              <Chips list={SICK_KINDS} on={kind} pick={setKind} label={(k) => t.sick.kinds[k]} />
              {kind === "injury" ? (
                <>
                  <Pressable accessibilityRole="button" onPress={() => setInjuries(true)} style={{ minHeight: 40, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{t.injury.fromSick}</Text>
                  </Pressable>
                  <Text style={{ ...text, fontFamily: font.bodyMedium }}>{t.sick.whereQ}</Text>
                  <Chips list={BODY_PARTS} on={where} pick={(p) => setWhere(where.includes(p) ? where.filter((x) => x !== p) : [...where, p])} label={(p) => t.sick.parts[p]} />
                </>
              ) : null}
              <Label tone={color.hi}>{t.sick.howQ}</Label>
              <Chips list={SICK_LEVELS} on={level} pick={setLevel} label={(l) => t.sick.levels[l]} />
              {effects.length ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Label>{t.sick.whatHappens}</Label>
                  {effects.map((x) => <Text key={x} style={text}>{`• ${x}`}</Text>)}
                </View>
              ) : null}
              <SysButton label={now ? t.sick.update : t.sick.start} disabled={busy || !ready} onPress={() => go(() => markSick(user.uid, { kind, level, where }))} />
            </Frame>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.sick.disclaimer}</Text>
          </ScrollView>
        </View>
      </SwipeBack>
      {injuries ? <InjurySheet user={user} player={player} onClose={() => setInjuries(false)} /> : null}
    </Modal>
  );
}

// Quests: while sick, once a day: "Better?"
export function SickCard({ user, player }) {
  const { color, font } = useTheme();
  const [sheet, setSheet] = useState(false);
  if (!sickNow(player)) return null;
  const s = player.sick;
  const asked = player.sickChecked === todayKey();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setSheet(true)}>
        <Frame cut={10} contentStyle={{ padding: 12, gap: 6 }}>
          <Label tone={color.hi}>{fill(t.sick.cardTitle, { n: sickDays(player, todayKey()) })}</Label>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>
            {`${t.sick.kinds[s.kind]}${s.where?.length ? ` (${s.where.map((p) => t.sick.parts[p]).join(", ")})` : ""} · ${t.sick.levels[s.level]}`}
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.sick.cardSub}</Text>
          <SickNotes player={player} />
          {!asked ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <SysButton label={t.sick.better} onPress={() => markBetter(user.uid).then(doneFeel).catch(() => {})} style={{ flex: 1 }} />
              <SysButton label={t.sick.still} tone={color.line} onPress={() => stillSick(user.uid).catch(() => {})} style={{ flex: 1 }} />
            </View>
          ) : null}
        </Frame>
      </Pressable>
      {sheet ? <SickSheet user={user} player={player} onClose={() => setSheet(false)} /> : null}
    </>
  );
}
