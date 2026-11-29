import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { join, quickRoom, toast, useGame } from "../../game";
import { C } from "../../theme";
import { TableScreen } from "../../ui/TableScreen";
import { WaitScreen } from "../../ui/WaitScreen";

const WEB = "https://terekim.github.io/sandbox/experiments/big-two/";

// A room by its code. Opening bigtwo://room/ABCD (or the invite link) lands here too.
export default function Room() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const room = String(code || "").toUpperCase();
  const { view } = useGame();
  useEffect(() => { if (room) join(room); }, [room]);

  const home = () => router.replace("/");
  const nextGame = async () => {
    try { router.replace(`/room/${await quickRoom()}`); }
    catch { toast("Couldn't reach the lobby"); home(); }
  };

  if (!view || view.code !== room) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.gold} /></View>;
  }
  if (view.phase === "waiting") return <WaitScreen onLeave={home} inviteUrl={c => `${WEB}?room=${c}`} />;
  return <TableScreen onLeave={home} onNextGame={nextGame} />;
}
