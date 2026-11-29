import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { C } from "../theme";

// many faint circles stacked make a soft pool of light without a radial gradient
const RINGS = [1.25, 1.1, 0.97, 0.85, 0.74, 0.64, 0.55, 0.47];

// The table: dark green with a soft pool of light in the middle.
export function Felt() {
  const { width, height } = useWindowDimensions();
  const d = Math.max(width, height) * 1.1;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[C.felt, C.felt, C.feltLo]} style={StyleSheet.absoluteFill} />
      {RINGS.map(k => (
        <View key={k} style={{ position: "absolute", width: d * k, height: d * k, borderRadius: (d * k) / 2, left: (width - d * k) / 2, top: height * 0.38 - (d * k) / 2, backgroundColor: C.feltHi, opacity: 0.1 }} />
      ))}
    </View>
  );
}
