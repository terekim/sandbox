import { BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque";
import { BigShouldersDisplay_900Black } from "@expo-google-fonts/big-shoulders-display";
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

export default function Layout() {
  const [fonts] = useFonts({ BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Fraunces_600SemiBold, Fraunces_800ExtraBold, BigShouldersDisplay_900Black });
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
            </Stack>
          </ThemeProvider>
        ) : <Felt />}
        <Toast />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
