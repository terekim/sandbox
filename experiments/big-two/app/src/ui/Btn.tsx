import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { C, F } from "../theme";

type Props = { label: string; onPress?: () => void; kind?: "gold" | "line" | "ghost"; disabled?: boolean; style?: ViewStyle; small?: boolean };

// Chunky pill: the gold one sits on a darker lip and presses down onto it.
export function Btn({ label, onPress, kind = "gold", disabled, style, small }: Props) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.wrap, style]} accessibilityRole="button" accessibilityState={{ disabled }}>
      {({ pressed }) => (
        <View style={[
          styles.btn, small && styles.small,
          kind === "gold" && (disabled ? styles.off : styles.gold),
          kind === "line" && styles.line,
          kind === "ghost" && styles.ghost,
          kind === "gold" && !disabled && { transform: [{ translateY: pressed ? 2 : 0 }], shadowOffset: { width: 0, height: pressed ? 2 : 4 } },
          kind !== "gold" && pressed && { opacity: 0.7 },
          disabled && kind !== "gold" && { opacity: 0.38 },
        ]}>
          <Text numberOfLines={1} style={[styles.text, kind === "gold" && !disabled && { color: C.goldInk }, kind === "ghost" && styles.ghostText]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch" },
  btn: { height: 52, borderRadius: 26, paddingHorizontal: 22, alignItems: "center", justifyContent: "center" },
  small: { height: 48, borderRadius: 24 },
  gold: { backgroundColor: C.gold, shadowColor: C.goldLo, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  off: { backgroundColor: "rgba(244,239,227,0.08)" },
  line: { borderWidth: 2, borderColor: C.line },
  ghost: { height: 44 },
  text: { fontFamily: F.uiHeavy, fontSize: 17, color: C.ink },
  ghostText: { fontFamily: F.uiBold, fontSize: 15, color: C.muted },
});
