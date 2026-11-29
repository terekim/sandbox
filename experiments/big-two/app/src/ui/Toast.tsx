import { StyleSheet, Text } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGame } from "../game";
import { C, F } from "../theme";

export function Toast() {
  const { toast } = useGame();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <Animated.View key={toast} entering={FadeInUp.duration(180)} exiting={FadeOutUp.duration(160)} pointerEvents="none" style={[styles.toast, { top: insets.top + 56 }]}>
      <Text style={styles.text}>{toast}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // a paper ticket from the same counter as the Pass stamp
  toast: { position: "absolute", alignSelf: "center", backgroundColor: C.card, borderRadius: 4, borderWidth: 1.5, borderColor: C.red, paddingHorizontal: 14, paddingVertical: 8,
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  text: { fontFamily: F.uiHeavy, fontSize: 14, color: C.black },
});
