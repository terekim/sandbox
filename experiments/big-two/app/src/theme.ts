// Colors and type, the same values as the web version.
export const C = {
  felt: "#0e3a31",
  feltHi: "#175446",
  feltLo: "#082a23",
  ink: "#f4efe3",
  muted: "rgba(244,239,227,0.62)",
  line: "rgba(244,239,227,0.14)",
  card: "#fbf7ee",
  cardEdge: "#e3dccb",
  red: "#c92a35",
  black: "#1c1d22",
  gold: "#f3c14b",
  goldLo: "#b88a1c",
  goldInk: "#2a1d02",
  back: "#9d2533",
  sheet: "#12463b",
};

export const F = {
  ui: "BricolageGrotesque_500Medium",
  uiBold: "BricolageGrotesque_700Bold",
  uiHeavy: "BricolageGrotesque_800ExtraBold",
  face: "Fraunces_600SemiBold",
  faceHeavy: "Fraunces_800ExtraBold",
};

const AVATARS = ["#f3c14b", "#f08a6c", "#8fd0c1", "#b9a5f0", "#f2a7c3", "#9ccaf0", "#d8e28a"];
export const colorOf = (name: string) =>
  AVATARS[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % AVATARS.length];

export const PLACES = ["1st", "2nd", "3rd", "4th"];
export const fmt = (n: number) => (n > 0 ? "+" : "") + n;
