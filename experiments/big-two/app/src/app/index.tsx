import { router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SERVER, me, newRoom, onlineCount, practice, quickRoom, setName, toast } from "../game";
import { C, F } from "../theme";
import { Btn } from "../ui/Btn";
import { CardBack, CardFace } from "../ui/CardView";
import { Sign } from "../ui/Sign";
import { Screen } from "../ui/Felt";

export default function Home() {
  const [name, setNameText] = useState(me.name);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const online = !!SERVER;
  // how many people are playing, under the buttons
  const [playing, setPlaying] = useState(0);
  useEffect(() => {
    if (!online) return;
    const check = () => onlineCount().then(setPlaying).catch(() => {});
    check();
    const t = setInterval(check, 20000);
    return () => clearInterval(t);
  }, [online]);
  const saveName = () => setName(name || "Player");

  const go = async (get: () => Promise<string>, fail: string) => {
    saveName(); setBusy(true);
    try { const c = await get(); router.push(`/room/${c}`); } catch { toast(fail); }
    setBusy(false);
  };

  return (
    <Screen>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.wrap}>
      <View style={styles.fan}>
        {/* three of the red backs, the 2♠ turned up on top */}
        {[0, 1, 2, 51].map((c, i) => (
          <Animated.View key={i} entering={FadeInDown.delay(i * 60).duration(260)} style={{ position: "absolute", left: 76, top: 18, transform: [{ rotate: `${(i - 1.5) * 14}deg` }], transformOrigin: "50% 120%" }}>
            {i < 3 ? <CardBack w={64} /> : <CardFace c={c} w={64} />}
          </Animated.View>
        ))}
      </View>
      <View style={{ alignItems: "center", marginBottom: 2 }}><Sign size={50} /></View>
      <Text style={styles.sub}>Get rid of your cards first.</Text>
      <TextInput value={name} onChangeText={setNameText} onBlur={saveName} placeholder="Your name" placeholderTextColor={C.muted} maxLength={14} style={styles.field} autoCorrect={false} />
      <Btn label="Play online" disabled={!online || busy} onPress={() => go(quickRoom, "Couldn't reach the lobby")} />
      <Btn kind="line" label="Play with friends" disabled={!online || busy} onPress={() => go(newRoom, "Couldn't make a room")} />
      <View style={styles.row}>
        <TextInput value={code} onChangeText={t => setCode(t.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} placeholder="CODE" placeholderTextColor={C.muted}
          autoCapitalize="characters" autoCorrect={false} editable={online} style={[styles.field, styles.code]} />
        <Btn kind="line" label="Join" disabled={!online || code.length !== 4} style={{ alignSelf: "auto", width: 96 }}
          onPress={() => { saveName(); router.push(`/room/${code}`); }} />
      </View>
      <Btn kind="ghost" label="Practice with bots" onPress={() => { saveName(); practice(); router.push("/practice"); }} />
      <Text style={styles.note}>{!online ? "Online rooms aren't switched on yet. Practice works." : playing > 0 ? `${playing} playing now` : ""}</Text>
    </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24, justifyContent: "center", gap: 14 },
  fan: { height: 150, width: 220, alignSelf: "center", marginBottom: 6 },
  sub: { fontFamily: F.ui, fontSize: 16, color: C.muted, textAlign: "center", marginBottom: 12 },
  field: { height: 52, borderRadius: 16, borderWidth: 2, borderColor: C.line, backgroundColor: "rgba(0,0,0,0.18)", color: C.ink, fontFamily: F.uiBold, fontSize: 17, paddingHorizontal: 18 },
  row: { flexDirection: "row", gap: 10 },
  code: { flex: 1, minWidth: 0, textAlign: "center", letterSpacing: 4 },
  note: { fontFamily: F.ui, fontSize: 13, color: C.muted, textAlign: "center", minHeight: 18 },
});
