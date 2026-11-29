import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { buzz, now, type View as GameView } from "../game";
import { C, F, PLACES, fmt } from "../theme";
import { Avatar } from "./Avatar";
import { Btn } from "./Btn";
import { CardFace } from "./CardView";
import { Sheet, SheetText, SheetTitle } from "./Sheet";

// You went out while the others play on: start a new game or stay and watch.
export function FinishedSheet({ open, place, mode, onWatch, onNext }: { open: boolean; place: number; mode: string; onWatch: () => void; onNext: () => void }) {
  useEffect(() => { if (open) buzz.win(); }, [open]);
  const pub = mode === "public";
  return (
    <Sheet open={open} onClose={onWatch}>
      <SheetTitle>{place === 0 ? "You went out first" : `You placed ${PLACES[place]}`}</SheetTitle>
      <SheetText>{pub ? "Your place is locked in. Jump into a new game now, or stay and watch who ends up last."
                      : "Your place is locked in. The others play on until one of them is left holding cards."}</SheetText>
      {pub && <Btn label="Next game" onPress={onNext} />}
      <Btn kind={pub ? "line" : "gold"} label={pub ? "Watch to the end" : "Watch the rest"} onPress={onWatch} />
    </Sheet>
  );
}

// The round is over: places or penalties, and what comes next.
export function ResultSheet({ s, onLeave, onNext }: { s: GameView; onLeave: () => void; onNext: () => void }) {
  const r = s.result;
  const open = s.phase === "over" && !!r;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!open || s.mode === "public") return;
    const t = setInterval(() => tick(x => x + 1), 250);
    return () => clearInterval(t);
  }, [open, s.mode]);
  useEffect(() => { if (open && r && (r.order ? r.order.indexOf(s.you) < 3 : r.winner === s.you)) buzz.win(); }, [open]);
  if (!open || !r) return null;
  const last = r.rule === "last" && r.order;
  const pub = s.mode === "public";
  const order = last ? r.order! : [0, 1, 2, 3].sort((a, b) => r.change[b] - r.change[a]);
  const mine = order.indexOf(s.you);
  const nameOf = (i: number) => (i === s.you ? "You" : s.seats[i]?.name || "");
  const title = !last ? (r.winner === s.you ? "You won the round" : `${nameOf(r.winner)} went out`)
    : mine === 3 ? "You came last" : mine === 0 ? "You won" : `${nameOf(order[3])} came last`;
  const nextIn = Math.max(0, Math.ceil((s.nextAt - now()) / 1000));
  return (
    <Sheet open>
      <SheetTitle>{title}</SheetTitle>
      <View style={{ gap: 10, marginVertical: 4 }}>
        {order.map((i, k) => (
          <View key={i} style={styles.row}>
            {last ? <Text style={[styles.pl, k === 0 && { color: C.gold }]}>{PLACES[k]}</Text> : null}
            <Avatar name={s.seats[i]?.name || "?"} size={34} />
            <View style={styles.who}>
              <Text numberOfLines={1} style={styles.name}>{nameOf(i)}</Text>
              {last && k === 3 ? <View style={styles.lastTag}><Text style={styles.lastText}>Last place</Text></View> : null}
            </View>
            <View style={{ flexDirection: "row" }}>
              {r.hands[i].map((c, j) => <View key={c} style={{ marginLeft: j ? -12 : 0 }}><CardFace c={c} w={22} mini /></View>)}
            </View>
            <Text style={[styles.ch, r.change[i] > 0 && { color: C.gold }]}>{fmt(r.change[i])}</Text>
            {!pub && <Text style={styles.tot}>{fmt(s.seats[i]?.score || 0)}</Text>}
          </View>
        ))}
      </View>
      {pub ? (
        <>
          <Btn label="Next game" onPress={onNext} />
          <Btn kind="line" label="Home" onPress={onLeave} />
        </>
      ) : (
        <>
          <Text style={styles.next}>Next round in {nextIn}</Text>
          <Btn kind="line" label="Leave table" onPress={onLeave} />
        </>
      )}
    </Sheet>
  );
}

export function RulesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetTitle>How to play</SheetTitle>
      <SheetText>Four players, 13 cards each. Whoever has the 3♦{"︎"} starts, and the first play must include it.</SheetText>
      <SheetText>Beat what's on the table with the same number of cards: a single, a pair, a triple, or a five card hand. Or pass. When everyone else passes, you lead anything.</SheetText>
      <SheetText>Cards run 3 4 5 6 7 8 9 10 J Q K A 2. Ties go by suit: ♦{"︎"} ♣{"︎"} ♥{"︎"} ♠{"︎"}, spades highest.</SheetText>
      <SheetText>Five card hands, weakest first: straight (3 to A, no 2s), flush, full house, four of a kind plus any card, straight flush.</SheetText>
      <SheetText>Play to the last (public games): keep going until one person is left holding cards. 1st +3, 2nd +1, 3rd −1, last −3. Leave partway and you place last.</SheetText>
      <SheetText>First out wins (pick it in a friends room): the round ends when someone goes out, and everyone else pays a point per card, doubled from 10, tripled for 13.</SheetText>
      <Btn label="Got it" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  pl: { width: 32, fontFamily: F.uiHeavy, fontSize: 14, color: C.muted },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  name: { fontFamily: F.uiHeavy, fontSize: 16, color: C.ink, flexShrink: 1 },
  lastTag: { backgroundColor: C.ink, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  lastText: { fontFamily: F.uiHeavy, fontSize: 12, color: C.red },
  ch: { width: 40, textAlign: "right", fontFamily: F.uiHeavy, fontSize: 16, color: C.ink },
  tot: { width: 36, textAlign: "right", fontFamily: F.uiBold, fontSize: 13, color: C.muted },
  next: { textAlign: "center", fontFamily: F.uiBold, fontSize: 15, color: C.muted },
});
