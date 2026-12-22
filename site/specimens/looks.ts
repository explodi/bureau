/**
 * Three looks for one racing game, each a token document made out of
 * Bureau's: other inks for the roles, other lines for the bevels, other faces
 * for the type. garage.tsx wears them, and names none of them.
 */
import { BUREAU_TOKENS } from "../../kit/tokens.ts";

/** The colours a look is made of. */
interface Livery {
  /** The room behind everything. */
  ground: string;
  /** What panels are made of, and the darker wells cut into them. */
  panel: string;
  well: string;
  /** Hairlines and what is out of reach. */
  line: string;
  /** The row a player has chosen. */
  picked: string;
  /** Words, and the quieter ones. */
  ink: string;
  quiet: string;
  /** The one loud colour, and the ink that reads on it. */
  loud: string;
  onLoud: string;
  bad: string;
}

function racing(livery: Livery) {
  const tokens = structuredClone(BUREAU_TOKENS) as unknown as Tokens;

  // The roles every component asks for, answered in the livery's colours.
  Object.assign(tokens.palette, livery);
  Object.assign(tokens.chromes.light!.inks, {
    "chart-well": "db32-ground",
    "face": "db32-panel",
    "face-light": "db32-line",
    "face-hover": "db32-line",
    "paper": "db32-well",
    "stripe": "db32-well",
    "shade": "db32-line",
    "mid": "db32-line",
    "rule": "db32-line",
    "ink": "db32-ink",
    "dark": "db32-quiet",
    "ink-neutral": "db32-quiet",
    "ink-good": "db32-loud",
    "ink-bad": "db32-bad",
    "titlebar": "db32-loud",
    "titlebar-text": "db32-onLoud",
    "row-selected": "db32-picked",
    "meter-ink": "db32-ink",
    "meter-track": "db32-well",
    "fill-good": "db32-loud",
    "fill-notice": "db32-loud",
    "knockout-notice": "db32-onLoud",
  });
  Object.assign(tokens.chromes.light!.bevelInks, {
    ring: "db32-line",
    highlight: "db32-loud",
    shadow: "db32-line",
  });

  // No bevels: a key has a bar of the loud colour, a panel a line over it.
  Object.assign(tokens.bevels, {
    raised: [{ side: "left", width: 5, color: "highlight" }],
    pressed: [{ side: "ring", width: 2, color: "highlight" }],
    frame: [{ side: "top", width: 2, color: "highlight" }],
    well: [{ side: "bottom", width: 1, color: "ring" }],
    titlebar: [],
    ruled: [{ side: "bottom", width: 1, color: "ring" }],
  });
  tokens.patterns.ledger = {
    gridlines: { every: 5, width: 1, ink: "db32-panel" },
  };
  Object.assign(tokens.looks.key!.rest!, { fill: "row-selected" });
  tokens.looks.segment!.selected = { fill: "titlebar", ink: "titlebar-text" };

  // Two faces that recall 1999, in place of Rathaus: a wide one for what is large.
  tokens.faces.push(
    { family: "Wide", source: "/art/fonts/Michroma-Regular.ttf" },
    { family: "Square", source: "/art/fonts/ChakraPetch-SemiBold.ttf" },
  );
  for (const style of Object.values(tokens.typography.en!)) {
    if (style.face !== "Rathaus") continue;
    const large = style.size >= 20;
    style.face = large ? "Wide" : "Square";
    style.size *= large ? 0.74 : 1;
    style.case = "upper";
  }
  return tokens;
}

export const LOOKS = {
  speedway: racing({
    ground: "#0038d1",
    panel: "#0a1a6b",
    well: "#050d3d",
    line: "#2f63ff",
    picked: "#1a37b8",
    ink: "#ffffff",
    quiet: "#a9c1ff",
    loud: "#d8ff00",
    onLoud: "#050d3d",
    bad: "#ff8a1f",
  }),
  chrome: racing({
    ground: "#d5dbe1",
    panel: "#f7f9fa",
    well: "#e6eaee",
    line: "#aab4bd",
    picked: "#d5dbe1",
    ink: "#14181c",
    quiet: "#5a646d",
    loud: "#ff4a00",
    onLoud: "#ffffff",
    bad: "#b0002c",
  }),
  midnight: racing({
    ground: "#0b0b10",
    panel: "#17171f",
    well: "#000000",
    line: "#3b3b4d",
    picked: "#2d2d3d",
    ink: "#f4f4f8",
    quiet: "#9a9ab0",
    loud: "#ff2e88",
    onLoud: "#0b0b10",
    bad: "#ffc400",
  }),
};
export type LookName = keyof typeof LOOKS;

/** As much of the token document as a look changes. */
interface Tokens extends Record<string, unknown> {
  palette: Record<string, string>;
  chromes: Record<
    string,
    { inks: Record<string, string>; bevelInks: Record<string, string> }
  >;
  bevels: Record<string, { side: string; width: number; color: string }[]>;
  patterns: Record<string, unknown>;
  looks: Record<string, Record<string, Record<string, unknown>>>;
  faces: { family: string; source: string }[];
  typography: Record<
    string,
    Record<string, { face: string; size: number; case: string }>
  >;
}
