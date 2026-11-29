import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "../theme";

// A panel that slides up from the bottom over a dimmed table.
export function Sheet({ open, onClose, children }: { open: boolean; onClose?: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  if (!open) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} style={[StyleSheet.absoluteFill, styles.dim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View entering={SlideInDown.duration(260).easing(Easing.out(Easing.cubic))} exiting={SlideOutDown.duration(180)} style={[styles.panel, { paddingBottom: insets.bottom + 20 }]}>
        {children}
      </Animated.View>
    </View>
  );
}

export const SheetTitle = ({ children }: { children: ReactNode }) => <Text style={styles.title}>{children}</Text>;
export const SheetText = ({ children }: { children: ReactNode }) => <Text style={styles.text}>{children}</Text>;

const styles = StyleSheet.create({
  dim: { backgroundColor: "rgba(4,18,14,0.72)" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 22, paddingHorizontal: 20, gap: 12 },
  title: { fontFamily: F.sign, fontSize: 30, lineHeight: 36, letterSpacing: 0.3, color: C.ink }, // the round's big moments are sign lettering
  text: { fontFamily: F.ui, fontSize: 15, lineHeight: 21, color: C.muted },
});
