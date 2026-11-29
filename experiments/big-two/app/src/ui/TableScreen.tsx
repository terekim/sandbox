import { useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RANKS, REACTIONS, classify, describe, legal, rank, suit } from "../../../engine.js";
import { buzz, now, send, toast, useGame, type View as GameView } from "../game";
import { C, F, PLACES, fmt, signCaps } from "../theme";
import { Avatar } from "./Avatar";
import { Btn } from "./Btn";
import { slotOf } from "../nav";
import { CardBack, CardFace, SUIT } from "./CardView";
import { Hand } from "./Hand";
import { Sign } from "./Sign";
import { FinishedSheet, ResultSheet, RulesSheet } from "./Sheets";

type Props = { onLeave: () => void };

// The table: three opponents around the felt, the last play in the middle, your hand at the bottom.
export function TableScreen({ onLeave }: Props) {
  const g = useGame();
  const s = g.view as GameView;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [sortBy, setSortBy] = useState<"rank" | "suit">("rank");
  const [emoji, setEmoji] = useState(false);
  const [meY, setMeY] = useState(0);
  const [rules, setRules] = useState(false);
  const [watching, setWatching] = useState(0); // the round in which you chose to watch the rest

  // drop picked cards you no longer hold
  useEffect(() => {
    setSelected(sel => { const keep = new Set([...sel].filter(c => s.hand.includes(c))); return keep.size === sel.size ? sel : keep; });
  }, [s.hand]);

  const hand = useMemo(() => {
    const h = [...s.hand];
    return sortBy === "suit" ? h.sort((a, b) => suit(a) - suit(b) || a - b) : h.sort((a, b) => a - b);
  }, [s.hand, sortBy]);

  const mine = s.phase === "playing" && s.turn === s.you;
  const cards = [...selected];
  const lead = s.lead && s.lead.seat !== s.you ? { combo: classify(s.lead.cards) } : null;
  const why = cards.length ? legal(cards, s.hand, lead, s.firstPlay ? s.firstCard : -1) : "";
  const combo = cards.length && !why ? classify(cards) : null;
  const myPlace = s.phase === "playing" ? s.order.indexOf(s.you) : -1;

  const toggle = (c: number, on: boolean) => {
    if (s.phase !== "playing") return;
    buzz.pick();
    setSelected(sel => { const n = new Set(sel); if (on) n.add(c); else n.delete(c); return n; });
  };
  const play = () => { if (!cards.length) return; buzz.play(); send({ t: "play", cards }); setSelected(new Set()); };
  const pass = () => { setSelected(new Set()); send({ t: "pass" }); };

  const askLeave = () => {
    const inPlay = s.phase === "playing" && myPlace < 0 && !!s.code; // practice leaves without asking
    const go = onLeave; // the screen slides away first; the route closes the game when it unmounts
    if (!inPlay) return go();
    const msg = s.mode === "public" ? "Leave the game? You'll place last." : "Leave the table? A bot plays your cards.";
    if (Platform.OS === "web") { if (confirm(msg)) go(); return; }
    Alert.alert(msg, undefined, [{ text: "Stay", style: "cancel" }, { text: "Leave", style: "destructive", onPress: go }]);
  };

  let hint = "";
  if (cards.length && why) hint = why;
  else if (myPlace >= 0) hint = `You placed ${PLACES[myPlace]}. Watching the rest.`;
  else if (mine && !cards.length && lead && s.lead) hint = `Beat the ${s.lead.name.toLowerCase()}, or pass`;

  const title = s.mode === "public" ? "Public table" : s.code ? `Room ${s.code}` : "Practice";

  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + 8 }}>
      <View style={styles.top}>
        <View style={styles.brand}><Sign size={22} word={false} /><Text style={styles.title}>{title}</Text></View>
        <IconBtn label="?" onPress={() => setRules(true)} />
        <IconBtn label="✕" onPress={askLeave} />
      </View>

      <View style={{ flex: 1 }}>
        {s.seats.map((_, seat) => seat === s.you ? null : <Opponent key={seat} seat={seat} s={s} />)}
        <Pile s={s} width={width} />
        {g.reactions.map(r => <Floating key={r.key} pos={slotOf(r.seat, s.you, s.size)} e={r.e} width={width} />)}
      </View>

      <View onLayout={e => setMeY(e.nativeEvent.layout.y)}><MeRow s={s} mine={mine} /></View>
      <Hand cards={hand} selected={selected} onToggle={toggle} width={width} enabled={s.phase === "playing" && myPlace < 0} />
      <Text style={styles.why}>{hint}</Text>

      {emoji && (
        <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(120)} style={[styles.emoji, { top: meY - 72 }]}>
          {REACTIONS.map((e: string) => (
            <Pressable key={e} onPress={() => { setEmoji(false); send({ t: "react", e }); }} style={styles.emojiBtn}>
              <Text style={{ fontSize: 28 }}>{e}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}
      <View style={styles.actions}>
        <IconBtn label="⇅" onPress={() => { const next = sortBy === "rank" ? "suit" : "rank"; setSortBy(next); toast(next === "rank" ? "Sorted by rank" : "Sorted by suit"); }} />
        <Btn kind="line" label="Pass" onPress={pass} disabled={!mine || !lead} style={{ width: 96, alignSelf: "auto" }} small />
        <Btn label={combo ? (combo.size === 5 ? describe(combo) : `Play ${describe(combo).toLowerCase()}`) : "Play"} onPress={play} disabled={!mine || !cards.length || !!why} style={{ flex: 1 }} small />
        <IconBtn label="☺" onPress={() => setEmoji(v => !v)} />
      </View>

      <FinishedSheet s={s} open={myPlace >= 0 && watching !== s.round} onWatch={() => setWatching(s.round)} />
      <ResultSheet s={s} />
      <RulesSheet open={rules} onClose={() => setRules(false)} />

    </View>
  );
}

function IconBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.icon, pressed && { backgroundColor: "rgba(255,255,255,0.06)" }]}>
      <Text style={styles.iconText}>{label}</Text>
    </Pressable>
  );
}

// ---- opponents ----
const SPOTS = [null, { left: 6, top: "31%" }, { alignSelf: "center", top: 2 }, { right: 6, top: "31%" }] as const;

function Opponent({ seat, s }: { seat: number; s: GameView }) {
  const pos = slotOf(seat, s.you, s.size);
  const p = s.seats[seat];
  if (!p) return null;
  const out = s.order.indexOf(seat);
  const turn = s.turn === seat;
  return (
    <View style={[styles.opp, SPOTS[pos] as object]}>
      <Avatar name={p.name} turn={turn} dim={p.away || out >= 0} />
      {turn && s.deadline ? <TurnBar deadline={s.deadline} /> : <View style={{ height: 3 }} />}
      <Text numberOfLines={1} style={styles.oppName}>{p.name}{p.bot ? <Text style={styles.botTag}> bot</Text> : null}</Text>
      {out >= 0 ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.place}><Text style={styles.placeText}>{PLACES[out]}</Text></Animated.View>
      ) : p.count === 0 ? <View style={{ height: 32 }} /> : (
        <View style={styles.backs}>
          {Array.from({ length: Math.min(p.count, 5) }, (_, i) => <View key={i} style={{ marginLeft: i ? -13 : 0 }}><CardBack w={21} medal={i === Math.min(p.count, 5) - 1} /></View>)}
          <Text style={[styles.count, p.count <= 2 && { color: C.gold }]}>{p.count}</Text>
        </View>
      )}
      {s.mode !== "public" && p.score !== 0 && <Text style={styles.score}>{fmt(p.score)}</Text>}
      {p.passed && <Animated.View entering={FadeIn.duration(140)} style={[styles.passTag, pos === 3 ? styles.passTagInner : styles.passTagOuter]}><Text style={styles.passText}>PASS</Text></Animated.View>}
    </View>
  );
}

// shrinks from full to empty as the turn clock runs out
function TurnBar({ deadline }: { deadline: number }) {
  const total = 30000;
  const left = Math.max(0, deadline - now());
  const p = useSharedValue(Math.min(1, left / total));
  useEffect(() => {
    p.value = Math.min(1, Math.max(0, deadline - now()) / total);
    p.value = withTiming(0, { duration: Math.max(0, deadline - now()), easing: Easing.linear });
  }, [deadline]);
  const style = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return <View style={styles.bar}><Animated.View style={[styles.barFill, style]} /></View>;
}

// ---- your row ----
function MeRow({ s, mine }: { s: GameView; mine: boolean }) {
  const p = s.seats[s.you];
  if (!p) return null;
  return (
    <View style={styles.me}>
      <Avatar name={p.name} turn={mine} />
      <View>
        <Text style={[styles.meName, mine && { color: C.gold }]}>{p.name}</Text>
        {s.mode !== "public" && p.score !== 0 && <Text style={styles.score}>{fmt(p.score)}</Text>}
      </View>
      {/* 3. your turn, said on a little red sign */}
      {mine && <Animated.View entering={FadeIn.duration(140)} style={styles.turnTab}><Text style={styles.turnText}>YOUR TURN</Text></Animated.View>}
      <View style={{ flex: 1, marginLeft: 6 }}>{mine && s.deadline && s.code ? <TurnBar deadline={s.deadline} /> : null}</View>
      {p.passed && <View style={[styles.passTag, { position: "relative", top: 0, left: 0 }]}><Text style={styles.passText}>PASS</Text></View>}
    </View>
  );
}

// ---- the pile in the middle ----
const FROM = [[0, 240], [-150, -40], [0, -180], [150, -40]];

function Pile({ s, width }: { s: GameView; width: number }) {
  const lead = s.lead;
  const key = lead ? lead.cards.join(",") + ":" + lead.seat : "none";
  let label = "";
  if (lead) label = `${lead.seat === s.you ? "You" : s.seats[lead.seat]?.name} · ${lead.name}`;
  let hint = "";
  if (!lead && s.phase === "playing") hint = s.turn === s.you ? (s.firstPlay ? `Lead with the ${RANKS[rank(s.firstCard)]}${SUIT[suit(s.firstCard)]}` : "Your lead") : `${s.seats[s.turn]?.name} leads`;
  const yourLead = !lead && s.phase === "playing" && s.turn === s.you;
  const from = lead ? FROM[slotOf(lead.seat, s.you, s.size)] : [0, 0];
  const cw = Math.min(58, width / 7);
  return (
    <View style={styles.pile} pointerEvents="none">
      <View style={{ flexDirection: "row", height: cw * 1.42 + 6, alignItems: "center", justifyContent: "center" }}>
        {lead?.cards.map((c, i) => <Flying key={key + c} c={c} w={cw} i={i} fx={from[0]} fy={from[1]} n={lead.cards.length} />)}
        {!lead && s.phase === "playing" ? <View style={[styles.spot, { width: cw, height: cw * 1.42, borderRadius: cw * 0.12 }]} /> : null}
      </View>
      {label || hint ? (
        <View style={[styles.ticket, yourLead && styles.ticketYou]}><Text style={[styles.ticketText, yourLead && { color: C.card }]}>{label || hint}</Text></View>
      ) : <View style={{ height: 26 }} />}
    </View>
  );
}

function Flying({ c, w, i, fx, fy, n }: { c: number; w: number; i: number; fx: number; fy: number; n: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }); }, []);
  const tilt = (i - (n - 1) / 2) * 5;
  const style = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * Math.min(1, t.value * 2),
    transform: [
      { translateX: fx * (1 - t.value) }, { translateY: fy * (1 - t.value) },
      { rotate: `${tilt * t.value + (1 - t.value) * 6}deg` }, { scale: 0.85 + 0.15 * t.value },
    ],
  }));
  return <Animated.View style={[{ marginHorizontal: -w * 0.16 }, style]}><CardFace c={c} w={w} /></Animated.View>;
}

function Floating({ pos, e, width }: { pos: number; e: string; width: number }) {
  const spot = [{ left: 30, bottom: 10 }, { left: 30, top: "30%" }, { left: width / 2 - 17, top: 40 }, { right: 30, top: "30%" }][pos];
  const y = useSharedValue(0);
  useEffect(() => { y.value = withTiming(-26, { duration: 1700 }); }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut} style={[{ position: "absolute", zIndex: 5 }, spot as object, style]} pointerEvents="none">
      <Text style={{ fontSize: 34 }}>{e}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { height: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, gap: 4 },
  title: { fontFamily: F.uiHeavy, fontSize: 15, color: C.muted },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  iconText: { fontSize: 19, color: C.muted, fontFamily: F.uiBold },
  opp: { position: "absolute", width: 96, alignItems: "center", gap: 3 },
  oppName: { fontFamily: F.uiBold, fontSize: 13, color: C.ink, maxWidth: 96 },
  backs: { flexDirection: "row", alignItems: "center", height: 32 },
  count: { marginLeft: 6, fontFamily: F.sign, fontSize: 16, color: C.ink },
  score: { fontFamily: F.uiBold, fontSize: 12, color: C.muted },
  place: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: C.gold, justifyContent: "center" },
  placeText: { fontFamily: F.sign, ...signCaps(14), color: C.goldInk },
  passTag: { position: "absolute", top: 2, backgroundColor: C.card, borderRadius: 3, borderWidth: 1.5, borderColor: C.red, paddingHorizontal: 6, paddingVertical: 2, transform: [{ rotate: "-5deg" }] },
  passText: { fontFamily: F.sign, ...signCaps(14), letterSpacing: 1, color: C.red },
  passTagOuter: { left: 62 },
  passTagInner: { right: 62, transform: [{ rotate: "5deg" }] }, // the right hand seat: stamp on the table side, not off screen
  brand: { flexDirection: "row", alignItems: "center", gap: 8, marginRight: "auto", paddingLeft: 6 },
  bar: { width: 56, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  barFill: { height: 3, backgroundColor: C.gold, borderRadius: 2 },
  pile: { position: "absolute", left: 0, right: 0, top: "56%", alignItems: "center", gap: 10 },
  spot: { borderWidth: 1.5, borderStyle: "dashed", borderColor: C.line }, // where the next play lands
  pileWhat: { fontFamily: F.uiBold, fontSize: 14, color: C.muted, minHeight: 20 },
  ticket: { backgroundColor: C.card, borderRadius: 3, paddingHorizontal: 10, paddingVertical: 6, transform: [{ rotate: "-1.5deg" }],
    shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  ticketText: { fontFamily: F.sign, ...signCaps(14), color: C.black, letterSpacing: 0.3 },
  turnTab: { backgroundColor: C.red, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 5, marginLeft: 4 },
  turnText: { fontFamily: F.sign, ...signCaps(13), letterSpacing: 0.8, color: C.card },
  ticketYou: { backgroundColor: C.red }, // your lead: the ticket turns into the red sign
  botTag: { fontFamily: F.ui, fontSize: 11, color: C.muted },
  me: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 2 },
  meName: { fontFamily: F.uiHeavy, fontSize: 15, color: C.ink },
  why: { textAlign: "center", fontFamily: F.uiBold, fontSize: 13, color: C.muted, height: 18 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 8 },
  emoji: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-around", backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 28, padding: 8, zIndex: 6 },
  emojiBtn: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
