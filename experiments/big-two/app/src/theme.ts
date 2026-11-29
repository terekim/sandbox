// Colors and type, the same values as the web version.
// The diner: a tea green tabletop, signage red, egg tart yellow, paper cards.
export const C = {
  felt: "#1b5449",
  feltHi: "#2c7466",
  feltLo: "#123d35",
  ink: "#fbf3e2",
  muted: "#b8c3b4", // quiet text: 4.8:1 on felt, 5.5:1 on sheet
  line: "rgba(251,243,226,0.16)",
  card: "#fbf6ea",
  cardEdge: "#e6dcc6",
  red: "#c8302a",
  black: "#1c1d22",
  gold: "#f2b43a",
  goldLo: "#b57d12",
  goldInk: "#3a2402",
  back: "#c8302a",
  sheet: "#164a40",
};

export const F = {
  // Pretendard (OFL), a Latin cut bundled in assets/fonts: everything read as a sentence or tapped
  ui: "Pretendard-Medium",
  uiBold: "Pretendard-Bold",
  uiHeavy: "Pretendard-ExtraBold",
  sign: "BlackHanSans_400Regular", // heavy, flat cut sign lettering: the logo, room codes and the Pass stamp
};

const AVATARS = ["#f2b43a", "#e98a72", "#9fd3c3", "#fbf6ea", "#f2a7c3", "#9ccaf0", "#d8e28a"];
export const colorOf = (name: string) =>
  AVATARS[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % AVATARS.length];

export const PLACES = ["1st", "2nd", "3rd", "4th"];

// Black Han Sans's capitals sit 0.085em above the middle of its line, so a label in a box (a stamp, a tag, a chip)
// rides high. This sets the line to the font size and drops the capitals back to the center. Use it on every
// sign face label that sits inside a box.
export const signCaps = (fontSize: number) =>
  ({ fontSize, lineHeight: fontSize, includeFontPadding: false, transform: [{ translateY: fontSize * 0.085 }] }) as const;
export const fmt = (n: number) => (n > 0 ? "+" : "") + n;
