import { StyleSheet, Text, View } from "react-native";
import { RANKS, rank, suit } from "../../../engine.js";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import { C, F } from "../theme";
import { Da } from "./Mark";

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
        {/* ranks in the sign face: heavy, flat cut numerals that read at a glance */}
        <Text style={{ fontFamily: F.sign, fontSize: w * (ten ? 0.33 : 0.37), lineHeight: w * 0.42, color, letterSpacing: ten ? -w * 0.02 : 0 }}>{RANKS[rank(c)]}</Text>
        <Text style={{ fontSize: w * 0.26, lineHeight: w * 0.3, color, marginTop: -w * 0.02 }}>{SUIT[suit(c)]}</Text>
      </View>
      {!mini && <Text style={{ position: "absolute", right: w * 0.09, bottom: w * 0.04, fontSize: w * 0.52, lineHeight: w * 0.62, color }}>{SUIT[suit(c)]}</Text>}
    </View>
  );
}

// The diner back: signage red, a paper edge, a window lattice, and 大 in a medallion.
// In a fan of small backs only the top card shows the medallion; underneath, the lattice alone.
export function CardBack({ w, medal = true }: { w: number; medal?: boolean }) {
  const h = w * 1.42;
  const edge = Math.max(1.5, w * 0.06);
  const inset = edge + w * 0.08;
  const gap = Math.max(2.6, w * 0.085);
  const iw = w - inset * 2, ih = h - inset * 2;
  const lines = [];
  for (let x = gap; x < iw; x += gap) lines.push(<Line key={"x" + x} x1={inset + x} y1={inset} x2={inset + x} y2={inset + ih} stroke={C.card} strokeOpacity={0.4} strokeWidth={Math.max(0.6, w * 0.012)} />);
  for (let y = gap; y < ih; y += gap) lines.push(<Line key={"y" + y} x1={inset} y1={inset + y} x2={inset + iw} y2={inset + y} stroke={C.card} strokeOpacity={0.4} strokeWidth={Math.max(0.6, w * 0.012)} />);
  const m = w * 0.27; // medallion radius
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h}>
        <Rect x={edge / 2} y={edge / 2} width={w - edge} height={h - edge} rx={Math.max(2.5, w * 0.12)} fill={C.back} stroke={C.card} strokeWidth={edge} />
        <Rect x={inset} y={inset} width={iw} height={ih} fill="none" stroke={C.card} strokeOpacity={0.55} strokeWidth={Math.max(0.7, w * 0.015)} />
        {lines}
        {medal && <Circle cx={w / 2} cy={h / 2} r={m * 1.22} fill={C.back} />}
        {medal && <Circle cx={w / 2} cy={h / 2} r={m} fill={C.back} stroke={C.card} strokeWidth={Math.max(1, w * 0.035)} />}
      </Svg>
      {medal && (
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          <Da size={m * 1.25} color={C.gold} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.cardEdge,
    shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
});
