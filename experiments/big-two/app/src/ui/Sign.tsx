import { Text, View } from "react-native";
import { C, F } from "../theme";
import { Da } from "./Mark";

// The lockup: the mark on a red sign tile, then BIG TWO in Black Han Sans. `size` is the tile's height.
// The capitals stand exactly as tall as the figure in the tile (0.66 of it). Black Han's capitals are 0.75 of the
// font size and sit 0.085em above the middle of the line, so the word is set at 0.88 of the tile and dropped
// 0.085em to center the capitals themselves; it starts 0.06em left to cancel the B's side bearing. Gap: 0.3.
const CAPS = 0.66, CAP_RATIO = 0.75, RISE = 0.085, BEARING = 0.06;
export function Sign({ size = 40, word = true }: { size?: number; word?: boolean }) {
  const fs = (size * CAPS) / CAP_RATIO;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: size * 0.3 }}>
      <View style={{ width: size, height: size, backgroundColor: C.red, borderRadius: size * 0.17, alignItems: "center", justifyContent: "center" }}>
        <Da size={size * 0.74} color={C.card} />
      </View>
      {word && (
        <Text style={{ fontFamily: F.sign, fontSize: fs, lineHeight: fs, color: C.ink, includeFontPadding: false, marginLeft: -fs * BEARING, transform: [{ translateY: fs * RISE }] }}>
          BIG TWO
        </Text>
      )}
    </View>
  );
}
