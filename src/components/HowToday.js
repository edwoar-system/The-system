// How you are today, on Status next to your stats and your body (Dec 28, Edward: being injured was "too hidden" in
// the quest menu). Sick, Injured, Low battery and Something's different, each one tap away; what's on shows as on.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Frame, Label } from "./sys";
import { BatteryMark, BatterySheet } from "./LowBattery";
import { SickSheet } from "./Sick";
import { AwaySheet } from "./Away";
import { batteryOn } from "../game/battery";
import { sickOn } from "../game/sick";
import { activeInjuries } from "../game/injury";
import { awayOn } from "../game/away";
import { shows } from "../game/reveal";
import { tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

export default function HowToday({ user, player, date }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null); // sick | injury | battery | away
  const w = t.how;
  const hurt = activeInjuries(player).length;
  const items = [
    { id: "sick", label: w.sick, on: sickOn(player, date), mark: color.dangerSoft ?? color.gold },
    { id: "injury", label: hurt ? `${w.injured} · ${hurt}` : w.injured, on: hurt > 0, mark: color.dangerSoft ?? color.gold },
    { id: "battery", label: w.battery, on: batteryOn(player, date) },
    ...(shows(player, "more", date) ? [{ id: "away", label: w.away, on: awayOn(player, date), mark: color.purple }] : []),
  ];
  return (
    <View style={{ marginHorizontal: 14, marginTop: 18 }}>
      <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
        <View style={{ gap: 2 }}>
          <Label tone={color.hi}>{w.title}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{w.sub}</Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {items.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: x.on }} accessibilityLabel={x.on ? `${x.label}, ${w.on}` : x.label}
              onPress={() => { tapFeel(); setOpen(x.id); }}
              style={({ pressed }) => ({ flexGrow: 1, flexBasis: "46%", minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12,
                borderWidth: 1, borderColor: x.on ? color.gold : color.frame, backgroundColor: pressed ? alpha(color.accent, 0.12) : alpha(color.panelTop, 0.75) })}>
              {x.id === "battery" ? <BatteryMark bars={1} tone={color.gold} /> : <View style={{ width: 8, height: 8, backgroundColor: x.mark, transform: [{ rotate: "45deg" }] }} />}
              <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 14, color: "#FFFFFF" }}>{x.label}</Text>
              {x.on ? <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 1.5, color: color.gold }}>{w.on}</Text> : null}
            </Pressable>
          ))}
        </View>
      </Frame>
      {open === "sick" || open === "injury" ? <SickSheet user={user} player={player} injury={open === "injury"} onClose={() => setOpen(null)} /> : null}
      {open === "battery" ? <BatterySheet user={user} player={player} onClose={() => setOpen(null)} /> : null}
      {open === "away" ? <AwaySheet user={user} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
