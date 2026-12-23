/**
 * All this game changes of Bureau's looks: cream for grey, duck yellow for
 * navy, and a lighter shade over the town while a letter is open.
 */
import type { Looks } from "bureau/kit/tokens.ts";

export default {
  chromes: {
    light: {
      inks: {
        face: "#f6e9cf",
        "face-hover": "#fff6e0",
        shade: "#ffd97a",
        mid: "db32-tan",
        "engraving-lit": "#fff6e0",
        "ink-neutral": "#6a5543",
        titlebar: "#ffc933",
        "titlebar-text": "db32-valhalla",
        "chart-well": "#fffaf0",
        "meter-ink": "#f2a516",
        "row-selected": "#ffdf80",
      },
      bevelInks: { shadow: "db32-tan", highlight: "db32-white" },
    },
  },
  looks: { scrim: { rest: { fill: "db32-valhalla", fillOpacity: 0.4 } } },
} satisfies Looks;
