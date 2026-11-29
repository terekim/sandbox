import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { join, leaveRoom, quickRoom, toast, useGame } from "../../game";
import { C } from "../../theme";
import { Screen } from "../../ui/Felt";
import { TableScreen } from "../../ui/TableScreen";
import { WaitScreen } from "../../ui/WaitScreen";

const WEB = "https://terekim.github.io/sandbox/experiments/big-two/";

// A room by its code. Opening bigtwo://room/ABCD (or the invite link) lands here too.
export default function Room() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const room = String(code || "").toUpperCase();
  const { view } = useGame();
  useEffect(() => { if (room) join(room); return () => leaveRoom(room); }, [room]);

  const home = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const nextGame = async () => {
    try { router.replace(`/room/${await quickRoom()}`); }
    catch { toast("Couldn't reach the lobby"); home(); }
  };

  let body;
  if (!view || view.code !== room) body = <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.gold} /></View>;
  else if (view.phase === "waiting") body = <WaitScreen onLeave={home} inviteUrl={c => `${WEB}?room=${c}`} />;
  else body = <TableScreen onLeave={home} onNextGame={nextGame} />;
  return <Screen>{body}</Screen>;
}
