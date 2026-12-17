// The day review on the quest board (game/dayReview.js): from 19:00 (or once the evening has started) the whole
// day in one look, with a grade; "Close the day" claims the reward. After that, one line with the grade.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Coins, Frame, Label, SysButton } from "./sys";
import { canReview, dayReview } from "../game/dayReview";
import { claimReview } from "../lib/dayReview";
import { getQuest } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { showSystem } from "../lib/popup";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { go } from "../lib/nav";

const PART_PLACE = { water: { tab: "status" }, steps: { tab: "settings", settings: "health" }, taper: { tab: "skills" } };

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const GRADE_TONE = { S: "gold", A: "accent", B: "accent", C: "text", D: "muted" };

export default function DayReview({ user, player, day, now = new Date(), style }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  if (!day || day.first) return null;
  // Claimed: one line for the rest of the day.
  if (day.review) {
    return (
      <View style={[{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 }, style]}>
        <Text style={{ fontFamily: font.bold, fontSize: 18, color: color[GRADE_TONE[day.review.grade]] ?? color.text }}>{day.review.grade}</Text>
        <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.review.closed, { score: day.review.score })}</Text>
      </View>
    );
  }
  if (!canReview(player, day, now)) return null;
  const r = dayReview(player, day, { getQuest: (id) => getQuest(id, player), now });
  // Nothing yet: no "D" and nothing to claim. A slow day isn't over; one small thing still counts.
  if (r.score === 0) {
    return (
      <Frame kind="quiet" style={style} contentStyle={{ padding: 14, gap: 4 }}>
        <Label tone={color.hi}>{t.review.title}</Label>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{t.review.empty}</Text>
      </Frame>
    );
  }
  async function claim() {
    setBusy(true);
    setError(null);
    try {
      const got = await claimReview(user.uid);
      doneFeel();
      showSystem({ title: fill(t.review.gradeTitle, { g: got.grade }), lines: [t.review.gradeLine[got.grade], fill(t.review.reward, { c: got.coins, x: got.xp })], tone: got.grade === "S" || got.grade === "A" ? "buff" : undefined });
    } catch (e) {
      setError(e.message === "early" ? t.review.early : t.review.failed);
    } finally { setBusy(false); }
  }
  return (
    <Frame kind="premium" cut={14} style={style} contentStyle={{ padding: 16, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 58, height: 58, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color[GRADE_TONE[r.grade]] ?? color.frame }}>
          <Text accessibilityLabel={fill(t.review.gradeA11y, { g: r.grade })} style={{ fontFamily: font.bold, fontSize: 32, color: color[GRADE_TONE[r.grade]] ?? color.text }}>{r.grade}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Label tone={color.hi}>{t.review.title}</Label>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{t.review.gradeLine[r.grade]}</Text>
          <Text style={{ fontFamily: font.num, fontSize: 12, color: color.muted }}>{fill(t.review.score, { score: r.score })}</Text>
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(!open); }} style={{ minHeight: 36, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{open ? t.review.hide : t.review.show}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 6 }}>
          {r.parts.map((p) => {
            const full = p.max ? p.earned >= p.max : p.earned > 0;
            // A part you can still do something about elsewhere opens that place.
            const where = full ? null : PART_PLACE[p.id];
            return (
              <Pressable key={p.id} disabled={!where} accessibilityRole={where ? "button" : undefined} onPress={() => go(where, { tab: "quests" })}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 26, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ width: 16, fontFamily: font.bold, fontSize: 13, color: full ? color.accent : color.muted }}>{full ? "✓" : "·"}</Text>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: full ? color.text : color.muted }}>{fill(t.review.parts[p.id], p.vars)}</Text>
                <Text style={{ fontFamily: font.num, fontSize: 12, color: full ? color.text : color.muted }}>{p.max ? `${Math.round(p.earned)}/${p.max}` : `+${Math.round(p.earned)}`}</Text>
                {where ? <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.accent }}>›</Text> : null}
              </Pressable>
            );
          })}
          {!day.journal ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.gold }}>{t.review.journalFirst}</Text> : null}
        </View>
      ) : null}
      {error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{error}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <SysButton label={t.review.claim} onPress={claim} disabled={busy} style={{ flex: 1 }} />
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <Coins value={r.coins} sign="+" size={14} />
          <Text style={{ fontFamily: font.num, fontSize: 12, color: color.accent }}>{`+${r.xp} EXP`}</Text>
        </View>
      </View>
    </Frame>
  );
}
