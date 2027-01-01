// Caffeine over your day (game/caffeine.js), under the glasses in "What did you drink?" and only on a day you had any.
// First the sentence you want to know: what is still at work when you go to bed. Under it the curve with your cups on
// it, a light where you are now and a dashed line at bedtime. Tap it to read how it's counted.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import { caffeineAt, cupsOf, curveOf, dayGuide, likeCup, totalOf } from "../game/caffeine";
import { dayTimes } from "../game/profile";
import { DRINK_TONE } from "./drinkTone";
import { tapFeel } from "../lib/haptics";
import { alpha, mix, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const clock = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.round(min) % 60).padStart(2, "0")}`;

const H = 74; // the curve
const TOP = 20; // room above it for "bed 23:00"
const FOOT = 18; // the hours below

export default function Caffeine({ player, glasses }) {
  const { color, font } = useTheme();
  const w = t.caffeine;
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(false);
  const times = dayTimes(player?.profile);
  const cups = cupsOf(glasses, times.wake);
  if (!cups.length) return null;

  const d = new Date();
  const now = d.getHours() * 60 + d.getMinutes();
  const bed = Math.round(times.bed * 60);
  const late = now > bed;
  const mg = Math.round(caffeineAt(cups, late ? now : bed));
  const like = likeCup(mg);
  const total = totalOf(cups);
  const guide = dayGuide(player?.profile);

  const from = Math.min(cups[0].at - 45, now - 60);
  const to = Math.max(bed + 75, now + 60);
  const pts = curveOf(cups, from, to, 10);
  const top = Math.max(60, ...pts.map(([, v]) => v)) * 1.08;
  const X = (m) => ((m - from) / (to - from)) * width;
  const Y = (v) => TOP + H * (1 - v / top);
  const line = (list) => list.map(([m, v], i) => `${i ? "L" : "M"}${X(m).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  const here = [now, caffeineAt(cups, now)];
  const past = line([...pts.filter(([m]) => m < now), here]);
  const next = line([here, ...pts.filter(([m]) => m > now)]);
  const bedRight = X(bed) > width - 64;
  const hours = [];
  for (let h = Math.ceil(from / 240) * 4; h * 60 < to; h += 4) if (X(h * 60) > 8 && X(h * 60) < width - 8) hours.push(h);

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityHint={w.hint} onPress={() => { tapFeel(); setOpen(!open); }}
      style={{ borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.16), paddingTop: 12, gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
        <Text style={{ flexShrink: 1, fontFamily: font.bodyBold, fontSize: 15, lineHeight: 20, color: "#FFFFFF" }}>{like === "none" ? (late ? w.noneNow : w.noneBed) : fill(late ? w.leftNow : w.leftBed, { n: mg })}</Text>
        <Text style={{ flexShrink: 0, fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{fill(w.today, { n: total })}</Text>
      </View>
      {like === "none" ? null : <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{fill(w.like[like], { time: clock(late ? now : bed) })}</Text>}
      <View accessible={false} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ height: TOP + H + FOOT, marginTop: 4 }}>
        {width ? (
          <Svg width={width} height={TOP + H + FOOT}>
            <Defs>
              <LinearGradient id="cafFill" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color.accent} stopOpacity="0.3" /><Stop offset="1" stopColor={color.accent} stopOpacity="0" /></LinearGradient>
            </Defs>
            <Line x1={0} y1={TOP + H} x2={width} y2={TOP + H} stroke={alpha(color.accent, 0.24)} strokeWidth={1} />
            <Path d={`${line(pts)}V${TOP + H}H0z`} fill="url(#cafFill)" />
            {/* So far in full light, the rest of the day fainter. */}
            {[7, 4].map((sw, i) => <Path key={sw} d={past} fill="none" stroke={color.accent} strokeOpacity={[0.1, 0.18][i]} strokeWidth={sw} strokeLinejoin="round" />)}
            <Path d={past} fill="none" stroke={mix(color.accent, "#FFFFFF", 0.3)} strokeWidth={2} strokeLinejoin="round" />
            <Path d={next} fill="none" stroke={color.accent} strokeOpacity={0.55} strokeWidth={1.6} strokeLinejoin="round" />
            <Line x1={X(bed)} y1={4} x2={X(bed)} y2={TOP + H} stroke={color.hi} strokeOpacity={0.75} strokeWidth={1} strokeDasharray="3 4" />
            <SvgText x={X(bed) + (bedRight ? -6 : 6)} y={13} textAnchor={bedRight ? "end" : "start"} fontFamily={font.bodyBold} fontSize={11} fill={color.hi}>{fill(w.bed, { time: clock(bed) })}</SvgText>
            {cups.map((c, i) => (
              <Line key={`l${i}`} x1={X(c.at)} y1={TOP + H} x2={X(c.at)} y2={Y(caffeineAt(cups, c.at)) + 4} stroke={mix(DRINK_TONE[c.kind], "#FFFFFF", 0.25)} strokeOpacity={0.7} strokeWidth={1} />
            ))}
            {cups.map((c, i) => <Circle key={`c${i}`} cx={X(c.at)} cy={Y(caffeineAt(cups, c.at))} r={4.4} fill={mix(DRINK_TONE[c.kind], "#FFFFFF", 0.12)} stroke="#FFFFFF" strokeWidth={1.2} />)}
            <Circle cx={X(bed)} cy={Y(caffeineAt(cups, bed))} r={3.4} fill={color.btnBottom} stroke={color.hi} strokeWidth={1.6} />
            {[9, 5.5].map((r, i) => <Circle key={r} cx={X(now)} cy={Y(here[1])} r={r} fill={color.accent} fillOpacity={[0.16, 0.3][i]} />)}
            <Circle cx={X(now)} cy={Y(here[1])} r={2.8} fill="#FFFFFF" />
            {hours.map((h) => <SvgText key={h} x={X(h * 60)} y={TOP + H + 14} textAnchor="middle" fontFamily={font.body} fontSize={10} fill={color.muted}>{String(h % 24).padStart(2, "0")}</SvgText>)}
          </Svg>
        ) : null}
      </View>
      {total > guide ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{fill(guide < 400 ? w.overYoung : w.over, { n: guide })}</Text> : null}
      {open ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{w.how}</Text> : null}
    </Pressable>
  );
}
