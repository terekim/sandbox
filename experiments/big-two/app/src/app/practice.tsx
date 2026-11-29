import { router } from "expo-router";
import { useEffect } from "react";
import { PRACTICE, leaveRoom, practice, useGame } from "../game";
import { Screen } from "../ui/Felt";
import { TableScreen } from "../ui/TableScreen";

// Home deals the practice table before pushing this screen, so it slides in already dealt.
export default function Practice() {
  const { view } = useGame();
  useEffect(() => { if (!view) practice(); return () => leaveRoom(PRACTICE); }, []);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return <Screen>{view && view.phase !== "waiting" ? <TableScreen onLeave={back} onNextGame={back} /> : null}</Screen>;
}
