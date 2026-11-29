import { Stack } from "expo-router";
import { useEffect, useRef } from "react";
import { dismissSheet, useGame } from "../../game";
import { FinishedContent, ResultContent } from "../../ui/Sheets";

// One native sheet over the table. It shows "you finished" while the others play on and turns into the results
// when the round ends, so it never closes and reopens in between. The table opens and closes it.
export default function GameSheet() {
  const s = useGame().view;
  const showing = useRef<{ kind: "finished" | "result"; round: number } | null>(null);
  const over = !!s && s.phase === "over" && !!s.result;
  const finished = !!s && s.phase === "playing" && s.order.includes(s.you);
  if (s && (over || finished)) showing.current = { kind: over ? "result" : "finished", round: s.round };

  // however it closes (a swipe, a button, the next round), remember what was up so it stays away for that round
  useEffect(() => () => { const v = showing.current; if (v) dismissSheet(v.kind, v.round); }, []);

  if (!s) return null;
  // public results wait for a choice: Next game or Home
  const locked = over && s.mode === "public";
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !locked }} />
      {over ? <ResultContent s={s} /> : finished ? <FinishedContent s={s} /> : null}
    </>
  );
}
