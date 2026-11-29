import Svg, { G, Path } from "react-native-svg";
import { View } from "react-native";
import { C } from "../theme";
import { Da } from "./Mark";

// BIG TWO drawn with the figure's pen: the same stroke weight and round ends, so the mark and the name are one
// drawing. Cap height 100, stroke 20, letters and gaps in the same units. Kept identical to wordmark.html.
const LETTERS: [number, string][] = [
  [72, "M10 10 V90 M10 10 H38 C63 10 63 50 38 50 H10 M10 50 H42 C69 50 69 90 42 90 H10"], // B
  [20, "M10 10 V90"], // I
  [100, "M78.3 21.7 A40 40 0 1 0 89.4 56.9 H58"], // G
  [18, ""], // space
  [80, "M10 10 H70 M40 10 V90"], // T
  [104, "M10 10 L29 90 L52 30 L75 90 L94 10"], // W
  [100, "M50 10 A40 40 0 1 1 49.9 10 Z"], // O
];
const GAP = 16;
const PLACED = (() => { let x = 0; return LETTERS.map(([w, d], i) => { const at = x; x += w + (i < LETTERS.length - 1 ? GAP : 0); return { d, at }; }); })();
const WIDTH = LETTERS.reduce((n, [w]) => n + w, 0) + GAP * (LETTERS.length - 1);

export function Word({ height, color = C.ink }: { height: number; color?: string }) {
  return (
    <Svg width={(height * (WIDTH + 4)) / 104} height={height} viewBox={`-2 -2 ${WIDTH + 4} 104`}>
      <G fill="none" stroke={color} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round">
        {PLACED.filter(p => p.d).map((p, i) => <Path key={i} d={p.d} transform={`translate(${p.at} 0)`} />)}
      </G>
    </Svg>
  );
}

// The lockup: the figure on a red sign tile, then BIG TWO. `size` is the tile's height.
export function Sign({ size = 40, word = true }: { size?: number; word?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: size * 0.34 }}>
      <View style={{ width: size, height: size, backgroundColor: C.red, borderRadius: size * 0.2, alignItems: "center", justifyContent: "center" }}>
        <Da size={size * 0.78} color={C.card} />
      </View>
      {word && <Word height={size * 0.58} />}
    </View>
  );
}
