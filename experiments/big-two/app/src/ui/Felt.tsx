import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { C } from "../theme";

// many faint circles stacked make a soft pool of light without a radial gradient
const RINGS = [1.25, 1.1, 0.97, 0.85, 0.74, 0.64, 0.55, 0.47];

// terrazzo flecks, the same everywhere (a fixed seed), so the table never shifts between screens
const FLECKS = (() => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tones = ["#fbf6ea", "#0c2f28", "#e9c98d"];
  return Array.from({ length: 140 }, () => ({ x: r(), y: r(), d: 1.5 + r() * 2.5, c: tones[Math.floor(r() * 3)], o: 0.12 + r() * 0.16 }));
})();

// The table: tea green melamine with a soft pool of light and terrazzo flecks.
export function Felt() {
  const { width, height } = useWindowDimensions();
  const d = Math.max(width, height) * 1.1;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[C.felt, C.felt, C.feltLo]} style={StyleSheet.absoluteFill} />
      {RINGS.map(k => (
        <View key={k} style={{ position: "absolute", width: d * k, height: d * k, borderRadius: (d * k) / 2, left: (width - d * k) / 2, top: height * 0.38 - (d * k) / 2, backgroundColor: C.feltHi, opacity: 0.1 }} />
      ))}
      {FLECKS.map((f, i) => (
        <View key={i} style={{ position: "absolute", left: f.x * width, top: f.y * height, width: f.d, height: f.d, borderRadius: f.d / 2, backgroundColor: f.c, opacity: f.o }} />
      ))}
    </View>
  );
}

// A screen on the felt. Every screen brings its own table, so a push slides one solid screen over another.
export function Screen({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.felt }}>
      <Felt />
      {children}
    </View>
  );
}
