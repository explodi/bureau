import type { Looks } from "bureau/kit/tokens.ts";

export default {
  chromes: {
    light: {
      inks: {
        face: "db32-skin",
        titlebar: "db32-purple-dark",
        "titlebar-text": "db32-yellow-bright",
        "meter-ink": "db32-red",
        "row-selected": "db32-orange-burnt",
      },
      bevelInks: { highlight: "db32-white", shadow: "db32-tan" },
    },
  },
  bevels: {
    raised: [
      { side: "ring", width: 2, color: "db32-brown-chocolate" },
      { side: "top", width: 4, color: "highlight" },
      { side: "bottom", width: 6, color: "shadow" },
    ],
  },
  controls: { standard: { height: 40 } },
  fonts: {
    default: { primary: ["IBM Plex Serif"], ui: ["IBM Plex Serif"] },
  },
  typeStyles: { "ui-14-solid": { lineHeight: 19 } },
} satisfies Looks;
