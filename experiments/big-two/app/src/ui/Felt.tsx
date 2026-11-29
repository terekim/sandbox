import { useId, type ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { C } from "../theme";

// terrazzo flecks, the same everywhere (a fixed seed), so the table never shifts between screens
const FLECKS = (() => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tones = ["#fbf6ea", "#0c2f28", "#e9c98d"];
  return Array.from({ length: 140 }, () => ({ x: r(), y: r(), d: 1.5 + r() * 2.5, c: tones[Math.floor(r() * 3)], o: 0.12 + r() * 0.16 }));
})();

// The table: tea green melamine, one smooth pool of light about 38% down, and terrazzo flecks. One SVG, so it's cheap.
export function Felt() {
  const { width, height } = useWindowDimensions();
  const id = "felt" + useId().replace(/[^a-zA-Z0-9]/g, ""); // one per screen: screens stack during a push
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height}>
        <Defs>
          {/* sized to the table (the default units), so it works the same on iOS, Android and web */}
          <RadialGradient id={id} cx="0.5" cy="0.38" r="0.75" fx="0.5" fy="0.38">
            <Stop offset="0" stopColor={C.feltHi} />
            <Stop offset="0.62" stopColor={C.felt} />
            <Stop offset="1" stopColor={C.feltLo} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#${id})`} />
        {FLECKS.map((f, i) => <Circle key={i} cx={f.x * width} cy={f.y * height} r={f.d / 2} fill={f.c} fillOpacity={f.o} />)}
      </Svg>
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
