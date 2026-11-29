import { router } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { practice, useGame } from "../game";
import { TableScreen } from "../ui/TableScreen";

export default function Practice() {
  const { view } = useGame();
  useEffect(() => { if (!view) practice(); }, []);
  if (!view || view.phase === "waiting") return <View style={{ flex: 1 }} />;
  return <TableScreen onLeave={() => router.replace("/")} onNextGame={() => router.replace("/")} />;
}
