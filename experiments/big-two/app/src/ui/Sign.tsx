import { Text, View } from "react-native";
import { C, F } from "../theme";
import { Da } from "./Mark";

// The wordmark: 大 on a red sign tile, then BIG TWO in sign lettering.
export function Sign({ size = 40, word = true }: { size?: number; word?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: size * 0.4 }}>
      <View style={{ backgroundColor: C.red, borderRadius: size * 0.16, padding: size * 0.16 }}>
        <Da size={size} color={C.card} />
      </View>
      {word && <Text style={{ fontFamily: F.sign, fontSize: size * 1.08, lineHeight: size * 1.2, letterSpacing: size * 0.05, color: C.ink }}>BIG TWO</Text>}
    </View>
  );
}
