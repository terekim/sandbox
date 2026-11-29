import { BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque";
import { Fraunces_600SemiBold, Fraunces_800ExtraBold } from "@expo-google-fonts/fraunces";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { loadMe } from "../game";
import { C } from "../theme";
import { Felt } from "../ui/Felt";
import { Toast } from "../ui/Toast";

// navigation paints nothing of its own, so the felt shows through every screen
const THEME = { ...DarkTheme, colors: { ...DarkTheme.colors, background: "transparent", card: "transparent" } };

export default function Layout() {
  const [fonts] = useFonts({ BricolageGrotesque_500Medium, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Fraunces_600SemiBold, Fraunces_800ExtraBold });
  const [ready, setReady] = useState(false);
  useEffect(() => { loadMe().then(() => setReady(true)); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.felt }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Felt />
        {fonts && ready ? (
          <ThemeProvider value={THEME}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" }, animation: "fade" }} />
          </ThemeProvider>
        ) : <View style={{ flex: 1 }} />}
        <Toast />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
