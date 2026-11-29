import Svg, { Path } from "react-native-svg";

// The Big Two mark: 大 ("big") drawn as our own symbol on a 100 grid, a little figure with arms spread wide,
// which is what the character first pictured. Even strokes, round ends. Kept identical to symbol.html.
export const MARK = "M13 37 H87 M50 11 V44 M50 42 C45 63 33 79 18 89 M50 42 C55 63 67 79 82 89";

export function Da({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={MARK} fill="none" stroke={color} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
