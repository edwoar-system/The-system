// Name styles in the shop (game/nameStyles.js): by tier, each a small still preview with your own name. Tap one to
// see it big and moving (tap your name there to see what a tap does), then buy or wear it from there.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { NAME_PRICES, NAME_STYLES, NAME_TIERS, nameMoves, namePrice, shopNames } from "../game/nameStyles";
import NameText from "./NameText";
import { Coins, Frame, Label, SysButton } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const TIER_TONE = { common: "#93A6C8", rare: "#6FC8FF", legendary: "#F0C45C" };

export default function NameShop({ player, coins, busy, onPick }) {
  const { color, font } = useTheme();
  const [sel, setSel] = useState(null);
  const current = player.nameEffect ?? "none";
  const ownedOf = (id) => id === "none" || (player.nameEffects ?? []).includes(id);
  const name = (player.name || t.home.defaultName).toUpperCase();
  const short = name.length > 9 ? `${name.slice(0, 8)}…` : name;
  return (
    <Frame cut={12} contentStyle={{ padding: 16, gap: 12 }}>
      <Label tone={color.hi}>{t.nameShop.title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.nameShop.sub}</Text>
      {NAME_TIERS.map((tier) => {
        // Retired styles only show for whoever has one.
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
                      borderColor: sel === id || on ? TIER_TONE[tier] : "rgba(159,203,255,0.16)" }}>
                    <View style={{ height: 44, alignItems: "center", justifyContent: "center" }}>
                      <NameText effect={id} style={{ fontFamily: font.displayHeavy, fontSize: 18, letterSpacing: 2, color: color.hi }}>{short}</NameText>
                    </View>
                    <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 12, color: "#FFFFFF" }}>{NAME_STYLES[id].name}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 11, color: on ? color.accent : color.muted }}>{on ? t.shop.wearing : owned ? t.shop.owned : fill(t.shop.price, { n: namePrice(id) })}</Text>
                  </Pressable>
                );
              })}
            </View>
            {sel && NAME_STYLES[sel].tier === tier ? (
              <View style={{ gap: 10, padding: 12, borderWidth: 1, borderColor: TIER_TONE[tier], backgroundColor: "rgba(0,0,0,0.4)" }}>
                <View style={{ minHeight: 130, alignItems: "center", justifyContent: "center", paddingVertical: 26 }}>
                  <NameText key={sel} effect={sel} live box={{ alignSelf: "center" }}
                    style={{ fontFamily: font.displayHeavy, fontSize: 30, letterSpacing: 3, color: color.hi, textAlign: "center" }}>{name}</NameText>
                </View>
                {nameMoves(sel) ? <Text style={{ textAlign: "center", fontFamily: font.bodyBold, fontSize: 12, color: TIER_TONE[tier] }}>{t.nameShop.tryTap}</Text> : null}
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{NAME_STYLES[sel].name}</Text>
                {t.nameShop.blurbs[sel] ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.nameShop.blurbs[sel]}</Text> : null}
                <SysButton
                  label={current === sel ? t.shop.wearing : ownedOf(sel) ? t.shop.wear : fill(t.shop.buyFor, { n: namePrice(sel) })}
                  disabled={busy || current === sel || (!ownedOf(sel) && coins < namePrice(sel))}
                  onPress={() => onPick(sel, ownedOf(sel))} />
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
