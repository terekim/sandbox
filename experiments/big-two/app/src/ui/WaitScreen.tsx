import { useEffect, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { now, send, toast, useGame, type View as GameView } from "../game";
import { C, F } from "../theme";
import { Avatar } from "./Avatar";
import { Btn } from "./Btn";

const POINTS: Record<number, string> = { 4: "1st +3, 2nd +1, 3rd −1, last −3", 3: "1st +2, 2nd 0, last −2", 2: "Winner +1, loser −1" };
const ruleNote = (rule: "last" | "first", size: number) => rule === "last"
  ? `Play on until one person is left holding cards. ${POINTS[size] || POINTS[4]}.`
  : "The round ends when someone goes out. Everyone else pays for the cards they hold.";

// Before the deal: who's here, the room code to share, and (for the host) the rules and Start.
export function WaitScreen({ onLeave, inviteUrl }: { onLeave: () => void; inviteUrl: (code: string) => string }) {
  const s = useGame().view as GameView;
  const insets = useSafeAreaInsets();
  const pub = s.mode === "public";
  const host = s.you === 0;
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 500); return () => clearInterval(t); }, []);
  const left = s.startsAt ? Math.max(0, Math.ceil((s.startsAt - now()) / 1000)) : 0;
  const full = s.seats.every(Boolean);

  const share = () => Share.share({ message: `Big Two? Room ${s.code}\n${inviteUrl(s.code)}` }).catch(() => {});

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 16 }]} showsVerticalScrollIndicator={false}>
      {pub ? (
        <>
          <Text style={styles.label}>Public table</Text>
          <Text style={[styles.code, { fontSize: 40, letterSpacing: 0 }]}>Finding players</Text>
        </>
      ) : (
        <>
          <Text style={styles.label}>Room code</Text>
          <Text style={styles.code} selectable>{s.code}</Text>
        </>
      )}
      <View style={{ gap: 10 }}>
        {s.seats.map((p, i) => p ? (
          <Animated.View key={i + p.name} entering={FadeInDown.duration(220)} style={[styles.seat, styles.taken]}>
            <Avatar name={p.name} size={36} />
            <Text style={styles.seatName}>{p.name}</Text>
            {i === s.you && <Text style={styles.you}>You</Text>}
          </Animated.View>
        ) : (
          <View key={i} style={styles.seat}><Text style={styles.empty}>{pub ? "Waiting for someone…" : "Empty seat, a bot sits here"}</Text></View>
        ))}
      </View>

      {!pub && (
        <View style={styles.pick}>
          {[4, 3, 2].filter(n => host || n === s.size).map(n => (
            <Pressable key={n} onPress={() => {
              if (!host) return;
              if (s.seats.filter(Boolean).length > n) return toast("More people are here than that");
              send({ t: "seats", n });
            }} style={[styles.pickBtn, s.size === n && styles.pickOn]}>
              <Text style={[styles.pickText, s.size === n && { color: C.black }]}>{n} players</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={[styles.pick, (pub || !host) && { opacity: 0.9 }]}>
        {(["last", "first"] as const).filter(r => (!pub && host) || r === s.rule).map(r => (
          <Pressable key={r} onPress={() => host && !pub && send({ t: "rule", rule: r })} style={[styles.pickBtn, s.rule === r && styles.pickOn]}>
            <Text style={[styles.pickText, s.rule === r && { color: C.black }]}>{r === "last" ? "Play to the last" : "First out wins"}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.note}>{ruleNote(s.rule, s.size)}</Text>

      <Text style={styles.count}>
        {pub ? (s.startsAt ? `Starts in ${left}s. Bots fill any empty seats.` : "") : host ? "Share the code. Start when you're ready." : "Waiting for the host to start."}
      </Text>
      {(pub || host) && <Btn label={full ? "Start" : "Start, bots fill the rest"} onPress={() => send({ t: "start" })} />}
      {!pub && <Btn kind="line" label="Share invite" onPress={share} />}
      <Btn kind="ghost" label="Leave" onPress={onLeave} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: 24, gap: 12, justifyContent: "center" },
  label: { textAlign: "center", fontFamily: F.uiHeavy, fontSize: 14, letterSpacing: 2, color: C.muted, textTransform: "uppercase" },
  code: { textAlign: "center", fontFamily: F.faceHeavy, fontSize: 64, letterSpacing: 8, color: C.ink, marginBottom: 4 },
  seat: { height: 54, borderRadius: 18, borderWidth: 2, borderStyle: "dashed", borderColor: C.line, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10 },
  taken: { borderStyle: "solid", backgroundColor: "rgba(0,0,0,0.16)" },
  seatName: { fontFamily: F.uiBold, fontSize: 16, color: C.ink },
  you: { marginLeft: "auto", fontFamily: F.uiHeavy, fontSize: 13, color: C.gold, paddingRight: 6 },
  empty: { fontFamily: F.uiBold, fontSize: 15, color: C.muted, paddingLeft: 6 },
  pick: { flexDirection: "row", gap: 6, padding: 5, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.2)" },
  pickBtn: { flex: 1, height: 44, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  pickOn: { backgroundColor: C.ink },
  pickText: { fontFamily: F.uiHeavy, fontSize: 15, color: C.muted },
  note: { textAlign: "center", fontFamily: F.ui, fontSize: 13, lineHeight: 18, color: C.muted, marginTop: -6 },
  count: { textAlign: "center", fontFamily: F.uiBold, fontSize: 15, color: C.muted },
});
