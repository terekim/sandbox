import { StyleSheet, Text, View } from "react-native";
import { RANKS, rank, suit } from "../../../engine.js";
import { C, F } from "../theme";

// ︎ keeps iOS from drawing the suits as emoji.
export const SUIT = ["♦︎", "♣︎", "♥︎", "♠︎"];
export const cardLabel = (c: number) => RANKS[rank(c)] + SUIT[suit(c)];

export function CardFace({ c, w, mini }: { c: number; w: number; mini?: boolean }) {
  const red = suit(c) === 0 || suit(c) === 2;
  const color = red ? C.red : C.black;
  const ten = rank(c) === 7;
  return (
    <View style={[styles.card, { width: w, height: w * 1.42, borderRadius: w * 0.12 }]}>
      <View style={{ position: "absolute", left: w * (ten ? 0.05 : 0.09), top: w * 0.05, alignItems: "center" }}>
        <Text style={{ fontFamily: F.faceHeavy, fontSize: w * (ten ? 0.31 : 0.36), lineHeight: w * 0.4, color, letterSpacing: ten ? -w * 0.03 : -w * 0.01 }}>{RANKS[rank(c)]}</Text>
        <Text style={{ fontSize: w * 0.26, lineHeight: w * 0.3, color, marginTop: -w * 0.02 }}>{SUIT[suit(c)]}</Text>
      </View>
      {!mini && <Text style={{ position: "absolute", right: w * 0.09, bottom: w * 0.04, fontSize: w * 0.52, lineHeight: w * 0.62, color }}>{SUIT[suit(c)]}</Text>}
    </View>
  );
}

export function CardBack({ w }: { w: number }) {
  return <View style={{ width: w, height: w * 1.42, borderRadius: Math.max(3, w * 0.18), backgroundColor: C.back, borderWidth: 1.5, borderColor: C.card }} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.cardEdge,
    shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
});
