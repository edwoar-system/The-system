// The link a friend gets (WhatsApp, iMessage…) to answer an unlock request: /ok/<id>. No login needed.
import { useLocalSearchParams } from "expo-router";
import { AnswerPage } from "../../components/FriendAsk";

export default function AnswerUnlock() {
  const { id } = useLocalSearchParams();
  return <AnswerPage id={typeof id === "string" ? id : null} />;
}
