import { Text, View } from "react-native";
import { C, F } from "../theme";
import { Da } from "./Mark";

// The lockup: the mark on a red sign tile, then BIG TWO in Black Han Sans. `size` is the tile's height.
export function Sign({ size = 40, word = true }: { size?: number; word?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: size * 0.26 }}>
      <View style={{ width: size, height: size, backgroundColor: C.red, borderRadius: size * 0.17, alignItems: "center", justifyContent: "center" }}>
        <Da size={size * 0.74} color={C.card} />
      </View>
      {word && <Text style={{ fontFamily: F.sign, fontSize: size * 0.76, lineHeight: size * 0.9, color: C.ink, letterSpacing: size * 0.01 }}>BIG TWO</Text>}
    </View>
  );
}
