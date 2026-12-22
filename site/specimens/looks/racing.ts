/**
 * What a racing game's three looks share, as a game would write it for
 * `--looks`: a livery's colours in the kit's roles, lines in place of bevels,
 * and other type. The garage (garage.tsx) wears them and names none of them.
 */
import type { Looks } from "bureau/kit/tokens.ts";

type Colour = `#${string}`;

/** The colours one look is made of. */
export interface Livery {
  /** The room behind everything. */
  ground: Colour;
  /** What panels are made of, and the wells cut into them. */
  panel: Colour;
  well: Colour;
  /** Hairlines, and glass. */
  line: Colour;
  /** Keys, and the row a player has chosen. */
  picked: Colour;
  /** Words, and the quieter ones. */
  ink: Colour;
  quiet: Colour;
  /** The one loud colour, and the ink that reads on it. */
  loud: Colour;
  onLoud: Colour;
}

export function racing(livery: Livery): Looks {
  return {
    chromes: {
      light: {
        inks: {
          "chart-well": livery.ground,
          face: livery.panel,
          "face-hover": livery.line,
          paper: livery.well,
          "meter-track": livery.well,
          shade: livery.line,
          rule: livery.line,
          "row-selected": livery.picked,
          ink: livery.ink,
          "meter-ink": livery.ink,
          dark: livery.quiet,
          "ink-neutral": livery.quiet,
          titlebar: livery.loud,
          "titlebar-text": livery.onLoud,
        },
      },
    },
    // No bevels: a key has a bar of the loud colour, a panel a line over it.
    bevels: {
      raised: [{ side: "left", width: 5, color: "titlebar" }],
      pressed: [{ side: "ring", width: 2, color: "titlebar" }],
      frame: [{ side: "top", width: 2, color: "titlebar" }],
      well: [{ side: "bottom", width: 1, color: "rule" }],
      ruled: [{ side: "bottom", width: 1, color: "rule" }],
      titlebar: [],
    },
    patterns: { ledger: { lines: { period: 52, ink: "face", alpha: 1 } } },
    looks: {
      key: { rest: { fill: "row-selected" } },
      segment: {
        selected: { surface: "none", fill: "titlebar", ink: "titlebar-text" },
      },
    },
    // Two faces that recall 1999: a wide one for headings, a square one.
    faces: [
      { family: "Michroma", source: "/fonts/Michroma-Regular.ttf" },
      { family: "Chakra Petch", source: "/fonts/ChakraPetch-SemiBold.ttf" },
    ],
    fonts: {
      default: {
        heading: ["Michroma"],
        primary: ["Chakra Petch"],
        ui: ["Chakra Petch"],
      },
    },
    typeStyles: {
      "ui-22-compact": { face: "heading", size: 16, case: "upper" },
      "ui-18-solid": { case: "upper" },
      "ui-15-solid": { case: "upper" },
      "ui-14-solid": { case: "upper" },
      "ui-11-solid": { case: "upper" },
    },
  };
}
