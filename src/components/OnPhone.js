// Settings › Your iPhone (idea 5): what The System does outside the app. The Live Activity (Lock Screen + Dynamic
// Island), the app icon in your skin, the red number on the icon, widgets and controls, and the wallpaper maker.
// Parts that need the next build say so instead of showing switches that do nothing.
import { useEffect, useState } from "react";
import { Platform, Pressable, Switch, Text, View } from "react-native";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { SysButton } from "./sys";
import { useTrack } from "./saved";
import { LIVE_KINDS, iconChoices, liveOn } from "../game/phone";
import { SKINS } from "../game/shop";
import { appIconsAvailable, liveAvailable } from "../lib/systemNative";
import { setBadgeOn, setIconPick, setLiveOn } from "../lib/phone";
import { askNotifyPermission, notifyPermission, notifySupported } from "../lib/notify";
import Wallpaper from "./Wallpaper";

function Head({ title, sub }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 3, marginTop: 6 }}>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.accent }}>{title}</Text>
      {sub ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{sub}</Text> : null}
    </View>
  );
}
function Note({ children, tone }) {
  const { color, font } = useTheme();
  return <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: tone ?? color.muted }}>{children}</Text>;
}
function Toggle({ label, sub, value, onChange }) {
  const { color, font } = useTheme();
  return (
    <View style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderTopColor: color.line, paddingVertical: 6 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{sub}</Text> : null}
      </View>
      <Switch accessibilityLabel={label} value={!!value} onValueChange={onChange}
        trackColor={{ false: "#1A2440", true: color.blue }} thumbColor="#EAF4FF" ios_backgroundColor="#1A2440" />
    </View>
  );
}

export default function OnPhone({ user, player }) {
  const { color, font } = useTheme();
  const track = useTrack();
  const [wallOpen, setWallOpen] = useState(false);
  const [perm, setPerm] = useState(null);
  useEffect(() => {
    let alive = true;
    if (notifySupported) notifyPermission().then((p) => { if (alive) setPerm(p); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const ios = Platform.OS === "ios";
  const live = liveAvailable();
  const icons = appIconsAvailable();
  const pick = player?.onPhone?.icon ?? "classic";
  const badge = !!player?.onPhone?.badge;
  const save = (p) => (track ? track(p) : p).catch(() => {});

  async function badgeSwitch(v) {
    save(setBadgeOn(user.uid, v));
    if (v && perm === "undetermined") setPerm(await askNotifyPermission());
  }

  return (
    <View style={{ gap: 10 }}>
      {/* The Live Activity: which things may show on the Lock Screen and in the Dynamic Island. */}
      <Head title={t.phone.live.title} sub={t.phone.live.sub} />
      {live ? LIVE_KINDS.map((k) => (
        <Toggle key={k} label={t.phone.live.kinds[k][0]} sub={t.phone.live.kinds[k][1]} value={liveOn(player, k)} onChange={(v) => save(setLiveOn(user.uid, k, v))} />
      )) : <Note>{ios ? t.phone.nextBuild : t.phone.webOnly}</Note>}

      {/* The app icon in your skin. */}
      <Head title={t.phone.icon.title} sub={t.phone.icon.sub} />
      {icons ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {[["classic", t.phone.icon.classic], ["match", t.phone.icon.match], ...iconChoices(player).filter((id) => id !== "system").map((id) => [id, SKINS[id].name])].map(([id, label]) => {
              const on = pick === id;
              return (
                <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => (on ? null : save(setIconPick(user.uid, id)))}
                  style={{ minHeight: 42, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : "rgba(159,203,255,0.24)", backgroundColor: on ? "rgba(159,203,255,0.16)" : "transparent" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Note>{t.phone.icon.note}</Note>
        </View>
      ) : <Note>{ios ? t.phone.nextBuild : t.phone.webOnly}</Note>}

      {/* The red number: main quests still open today (works now, on the iPhone). */}
      <Head title={t.phone.badge.title} />
      {notifySupported ? (
        <View style={{ gap: 6 }}>
          <Toggle label={t.phone.badge.label} sub={t.phone.badge.sub} value={badge} onChange={badgeSwitch} />
          {badge && perm === "denied" ? <Note tone={color.dangerSoft}>{t.phone.badge.denied}</Note> : null}
          {badge && perm === "undetermined" ? <SysButton label={t.phone.badge.ask} onPress={async () => setPerm(await askNotifyPermission())} /> : null}
        </View>
      ) : <Note>{t.phone.webOnly}</Note>}

      {/* Widgets and controls: where to find them. */}
      <Head title={t.phone.widgets.title} />
      <Note>{t.phone.widgets.home}</Note>
      <Note>{t.phone.widgets.lock}</Note>
      <Note>{t.phone.widgets.controls}</Note>
      <Note tone={live ? color.muted : color.accent}>{live ? t.phone.widgets.buttons : t.phone.widgets.nextBuild}</Note>

      {/* The Lock Screen wallpaper: works now (iPhone: Save Image; website: a download). */}
      <Head title={t.phone.wall.title} sub={t.phone.wall.sub} />
      <SysButton label={t.phone.wall.open} onPress={() => setWallOpen(true)} />
      {wallOpen ? <Wallpaper player={player} onClose={() => setWallOpen(false)} /> : null}
    </View>
  );
}
