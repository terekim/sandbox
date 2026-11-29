// Colors and type, the same values as the web version.
// The diner: a tea green tabletop, signage red, egg tart yellow, paper cards.
export const C = {
  felt: "#1b5449",
  feltHi: "#2c7466",
  feltLo: "#123d35",
  ink: "#fbf3e2",
  muted: "rgba(251,243,226,0.62)",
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
  ui: "BricolageGrotesque_500Medium",
  uiBold: "BricolageGrotesque_700Bold",
  uiHeavy: "BricolageGrotesque_800ExtraBold",
  face: "Fraunces_600SemiBold",
  faceHeavy: "Fraunces_800ExtraBold",
  sign: "BlackHanSans_400Regular", // heavy, flat cut sign lettering: the logo, room codes and the Pass stamp
};

const AVATARS = ["#f2b43a", "#e98a72", "#9fd3c3", "#fbf6ea", "#f2a7c3", "#9ccaf0", "#d8e28a"];
export const colorOf = (name: string) =>
  AVATARS[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % AVATARS.length];

export const PLACES = ["1st", "2nd", "3rd", "4th"];
export const fmt = (n: number) => (n > 0 ? "+" : "") + n;
