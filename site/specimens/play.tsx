/**
 * The home page's playground: each primitive with a few of its props to turn.
 * Bureau draws a picture of every combination, and the page (site/play.js)
 * shows the one the reader has set, beside the code that says it.
 */
import type { ReactNode } from "react";
import {
  Box,
  Field,
  Image,
  type ImageProps,
  InputGlyph,
  type InputGlyphPart,
  Layer,
  Plot,
  type PlotCommand,
  type Recipe,
  Scroll,
  Text,
} from "bureau/primitives";
import type { Pattern } from "bureau/kit/tokens.ts";
import { glyphFor } from "bureau/kit/input/pad_glyphs.ts";
import { glyphForKey } from "bureau/kit/input/keyboard_prompts.ts";
import type { Specimen } from "./specimen.ts";

/** One value a prop can take. */
export interface PlayValue {
  /** Its part of the picture's name. */
  id: string;
  /** What the control calls it. */
  label: string;
  /** What it writes into the code: nothing for a prop left out. */
  code: string;
}

export interface PlayControl {
  /** What the control turns, and the `{name}` it fills in the code. */
  name: string;
  /** A slider over the values, or a row of them to choose from. */
  kind: "range" | "choice";
  values: PlayValue[];
  /** The value it starts at, by id. */
  start: string;
  /** Values shown as buttons, by id; the rest come from the keyboard or pad. */
  shown?: string[];
}

export interface Playground {
  /** The primitive's name. */
  title: string;
  /** What to do with it, in a sentence. */
  invitation: string;
  /**
   * What the pointer does on the picture itself:
   * - `press` holds a control at a value while the pointer is down;
   * - `drag` turns one control across the picture, and another down it;
   * - `wheel` turns a control as a wheel does;
   * - `listen` hears the keyboard, the mouse and the pad.
   */
  gesture: {
    press?: { control: string; value: string };
    drag?: { x?: string; y?: string };
    wheel?: string;
    listen?: string;
  };
  controls: PlayControl[];
  /** The code, with a control's `{{name}}` where its value is written. */
  code: string;
  render: (values: Record<string, string>) => ReactNode;
}

const value = (id: string, code = "", label = id): PlayValue => ({
  id,
  label,
  code,
});

/** Numbers from `from` to `to`, `step` apart, as a slider's values. */
function numbers(
  from: number,
  to: number,
  step: number,
  code: (at: number) => string,
): PlayValue[] {
  const values: PlayValue[] = [];
  for (let at = from; at <= to; at += step) {
    values.push(value(String(at), code(at)));
  }
  return values;
}

/* ── Box ──────────────────────────────────────────────────────────────── */

const BOX: Playground = {
  title: "Box",
  invitation: "Hold the pointer down on it.",
  gesture: { press: { control: "surface", value: "pressed" } },
  controls: [
    {
      name: "surface",
      kind: "choice",
      start: "raised",
      values: (["raised", "pressed", "well", "groupbox"] satisfies Recipe[])
        .map((recipe) => value(recipe, ` surface="${recipe}"`)),
    },
    {
      name: "pattern",
      kind: "choice",
      start: "none",
      values: [
        value("none"),
        ...(["hatch", "stipple-mid", "census-grid"] satisfies Pattern[])
          .map((pattern) => value(pattern, `\n  pattern="${pattern}"`)),
      ],
    },
    {
      name: "chrome",
      kind: "choice",
      start: "light",
      values: [value("light"), value("dark", ' chrome="dark"')],
    },
  ],
  code: `<Box fill="face"{{surface}}{{pattern}}{{chrome}}
  width={340} height={180} align="center" justify="center"
  onPress={openTheDoor}
>
  <Text typeStyle="ui-22-compact" ink="ink">
    Open the door
  </Text>
</Box>`,
  render: ({ surface, pattern, chrome }) => (
    <Box
      fill="face"
      surface={surface as Recipe}
      pattern={pattern === "none" ? undefined : pattern as Pattern}
      chrome={chrome === "dark" ? "dark" : undefined}
      width={340}
      height={180}
      align="center"
      justify="center"
    >
      <Text typeStyle="ui-22-compact" ink="ink">Open the door</Text>
    </Box>
  ),
};

/* ── Text ─────────────────────────────────────────────────────────────── */

const NOTICES: Record<string, string> = {
  en:
    "The clerk's window opens at nine. Bring the blue form and two photographs, and mind the third stair.",
  de:
    "Der Schalter öffnet um neun. Bringen Sie das blaue Formular und zwei Fotos mit, und achten Sie auf die dritte Stufe.",
  ru:
    "Окно открывается в девять. Принесите синий бланк и две фотографии и осторожно: третья ступенька.",
  ja:
    "窓口は九時に開きます。青い用紙と写真を二枚お持ちください。三段目の階段にご注意ください。",
};

const TEXT: Playground = {
  title: "Text",
  invitation: "Drag across it to change its width.",
  gesture: { drag: { x: "width" } },
  controls: [
    {
      name: "width",
      kind: "range",
      start: "320",
      values: numbers(160, 400, 40, (width) => `${width}`),
    },
    {
      name: "align",
      kind: "choice",
      start: "start",
      values: [
        value("start"),
        value("center", ' align="center"'),
        value("justify", ' align="justify"'),
      ],
    },
    {
      name: "language",
      kind: "choice",
      start: "en",
      values: [
        value("en", "en", "English"),
        value("de", "de", "Deutsch"),
        value("ru", "ru", "Русский"),
        value("ja", "ja", "日本語"),
      ],
    },
  ],
  code: `<Box width={{{width}}} surface="frame" fill="paper" padding={14}>
  <Text typeStyle="ui-18-solid"{{align}}>
    {notices.{{language}}}
  </Text>
</Box>`,
  render: ({ width, align, language }) => (
    <Box width={Number(width)} surface="frame" fill="paper" padding={14}>
      <Text
        typeStyle="ui-18-solid"
        align={align as "start" | "center" | "justify"}
      >
        {NOTICES[language!]}
      </Text>
    </Box>
  ),
};

/* ── Image ────────────────────────────────────────────────────────────── */

const EFFECTS: Record<string, [string, Partial<ImageProps>]> = {
  none: ["", {}],
  tint: ['\n  tint="db32-blue-slate"', { tint: "db32-blue-slate" }],
  silhouette: ['\n  silhouette="black"', { silhouette: "black" }],
  stipple: ["\n  stipple", { stipple: true }],
  outline: ['\n  outline="db32-blue-sky"', { outline: "db32-blue-sky" }],
  shadow: [
    '\n  shadow={{ ink: "db32-gray-medium", offset: 6 }}',
    { shadow: { ink: "db32-gray-medium", offset: 6 } },
  ],
};

const IMAGE: Playground = {
  title: "Image",
  invitation: "Drag across it to change its scale.",
  gesture: { drag: { x: "pixelScale" } },
  controls: [
    {
      name: "pixelScale",
      kind: "range",
      start: "6",
      values: numbers(1, 8, 1, (scale) => `${scale}`),
    },
    {
      name: "effect",
      kind: "choice",
      start: "none",
      values: Object.entries(EFFECTS).map(([id, [code]]) => value(id, code)),
    },
  ],
  code:
    `<Image source="/art/duck.png" pixelScale={{{pixelScale}}}{{effect}} />`,
  render: ({ pixelScale, effect }) => (
    <Box padding={8}>
      <Image
        source="/art/duck.png"
        pixelScale={Number(pixelScale) as ImageProps["pixelScale"]}
        {...EFFECTS[effect!]![1]}
      />
    </Box>
  ),
};

/* ── Scroll ───────────────────────────────────────────────────────────── */

const CABINET = [
  "Birth certificates",
  "Bridges, small",
  "Building permits",
  "Complaints, answered",
  "Complaints, other",
  "Dog licences",
  "Fountains",
  "Keys, found",
  "Keys, lost",
  "Lamp posts",
  "Maps, folded wrong",
];
const FILE_HEIGHT = 34;

const SCROLL: Playground = {
  title: "Scroll",
  invitation: "Turn the wheel over it, or drag it.",
  gesture: { wheel: "offset", drag: { y: "offset" } },
  controls: [
    {
      name: "offset",
      kind: "range",
      start: "0",
      values: numbers(0, 200, 10, (offset) => `${offset}`),
    },
    {
      name: "scrollbar",
      kind: "choice",
      start: "always",
      values: [
        value("always", ' scrollbar="always"'),
        value("hidden", ' scrollbar="hidden"'),
      ],
    },
  ],
  code: `<Scroll direction="column" height={210}
  offset={{ x: 0, y: {{offset}} }}{{scrollbar}}
  header={<Drawer>Cabinet B to M</Drawer>}
>
  {files.map((file) => <File key={file} name={file} />)}
</Scroll>`,
  render: ({ offset, scrollbar }) => (
    <Box surface="frame" fill="face" padding={12}>
      <Scroll
        direction="column"
        width={320}
        height={210}
        surface="well"
        fill="paper"
        offset={{ x: 0, y: Number(offset) }}
        scrollbar={scrollbar as "always" | "hidden"}
        header={
          <Box
            fill="titlebar"
            ink="titlebar-text"
            padding={[7, 10]}
            width="100%"
          >
            <Text typeStyle="ui-15-solid">Cabinet B to M</Text>
          </Box>
        }
      >
        {CABINET.map((file, index) => (
          <Box
            key={file}
            height={FILE_HEIGHT}
            padding={[0, 10]}
            align="center"
            shrink={0}
            fill={index % 2 ? "stripe" : undefined}
          >
            <Text typeStyle="ui-15-solid" ink="ink">{file}</Text>
          </Box>
        ))}
      </Scroll>
    </Box>
  ),
};

/* ── Field ────────────────────────────────────────────────────────────── */

const FIELD: Playground = {
  title: "Field",
  invitation: "Drag the thumb. Both fields hold one state.",
  gesture: { drag: { x: "volume" } },
  controls: [
    {
      name: "volume",
      kind: "range",
      start: "65",
      values: numbers(0, 100, 5, (volume) => `${volume}`),
    },
    {
      name: "disabled",
      kind: "choice",
      start: "no",
      values: [value("no"), value("yes", " disabled")],
    },
  ],
  code: `const [volume, setVolume] = useState("{{volume}}");

<Field kind="range" min={0} max={100}
  value={volume} onChange={setVolume}{{disabled}} />
<Field kind="number" min={0} max={100}
  value={volume} onChange={setVolume}{{disabled}} />`,
  render: ({ volume, disabled }) => (
    <Box
      direction="column"
      surface="frame"
      fill="face"
      ink="ink"
      padding={20}
      gap={14}
    >
      <Text typeStyle="ui-18-solid">Bell tower, volume</Text>
      <Field
        kind="range"
        value={volume!}
        min={0}
        max={100}
        disabled={disabled === "yes"}
        width={340}
        height={33}
      />
      <Field
        kind="number"
        value={volume!}
        min={0}
        max={100}
        disabled={disabled === "yes"}
        width={90}
        height={33}
      />
    </Box>
  ),
};

/* ── Plot ─────────────────────────────────────────────────────────────── */

const PLOT_WIDTH = 360;
const PLOT_HEIGHT = 200;

/** One share, 0 to 100, as a slice, as bars or as a line. */
function plotted(form: string, share: number): PlotCommand[] {
  if (form === "wedge") {
    const top = -Math.PI / 2;
    const turn = top + Math.PI * 2 * share / 100;
    const ring = { x: 180, y: 100, radius: 88, innerRadius: 44 };
    return [
      {
        kind: "wedge",
        ...ring,
        start: turn,
        end: top + Math.PI * 2,
        ink: "db32-blue-ice",
      },
      { kind: "wedge", ...ring, start: top, end: turn, ink: "db32-red" },
      {
        kind: "text",
        x: 180,
        y: 100,
        text: `${share}%`,
        ink: "db32-black",
        typeStyle: "ui-22-compact",
      },
    ];
  }
  const heights = Array.from({ length: 12 }, (_, index) => {
    const wave = 0.55 + 0.45 * Math.sin(index * 0.9 + share / 14);
    return Math.round(12 + wave * (30 + share * 1.35));
  });
  if (form === "rect") {
    return heights.map((height, index) => ({
      kind: "rect",
      x: 6 + index * 29,
      y: PLOT_HEIGHT - height,
      width: 23,
      height,
      ink: index === 11 ? "db32-red" : "db32-blue-navy",
    }));
  }
  return heights.map((height, index) => {
    const at = { x: 8 + index * 31, y: PLOT_HEIGHT - height };
    return index === 0
      ? { kind: "move", ...at }
      : { kind: "line", ...at, ink: "db32-red", width: 4 };
  });
}

const PLOT: Playground = {
  title: "Plot",
  invitation: "Drag across it to change the figure.",
  gesture: { drag: { x: "share" } },
  controls: [
    {
      name: "share",
      kind: "range",
      start: "65",
      values: numbers(5, 95, 5, (share) => `${share}`),
    },
    {
      name: "kind",
      kind: "choice",
      start: "wedge",
      values: [
        value("wedge", "slice"),
        value("rect", "bars"),
        value("line", "line"),
      ],
    },
  ],
  code: `// Commands are data:
// { kind: "wedge", x, y, radius, start, end, ink }
<Plot width={360} height={200}
  commands={{{kind}}({ share: {{share}} })} />`,
  render: ({ share, kind }) => (
    <Box surface="frame" fill="paper" padding={16}>
      <Plot
        width={PLOT_WIDTH}
        height={PLOT_HEIGHT}
        commands={plotted(kind!, Number(share))}
      />
    </Box>
  ),
};

/* ── Layer ────────────────────────────────────────────────────────────── */

const LAYER: Playground = {
  title: "Layer",
  invitation: "Drag the note around the map.",
  gesture: { drag: { x: "left", y: "top" } },
  controls: [
    {
      name: "left",
      kind: "range",
      start: "150",
      values: numbers(0, 250, 50, (left) => `${left}`),
    },
    {
      name: "top",
      kind: "range",
      start: "80",
      values: numbers(0, 200, 40, (top) => `${top}`),
    },
    {
      name: "stacking",
      kind: "choice",
      start: "popup",
      values: [
        value("popup", ' stacking="popup"', "popup, over"),
        value("overlay", ' stacking="overlay"', "overlay, under"),
      ],
    },
  ],
  code: `<Layer{{stacking}}
  anchor={{ kind: "screen", left: {{left}}, top: {{top}} }}
>
  <Note>Fountain closed</Note>
</Layer>
<Layer stacking="hud"
  anchor={{ kind: "screen", left: 130, top: 100 }}
>
  <Sign>Harbour</Sign>
</Layer>`,
  render: ({ left, top, stacking }) => (
    <Box width={420} height={250} overflow="hidden" surface="frame">
      <Image source="/art/world.png" pixelScale={2} />
      <Layer
        anchor={{
          kind: "screen",
          left: Number(left) + 4,
          top: Number(top) + 4,
        }}
        stacking={stacking as "popup" | "overlay"}
      >
        <Box fill="db32-yellow-bright" surface="frame" padding={[10, 14]}>
          <Text typeStyle="ui-18-solid" ink="db32-black">Fountain closed</Text>
        </Box>
      </Layer>
      <Layer
        anchor={{ kind: "screen", left: 134, top: 104 }}
        stacking="hud"
      >
        <Box chrome="dark" fill="face" surface="frame" padding={[14, 40]}>
          <Text typeStyle="ui-18-solid" ink="ink">Harbour</Text>
        </Box>
      </Layer>
    </Box>
  ),
};

/* ── InputGlyph ───────────────────────────────────────────────────────── */

const KEYS = [
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => `Key${letter}`),
  ..."0123456789".split("").map((digit) => `Digit${digit}`),
  "Space",
  "Enter",
  "Tab",
  "Escape",
  "Backspace",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Mouse1",
  "Mouse2",
  "Mouse3",
];
const PAD = [
  "A",
  "B",
  "X",
  "Y",
  "LB",
  "RB",
  "LT",
  "RT",
  "View",
  "Menu",
  "Cross",
  "Circle",
  "Square",
  "Triangle",
  "L1",
  "R1",
  "L2",
  "R2",
  "Create",
  "Options",
  "LeftStick",
  "RightStick",
  "LeftStickPress",
  "RightStickPress",
  "DpadUp",
  "DpadDown",
  "DpadLeft",
  "DpadRight",
];

function glyphOf(id: string): InputGlyphPart {
  return KEYS.includes(id) ? glyphForKey(id) : glyphFor(id);
}

const INPUT_GLYPH: Playground = {
  title: "InputGlyph",
  invitation: "Press a key, or a button on your controller.",
  gesture: { listen: "glyph" },
  controls: [
    {
      name: "glyph",
      kind: "choice",
      start: "KeyE",
      shown: [
        "KeyE",
        "Space",
        "Mouse1",
        "A",
        "Triangle",
        "LB",
        "RT",
        "LeftStick",
        "DpadUp",
        "Options",
      ],
      values: [
        ...KEYS.map((key) =>
          value(key, `glyphForKey("${key}")`, glyphForKey(key).name)
        ),
        ...PAD.map((control) =>
          value(control, `glyphFor("${control}")`, glyphFor(control).name)
        ),
      ],
    },
  ],
  code: `const open = {{glyph}};

<InputGlyph glyph={open} size="large" />
<Text>
  Press <InputGlyph glyph={open} /> to open the door
</Text>`,
  render: ({ glyph }) => (
    <Box
      direction="column"
      chrome="dark"
      surface="frame"
      fill="face"
      ink="ink"
      width={400}
      height={190}
      gap={26}
      align="center"
      justify="center"
    >
      <InputGlyph glyph={glyphOf(glyph!)} size="large" />
      <Text typeStyle="ui-22-compact">
        Press <InputGlyph glyph={glyphOf(glyph!)} /> to open the door
      </Text>
    </Box>
  ),
};

export const PLAYGROUNDS: Playground[] = [
  BOX,
  TEXT,
  IMAGE,
  SCROLL,
  FIELD,
  PLOT,
  LAYER,
  INPUT_GLYPH,
];

/** The picture of a playground with its controls at `values`, in their order. */
export function playPicture(playground: Playground, values: string[]): string {
  return ["play", playground.title.toLowerCase(), ...values].join("-");
}

/** Every way a playground's controls can stand. */
export function combinations(playground: Playground): string[][] {
  return playground.controls.reduce<string[][]>(
    (before, control) =>
      before.flatMap((values) =>
        control.values.map(({ id }) => [...values, id])
      ),
    [[]],
  );
}

export const PLAY_SPECIMENS: Specimen[] = PLAYGROUNDS.flatMap((playground) =>
  combinations(playground).map((values): Specimen => {
    const set = Object.fromEntries(
      playground.controls.map((control, index) => [
        control.name,
        values[index]!,
      ]),
    );
    return {
      id: playPicture(playground, values),
      title: playground.title,
      about: playground.invitation,
      source: "kit/primitives/primitives.ts",
      names: [playground.title],
      render: () => playground.render(set),
      window: { width: 480, height: 340 },
      language: set.language,
    };
  })
);
