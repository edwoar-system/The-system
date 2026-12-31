// Name styles in the shop (game/nameStyles.js): by tier, each a small still preview with your own name. Tap one to
// see it big and live (tap your name there to see what a tap does, hold it to charge it), switch between your aura
// now and full power, pick Neon's colour, then buy or wear it from there.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { FULL_POWER, NAME_PRICES, NAME_STYLES, NAME_TIERS, NEON_COLORS, NEON_IDS, auraPower, namePrice, shopNames, tintOf, topStat } from "../game/nameStyles";
import { boardKey } from "../game/penalty";
import { liveStreak } from "../game/streak";
import NameText from "./NameText";
import { Coins, Frame, Label, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const TIER_TONE = { common: "#93A6C8", rare: "#6FC8FF", legendary: "#F0C45C" };

export default function NameShop({ player, coins, busy, onPick }) {
  const { color, font } = useTheme();
  const [sel, setSel] = useState(null);
  const [full, setFull] = useState(false);
  const [neon, setNeon] = useState(NEON_COLORS[player.nameColor] ? player.nameColor : "pink");
  const current = player.nameEffect ?? "none";
  const ownedOf = (id) => id === "none" || !!NAME_STYLES[id]?.free || (player.nameEffects ?? []).includes(id);
  const name = (player.name || t.home.defaultName).toUpperCase();
  const short = name.length > 9 ? `${name.slice(0, 8)}…` : name;
  const day = player.day?.date === boardKey(player) ? player.day : null;
  const mine = auraPower({ done: (day?.mains ?? []).filter((m) => m.done).length, of: day?.mains?.length ?? 0, streak: liveStreak(player) });
  const stat = topStat(player.statXp);
  const tintFor = (id) => (NAME_STYLES[id]?.tint === "neon" ? neon : NAME_STYLES[id]?.tint === "stat" ? stat : NAME_STYLES[id]?.tint === "skin" ? player.skin ?? "system" : null);
  const wearingNeon = current === "holo" && (player.nameColor ?? "pink") === neon;
  const chip = (on, label, onPress, swatch) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={{ minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderWidth: 1, borderColor: on ? color.accent : alpha(color.accent, 0.2), backgroundColor: on ? alpha(color.accent, 0.12) : "transparent" }}>
      {swatch ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: swatch, shadowColor: swatch, shadowOpacity: 0.9, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } }} /> : null}
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? color.hi : color.muted }}>{label}</Text>
    </Pressable>
  );
  return (
    <Frame cut={12} contentStyle={{ padding: 16, gap: 12 }}>
      <Label tone={color.hi}>{t.nameShop.title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.nameShop.sub}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{t.nameShop.grows}</Text>
      {NAME_TIERS.map((tier) => {
        const ids = shopNames(player.nameEffects ?? []).filter((id) => NAME_STYLES[id].tier === tier);
        return (
          <View key={tier} style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: TIER_TONE[tier] }}>{t.shop.rarity[tier]}</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: color.line }} />
              <Coins value={NAME_PRICES[tier]} size={13} />
            </View>
            {t.nameShop.tierSub[tier] ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.nameShop.tierSub[tier]}</Text> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {ids.map((id) => {
                const on = current === id;
                const owned = ownedOf(id);
                return (
                  <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: sel === id }} accessibilityLabel={NAME_STYLES[id].name}
                    onPress={() => setSel(sel === id ? null : id)}
                    style={{ width: "48%", flexGrow: 1, gap: 4, paddingVertical: 10, paddingHorizontal: 8, borderWidth: 1, backgroundColor: "rgba(0,0,0,0.28)",
                      borderColor: sel === id || on ? TIER_TONE[tier] : alpha(color.accent, 0.16) }}>
                    <View style={{ height: 46, alignItems: "center", justifyContent: "center" }}>
                      <NameText effect={id} tint={id === current ? tintOf(player) ?? tintFor(id) : tintFor(id)} style={{ fontFamily: font.displayHeavy, fontSize: 18, letterSpacing: 2, color: color.hi }}>{short}</NameText>
                    </View>
                    <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 12, color: "#FFFFFF" }}>{NAME_STYLES[id].name}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 11, color: on ? color.accent : color.muted }}>{on ? t.shop.wearing : NAME_STYLES[id].free ? t.nameShop.free : owned ? t.shop.owned : fill(t.shop.price, { n: namePrice(id) })}</Text>
                  </Pressable>
                );
              })}
            </View>
            {sel && NAME_STYLES[sel].tier === tier ? (
              <View style={{ gap: 10, padding: 12, borderWidth: 1, borderColor: TIER_TONE[tier], backgroundColor: "rgba(0,0,0,0.4)" }}>
                <View style={{ minHeight: 140, alignItems: "center", justifyContent: "center", paddingVertical: 28 }}>
                  <NameText key={`${sel}-${full}-${neon}`} effect={sel} tint={tintFor(sel)} power={full ? FULL_POWER : mine} readout={false} live box={{ alignSelf: "center" }}
                    style={{ fontFamily: font.displayHeavy, fontSize: 30, letterSpacing: 3, color: color.hi, textAlign: "center" }}>{name}</NameText>
                </View>
                {sel !== "none" ? <Text style={{ textAlign: "center", fontFamily: font.bodyBold, fontSize: 12, color: TIER_TONE[tier] }}>{t.nameShop.tryTap}</Text> : null}
                {sel !== "none" ? (
                  <View style={{ flexDirection: "row", gap: 8, justifyContent: "center" }}>
                    {chip(!full, t.nameShop.powerNow, () => setFull(false))}
                    {chip(full, t.nameShop.powerFull, () => setFull(true))}
                  </View>
                ) : null}
                {NAME_STYLES[sel].tint === "neon" ? (
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.muted }}>{t.nameShop.neonPick.toUpperCase()}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {NEON_IDS.map((k) => chip(neon === k, t.nameShop.neonNames[k], () => setNeon(k), NEON_COLORS[k][1]))}
                    </View>
                  </View>
                ) : null}
                {NAME_STYLES[sel].tint === "stat" ? (
                  <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.nameShop.auraIs, { stat: t.stats?.[stat] ?? stat })}</Text>
                ) : null}
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{NAME_STYLES[sel].name}</Text>
                {t.nameShop.blurbs[sel] ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.nameShop.blurbs[sel]}</Text> : null}
                {(() => {
                  // Neon: wearing it in another colour is a change too (free once you own it).
                  const isOn = current === sel && (sel !== "holo" || wearingNeon);
                  const extra = sel === "holo" ? { nameColor: neon } : null;
                  return (
                    <SysButton
                      label={isOn ? t.shop.wearing : ownedOf(sel) ? t.shop.wear : fill(t.shop.buyFor, { n: namePrice(sel) })}
                      disabled={busy || isOn || (!ownedOf(sel) && coins < namePrice(sel))}
                      onPress={() => onPick(sel, ownedOf(sel), extra)} />
                  );
                })()}
                {!ownedOf(sel) && coins < namePrice(sel) ? (
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.shop.needMore, { n: namePrice(sel) - coins })}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </Frame>
  );
}
