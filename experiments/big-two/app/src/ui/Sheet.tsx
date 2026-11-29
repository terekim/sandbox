import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "../theme";

// The inside of a native sheet (the sheet itself, grabber and drag to dismiss, comes from iOS and Android).
export function SheetBody({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.body, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>{children}</View>;
}
export const SheetTitle = ({ children }: { children: ReactNode }) => <Text style={styles.title}>{children}</Text>;
export const SheetText = ({ children }: { children: ReactNode }) => <Text style={styles.text}>{children}</Text>;

export const sheetColor = C.sheet;

const styles = StyleSheet.create({
  body: { paddingTop: 28, paddingHorizontal: 20, gap: 12, backgroundColor: C.sheet },
  title: { fontFamily: F.faceHeavy, fontSize: 30, color: C.ink },
  text: { fontFamily: F.ui, fontSize: 15, lineHeight: 21, color: C.muted },
});
