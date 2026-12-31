// Then and now (game/progress.js thenNow): where you started with The System against today. Each row is a bar: the
// part you had then, and in the progress colour what you added since. Only rows that grew; hidden until there are any.
import { Text, View } from "react-native";
import { thenNow } from "../game/progress";
import { Frame, Label } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function ThenNowCard({ player, date }) {
  const { color, font } = useTheme();
  const { since, rows } = thenNow(player, date);
  if (!rows.length) return null;
  const p = t.progress;
  const label = (r) => (r.id === "stat" ? t.stats[r.stat] : r.id === "max" ? p.maxNames[r.key] : p.rows[r.id]);
  return (
    <Frame style={{ marginTop: 14, marginHorizontal: 14 }} contentStyle={{ padding: 14, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
        <Label tone={color.hi} style={{ letterSpacing: 2 }}>{p.thenTitle}</Label>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(p.thenSince, { date: dateText(since) })}</Text>
      </View>
      {rows.map((r) => {
        const was = Math.max(0, Number(r.then) || 0);
        const now = Math.max(was, Number(r.now) || 0);
        const part = now > 0 ? was / now : 0;
        return (
          <View key={`${r.id}:${r.stat ?? r.key ?? ""}`} accessibilityLabel={`${label(r)}: ${was} then, ${now} now`} style={{ gap: 5 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{label(r)}</Text>
              <Text style={{ fontFamily: font.num, fontSize: 14, color: color.muted }}>{was}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>→</Text>
              <Text style={{ fontFamily: font.num, fontSize: 17, color: "#FFFFFF" }}>{now}</Text>
              <Text style={{ minWidth: 40, textAlign: "right", fontFamily: font.bold, fontSize: 12, color: color.purple }}>+{now - was}</Text>
            </View>
            <View style={{ height: 4, flexDirection: "row", backgroundColor: alpha(color.accent, 0.08) }}>
              <View style={{ width: `${part * 100}%`, backgroundColor: color.muted, opacity: 0.55 }} />
              <View style={{ width: `${(1 - part) * 100}%`, backgroundColor: color.purple }} />
            </View>
          </View>
        );
      })}
    </Frame>
  );
}
