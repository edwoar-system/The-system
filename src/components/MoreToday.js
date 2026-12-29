// Quests → "More for today": the cards you don't need but might like (a question, a nudge, your active days). Closed
// it's one line; it stays the way you left it, on this phone.
import { useEffect, useState } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Fold, { FoldList } from "./Fold";
import { t } from "../i18n";

const KEY = "quests:more";
let remembered = null; // so it doesn't jump open a moment after the page does

// fold: false while a new player has none of the usual cards yet, so an open line can't be empty.
export default function MoreToday({ fold = true, children }) {
  const [open, setOpen] = useState(remembered ?? false);
  useEffect(() => {
    if (remembered !== null) return undefined;
    let live = true;
    AsyncStorage.getItem(KEY).then((v) => { remembered = v === "1"; if (live) setOpen(remembered); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const toggle = () => setOpen((x) => { remembered = !x; AsyncStorage.setItem(KEY, x ? "0" : "1").catch(() => {}); return !x; });
  if (!fold) return <View style={{ marginTop: 10, marginHorizontal: 14, gap: 10 }}>{children}</View>;
  return (
    <FoldList style={{ marginTop: 14, marginHorizontal: 14 }}>
      <Fold title={t.board.moreToday} value={open ? null : t.board.moreTodaySub} open={open} onToggle={toggle}><View style={{ gap: 10, paddingTop: 4 }}>{children}</View></Fold>
    </FoldList>
  );
}
