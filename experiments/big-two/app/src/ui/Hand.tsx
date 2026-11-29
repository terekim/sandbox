import { useEffect, useRef } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { C } from "../theme";
import { CardFace } from "./CardView";

export const handLayout = (width: number) => {
  const w = width - 24;
  const cw = Math.max(44, Math.min(72, Math.floor(w / 6.1)));
  return { w, cw };
};

type Props = { cards: number[]; selected: Set<number>; onToggle: (c: number, on: boolean) => void; width: number; enabled: boolean };

// Your cards in one overlapping row. Tap a card to pick it; slide a finger across to pick several.
export function Hand({ cards, selected, onToggle, width, enabled }: Props) {
  const { w, cw } = handLayout(width);
  const n = cards.length;
  const step = n > 1 ? Math.min(cw * 0.92, (w - cw) / (n - 1)) : 0;
  const start = (w - (cw + step * Math.max(0, n - 1))) / 2;
  const drag = useRef<{ on: boolean; seen: Set<number> } | null>(null);
  const latest = useRef({ cards, selected, step, start, cw, onToggle });
  latest.current = { cards, selected, step, start, cw, onToggle };

  // the top card under a finger: cards overlap left to right, so search from the right
  const cardAt = (x: number) => {
    const { cards, step, start, cw } = latest.current;
    for (let i = cards.length - 1; i >= 0; i--) {
      const left = start + i * step;
      if (x >= left && x < left + cw) return cards[i];
    }
    return null;
  };

  const pan = usePanGesture({
    enabled,
    minDistance: 0,
    runOnJS: true,
    onBegin: e => {
      const c = cardAt(e.x);
      if (c === null) return;
      const on = !latest.current.selected.has(c);
      drag.current = { on, seen: new Set([c]) };
      latest.current.onToggle(c, on);
    },
    onUpdate: e => {
      const d = drag.current;
      const c = cardAt(e.x);
      if (!d || c === null || d.seen.has(c)) return;
      d.seen.add(c);
      latest.current.onToggle(c, d.on);
    },
    onFinalize: () => { drag.current = null; },
  });

  return (
    <GestureDetector gesture={pan}>
      <View testID="hand" style={{ height: cw * 1.42 + 30, marginHorizontal: 12, width: w }}>
        {cards.map((c, i) => (
          <HandCard key={c} c={c} cw={cw} left={start + i * step} up={selected.has(c)} dim={selected.size > 0 && !selected.has(c)} />
        ))}
      </View>
    </GestureDetector>
  );
}

// later cards draw over earlier ones by order alone, raised or not
function HandCard({ c, cw, left, up, dim }: { c: number; cw: number; left: number; up: boolean; dim: boolean }) {
  const x = useSharedValue(left);
  const y = useSharedValue(0);
  useEffect(() => { x.value = withTiming(left, { duration: 220, easing: Easing.out(Easing.cubic) }); }, [left]);
  useEffect(() => { y.value = withTiming(up ? -18 : 0, { duration: 140, easing: Easing.out(Easing.cubic) }); }, [up]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <Animated.View style={[{ position: "absolute", bottom: 4, left: 0 }, style]} pointerEvents="none">
      <View style={up ? { borderRadius: cw * 0.12 + 2, borderWidth: 2.5, borderColor: C.gold, margin: -2.5 } : null}>
        <CardFace c={c} w={cw} />
      </View>
      {dim && <View style={{ position: "absolute", left: 0, top: 0, width: cw, height: cw * 1.42, borderRadius: cw * 0.12, backgroundColor: "rgba(0,0,0,0.07)" }} />}
    </Animated.View>
  );
}
