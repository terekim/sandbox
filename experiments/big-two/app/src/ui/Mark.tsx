import { useId } from "react";
import Svg, { ClipPath, Defs, G, Path, Rect } from "react-native-svg";

// The Big Two mark: 大 ("big") in the heavy, flat cut language of Black Han Sans, drawn on a 100 grid.
// Written like the character: the bar; one left stroke from the top, through the bar, sweeping to the lower left;
// the right stroke leaving it just under the bar. Square ends; the legs run past the baseline and are clipped
// flat at 94, so they stop level like the letters. Kept identical to hanmark.html ("Han Sweep").
export const MARK = "M6 38 H94 M50 5 V40 C50 64 36 84 10 104 M50 49 C57 69 70 87 92 104";

export function Da({ size, color }: { size: number; color: string }) {
  const id = "da" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={id}><Rect x={0} y={0} width={100} height={94} /></ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Path d={MARK} fill="none" stroke={color} strokeWidth={19} strokeLinecap="butt" strokeLinejoin="miter" />
      </G>
    </Svg>
  );
}
