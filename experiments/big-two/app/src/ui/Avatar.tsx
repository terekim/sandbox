import { StyleSheet, Text, View } from "react-native";
import { C, F, colorOf } from "../theme";

export function Avatar({ name, size = 38, turn, dim }: { name: string; size?: number; turn?: boolean; dim?: boolean }) {
  return (
    <View style={[styles.ring, { width: size + 10, height: size + 10, borderRadius: (size + 10) / 2, borderColor: turn ? C.gold : "transparent" }]}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colorOf(name), alignItems: "center", justifyContent: "center", opacity: dim ? 0.5 : 1 }}>
        <Text style={{ fontFamily: F.uiHeavy, fontSize: size * 0.42, color: "#1a1a1a" }}>{(name[0] || "?").toUpperCase()}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ ring: { borderWidth: 2.5, alignItems: "center", justifyContent: "center" } });
