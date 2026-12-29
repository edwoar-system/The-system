// Settings → Reset: one line per part, each with what goes and what stays (components/StartOver.js).
import { useState } from "react";
import { Text } from "react-native";
import Fold, { FoldList } from "./Fold";
import StartOver from "./StartOver";
import { SysButton } from "./sys";
import { openBlocking } from "../lib/blocking";
import { resetLook, resetNotify, resetRooms } from "../lib/resets";
import { isHard } from "../game/hard";
import { t } from "../i18n";
import { useTheme } from "../theme";

export default function Resets({ user, player }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null);
  const w = t.resets;
  const row = (id, children) => (
    <Fold title={w[id].title} value={w[id].line} open={open === id} onToggle={() => setOpen(open === id ? null : id)}>{children}</Fold>
  );
  const reset = (id, onReset, stop = null) => <StartOver goes={w[id].goes} stays={w[id].stays} button={w.button} done={w[id].done} stop={stop} onReset={onReset} />;
  return (
    <FoldList>
      {row("blocking", (
        <>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{w.blocking.text}</Text>
          <SysButton label={w.blocking.open} tone={color.line} onPress={() => openBlocking("reset")} />
        </>
      ))}
      {row("look", reset("look", () => resetLook(user.uid)))}
      {row("learn", reset("learn", resetRooms))}
      {row("notify", reset("notify", () => resetNotify(user.uid), isHard(player) ? w.notify.hard : null))}
    </FoldList>
  );
}
