import { BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque";
import { Fraunces_600SemiBold, Fraunces_800ExtraBold } from "@expo-google-fonts/fraunces";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { loadMe } from "../game";
import { C } from "../theme";
import { Felt } from "../ui/Felt";
import { Toast } from "../ui/Toast";

const THEME = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.felt, card: C.felt } };

const SHEET = { presentation: "formSheet", sheetGrabberVisible: true, sheetCornerRadius: 28, contentStyle: { backgroundColor: C.sheet } } as const;

export default function Layout() {
  const [fonts] = useFonts({ BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Fraunces_600SemiBold, Fraunces_800ExtraBold });
  const [ready, setReady] = useState(false);
  useEffect(() => { loadMe().then(() => setReady(true)); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.felt }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {fonts && ready ? (
          <ThemeProvider value={THEME}>
            <Stack screenOptions={{ headerShown: false, animation: "default", contentStyle: { backgroundColor: C.felt } }}>
              {/* no swipe back out of a game by accident: the table has its own Leave */}
              <Stack.Screen name="practice" options={{ gestureEnabled: false }} />
              <Stack.Screen name="room/[code]" options={{ gestureEnabled: false }} />
              {/* real iOS and Android sheets: grabber, drag to dismiss, sized to what's in them */}
              <Stack.Screen name="sheet/game" options={{ ...SHEET, sheetAllowedDetents: "fitToContents" }} />
              <Stack.Screen name="sheet/rules" options={{ ...SHEET, sheetAllowedDetents: [0.75, 1] }} />
            </Stack>
          </ThemeProvider>
        ) : <Felt />}
        <Toast />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
