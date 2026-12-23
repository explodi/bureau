/**
 * The primitives: the elements the native view draws itself, which every
 * component of the kit is made out of. The primitives page shows these.
 */
import { type ReactNode, useState } from "react";
import {
  Box,
  Field,
  Image,
  InputGlyph,
  type InputGlyphPart,
  type InputGlyphSize,
  Layer,
  Plot,
  type PlotCommand,
  Scroll,
  Text,
} from "bureau/primitives";
import { glyphFor } from "bureau/kit/input/pad_glyphs.ts";
import { glyphForKey } from "bureau/kit/input/keyboard_prompts.ts";
import type { Specimen, SpecimenGroup } from "./specimen.ts";
import { Plate, Row } from "./plate.tsx";

function BoxPrimitiveSpecimen() {
  const [open, setOpen] = useState(true);
  return (
    <Box direction="column" width={440} surface="frame" fill="face" ink="ink">
      <Box fill="titlebar" ink="titlebar-text" padding={[7, 10]}>
        <Text typeStyle="ui-15-solid">Counter 4</Text>
      </Box>
      <Box gap={12} padding={12}>
        <Box
          grow={1}
          height={110}
          surface="well"
          fill="paper"
          pattern="ledger"
        />
        <Box direction="column" gap={8} width={130}>
          <Box
            role="button"
            look="key"
            height={33}
            align="center"
            justify="center"
            onPress={() =>
              setOpen(!open)}
          >
            <Text typeStyle="ui-15-solid">Stamp</Text>
          </Box>
          <Box
            role="button"
            look="key"
            pressed={open}
            height={33}
            align="center"
            justify="center"
            onPress={() =>
              setOpen(!open)}
          >
            <Text typeStyle="ui-15-solid">Open</Text>
          </Box>
          <Box grow={1} surface="well" fill="paper" pattern="hatch" />
        </Box>
      </Box>
    </Box>
  );
}

function TextPrimitiveSpecimen() {
  return (
    <Plate width={440} gap={12}>
      <Text typeStyle="ui-22-compact">Notice to all residents</Text>
      <Text typeStyle="ui-15-loose" align="justify">
        The clerk's window opens at nine.{" "}
        <Text ink="ink-bad">Bring the blue form</Text>, two photographs and{" "}
        <InputGlyph glyph={glyphForKey("Enter")} />, and mind the third stair.
      </Text>
      <Text typeStyle="ui-15-solid" lines={1} ellipsis>
        Applications received after the bell are read on the following working
        morning, in order
      </Text>
      <Text typeStyle="ui-18-solid" fit={{ minSize: 9 }}>
        This line sets itself smaller and smaller until the whole of it fits
      </Text>
      <Row gap={14}>
        <Text typeStyle="ui-15-solid">市役所</Text>
        <Text typeStyle="ui-15-solid">시청</Text>
        <Text typeStyle="ui-15-solid">Ратуша</Text>
        <Text typeStyle="ui-15-solid">Belediye</Text>
        <Text typeStyle="ui-15-solid">Kaupungintalo</Text>
      </Row>
    </Plate>
  );
}

/** Pictures in a tray, under it the prop they show and what it is for. */
function Tray({ prop, use, wide, children }: {
  prop: string;
  use: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <Box direction="column" gap={7} width={wide ? 264 : 126}>
      <Box
        surface="well"
        fill="paper"
        height={118}
        gap={8}
        align="center"
        justify="center"
      >
        {children}
      </Box>
      <Text typeStyle="ui-15-solid">{prop}</Text>
      <Text typeStyle="ui-13-solid">{use}</Text>
    </Box>
  );
}

function ImagePrimitiveSpecimen() {
  return (
    <Plate padding={16}>
      <Box wrap gap={[16, 12]} width={540}>
        <Tray prop="pixelScale" use="Whole pixels at every size" wide>
          <Image source="/art/duck.png" pixelScale={1} />
          <Image source="/art/duck.png" pixelScale={2} />
          <Image source="/art/duck.png" pixelScale={3} />
        </Tray>
        <Tray prop="outline" use="The one that is chosen" wide>
          <Image source="/art/gum.png" pixelScale={2} />
          <Image
            source="/art/latex.png"
            pixelScale={2}
            outline="db32-blue-sky"
          />
          <Image source="/art/tyre.png" pixelScale={2} />
        </Tray>
        <Tray prop="tint" use="One mark, any ink">
          <Image source="/art/duck_mark.png" pixelScale={2} tint="ink-good" />
          <Image source="/art/duck_mark.png" pixelScale={2} tint="ink-warn" />
          <Image source="/art/duck_mark.png" pixelScale={2} tint="ink-bad" />
        </Tray>
        <Tray prop="silhouette" use="Not yet met">
          <Image source="/art/goose.png" pixelScale={2} silhouette="black" />
        </Tray>
        <Tray prop="stipple" use="Out of reach">
          <Image source="/art/band.png" pixelScale={3} stipple />
        </Tray>
        <Tray prop="shadow" use="Lying on the desk">
          <Image
            source="/art/letter.png"
            pixelScale={3}
            shadow={{ ink: "db32-gray-medium", offset: 6 }}
          />
        </Tray>
      </Box>
    </Plate>
  );
}

function ImageFramesSpecimen() {
  return (
    <Plate direction="row" gap={24} padding={24}>
      <Image source="/art/duck_bob.png" pixelScale={1} />
      <Image
        source="/art/duck_bob.png"
        pixelScale={6}
        frames={{ count: 6, frameMs: 140 }}
      />
    </Plate>
  );
}

function ScrollPrimitiveSpecimen() {
  const files = [
    "Birth certificates",
    "Bridges, small",
    "Building permits",
    "Complaints, answered",
    "Complaints, other",
    "Dog licences",
    "Fountains",
    "Keys, found",
  ];
  return (
    <Plate>
      <Scroll
        direction="column"
        width={320}
        height={170}
        surface="well"
        fill="paper"
        scrollbar="always"
        header={
          <Box fill="face" padding={[6, 10]} width="100%">
            <Text typeStyle="ui-15-solid">Cabinet B to K</Text>
          </Box>
        }
      >
        {files.map((file) => (
          <Box key={file} padding={[8, 10]} shrink={0}>
            <Text typeStyle="ui-15-solid">{file}</Text>
          </Box>
        ))}
      </Scroll>
    </Plate>
  );
}

function FieldPrimitiveSpecimen() {
  const [name, setName] = useState("Ada Lindqvist");
  const [copies, setCopies] = useState("3");
  const [volume, setVolume] = useState("64");
  const [note, setNote] = useState("Second window on the left.\nRing twice.");
  return (
    <Plate width={380} gap={12}>
      <Field value={name} onChange={setName} width={340} height={33} />
      <Field
        kind="number"
        value={copies}
        min={1}
        max={9}
        onChange={setCopies}
        width={90}
        height={33}
      />
      <Field
        kind="range"
        value={volume}
        min={0}
        max={100}
        onChange={setVolume}
        width={340}
        height={33}
      />
      <Field
        kind="multiline"
        value={note}
        onChange={setNote}
        width={340}
        height={72}
      />
    </Plate>
  );
}

function PlotPrimitiveSpecimen() {
  const windows: PlotCommand[] = [44, 86, 128, 238, 280, 322].flatMap((
    x,
    column,
  ) =>
    [0, 1].map((row): PlotCommand => ({
      kind: "rect",
      x,
      y: 128 + row * 34,
      width: 14,
      height: 20,
      ink: (column + row) % 3 === 0 ? "db32-yellow-bright" : "db32-blue-navy",
    }))
  );
  return (
    <Box surface="frame" fill="db32-blue-ice" padding={10}>
      <Plot
        width={380}
        height={210}
        commands={[
          {
            kind: "rect",
            x: 30,
            y: 110,
            width: 320,
            height: 90,
            ink: "db32-white",
          },
          {
            kind: "polygon",
            points: [[20, 110], [50, 84], [330, 84], [360, 110]],
            ink: "db32-red",
            stroke: { ink: "db32-black", width: 2 },
          },
          {
            kind: "rect",
            x: 162,
            y: 30,
            width: 56,
            height: 170,
            ink: "db32-white",
          },
          {
            kind: "polygon",
            points: [[154, 32], [190, 2], [226, 32]],
            ink: "db32-red",
            stroke: { ink: "db32-black", width: 2 },
            crisp: true,
          },
          {
            kind: "wedge",
            x: 190,
            y: 58,
            radius: 17,
            start: 0,
            end: Math.PI * 2,
            ink: "db32-blue-ice",
            stroke: { ink: "db32-black", width: 2 },
          },
          { kind: "move", x: 190, y: 47 },
          { kind: "line", x: 190, y: 58, ink: "db32-black", width: 2 },
          { kind: "line", x: 198, y: 63, ink: "db32-black", width: 2 },
          ...windows,
          {
            kind: "rect",
            x: 178,
            y: 162,
            width: 24,
            height: 38,
            ink: "db32-blue-navy",
          },
          { kind: "dash", lengths: [6, 4] },
          { kind: "move", x: 0, y: 201 },
          { kind: "line", x: 380, y: 201, ink: "db32-black", width: 2 },
        ]}
      />
    </Box>
  );
}

function LayerPrimitiveSpecimen() {
  return (
    <Box width={440} height={200} overflow="hidden" surface="frame">
      <Image source="/art/world.png" pixelScale={2} />
      <Layer anchor={{ kind: "screen", top: 18, left: 18 }} stacking="hud">
        <Box chrome="dark" fill="face" surface="frame" padding={[7, 10]}>
          <Text typeStyle="ui-15-solid" ink="ink">Pinned to a corner</Text>
        </Box>
      </Layer>
      <Layer anchor={{ kind: "screen", top: 78, left: 120 }} stacking="popup">
        <Box fill="face" surface="frame" padding={[7, 10]}>
          <Text typeStyle="ui-15-solid" ink="ink">Over what came before</Text>
        </Box>
      </Layer>
      <Layer
        anchor={{ kind: "screen", top: 98, left: 210 }}
        stacking="attention"
      >
        <Box fill="db32-yellow-bright" surface="frame" padding={[7, 10]}>
          <Text typeStyle="ui-15-solid" ink="db32-black">And over that</Text>
        </Box>
      </Layer>
    </Box>
  );
}

const SIZES: InputGlyphSize[] = [
  "small",
  "legend",
  "hint",
  "toolbar",
  "text",
  "large",
];

function InputGlyphSizesSpecimen() {
  const glyphs: (InputGlyphPart | InputGlyphPart[])[] = [
    glyphFor("A"),
    glyphFor("RT"),
    glyphFor("Menu"),
    glyphFor("LeftStick"),
    glyphFor("DpadUp"),
    glyphForKey("KeyQ"),
    glyphForKey("Space"),
    [glyphFor("LB"), glyphFor("A")],
  ];
  return (
    <Plate>
      {SIZES.map((size) => (
        <Row key={size} gap={12}>
          <Box width={52}>
            <Text typeStyle="ui-14-solid">{size}</Text>
          </Box>
          {glyphs.map((glyph, index) => (
            <InputGlyph key={index} glyph={glyph} size={size} />
          ))}
        </Row>
      ))}
    </Plate>
  );
}

function InputGlyphShapesSpecimen() {
  const shapes: [string, InputGlyphPart[]][] = [
    ["key, space", [glyphForKey("KeyE"), glyphForKey("Space")]],
    ["round", [glyphFor("B"), glyphFor("Circle")]],
    ["pill", [glyphFor("View"), glyphFor("Menu")]],
    ["bumper", [glyphFor("LB"), glyphFor("RB")]],
    ["trigger", [glyphFor("LT"), glyphFor("RT")]],
    ["paddle", [glyphFor("L4"), glyphFor("R4")]],
    ["stick", [glyphFor("LeftStick"), glyphFor("RightStickPress")]],
    ["dpad", [glyphFor("Dpad"), glyphFor("DpadRight")]],
    ["trackpad", [glyphFor("LeftTrackpad"), glyphFor("RightTrackpad")]],
    ["dish", [
      glyphFor("LeftTrackpad", "steam-controller"),
      glyphFor("RightTrackpad", "steam-controller"),
    ]],
    ["touchpad", [glyphFor("Touchpad"), glyphFor("TouchpadPress")]],
    ["mouse", [glyphForKey("Mouse1"), glyphForKey("Mouse3")]],
  ];
  return (
    <Plate>
      <Box wrap gap={[22, 12]} width={536}>
        {shapes.map(([name, glyphs]) => (
          <Box key={name} direction="column" gap={10} width={125}>
            <Row gap={8}>
              {glyphs.map((glyph) => (
                <InputGlyph key={glyph.name} glyph={glyph} size="large" />
              ))}
            </Row>
            <Text typeStyle="ui-14-solid">{name}</Text>
          </Box>
        ))}
      </Box>
    </Plate>
  );
}

function InputGlyphSticksSpecimen() {
  const pushes = [
    { name: "at rest" },
    { name: "up", direction: "up" },
    { name: "down", direction: "down" },
    { name: "left", direction: "left" },
    { name: "right", direction: "right" },
    { name: "across", direction: "horizontal" },
    { name: "up, down", direction: "vertical" },
    { name: "clicked", pressed: true },
  ] as const;
  return (
    <Plate chrome="dark" gap={18}>
      {(["large", "text", "small"] as const).map((size) => (
        <Row key={size} gap={0}>
          {pushes.map(({ name, ...push }) => (
            <Box key={name} width={67} direction="column" gap={8}>
              <InputGlyph
                glyph={{
                  kind: "control",
                  shape: "stick",
                  label: "L",
                  name: `Left stick, ${name}`,
                  ...push,
                }}
                size={size}
              />
              {size === "large" && <Text typeStyle="ui-14-solid">{name}</Text>}
            </Box>
          ))}
        </Row>
      ))}
    </Plate>
  );
}

function InputGlyphStatesSpecimen() {
  const key = glyphForKey("KeyF");
  return (
    <Box direction="column" gap={12}>
      {([undefined, "dark"] as const).map((chrome) => (
        <Plate key={chrome ?? "light"} chrome={chrome} direction="row" gap={18}>
          <InputGlyph glyph={key} size="large" />
          <InputGlyph glyph={key} size="large" waiting />
          <InputGlyph
            glyph={{ kind: "keycap", label: "Not set", name: "Not set" }}
            size="large"
            unbound
          />
          <InputGlyph glyph={glyphFor("3", "numbered")} size="large" />
          <InputGlyph glyph={glyphFor("4", "numbered")} size="large" />
          <InputGlyph
            glyph={glyphFor("A")}
            size="large"
            inks={{ face: "db32-blue-navy", ink: "db32-white" }}
          />
        </Plate>
      ))}
    </Box>
  );
}

const primitive = (
  name: string,
  about: string,
  render: () => ReactNode,
  rest: Partial<Specimen> = {},
): Specimen => ({
  id: `primitive-${name.toLowerCase()}`,
  title: name,
  about,
  source: "kit/primitives/primitives.ts",
  names: [name],
  render,
  window: { width: 1000, height: 700 },
  ...rest,
});

export const PRIMITIVES: SpecimenGroup = {
  id: "primitives",
  title: "Primitives",
  about:
    "The elements the native view draws itself. Every component of the kit is made out of these.",
  specimens: [
    primitive(
      "Box",
      "A rectangle that lays out what it holds. It carries the ground, the bevel and the pattern, takes the press, the key and the focus, and says which chrome everything inside it wears.",
      BoxPrimitiveSpecimen,
    ),
    primitive(
      "Text",
      "A paragraph, shaped by HarfBuzz and broken by the rules of its language. A `Text` inside a `Text` is a run of it, and a glyph, a picture or a field can stand in the line.",
      TextPrimitiveSpecimen,
    ),
    primitive(
      "Image",
      "A PNG at a whole number of screen pixels to each of its own, or an SVG at any size. One file serves for the thing itself and for the thing chosen, out of reach or not yet found.",
      ImagePrimitiveSpecimen,
    ),
    primitive(
      "Image",
      "An animation is one PNG, its frames one under another. `frames` says how many there are and how long each is shown, and the native view plays them without running any JavaScript.",
      ImageFramesSpecimen,
      {
        id: "primitive-image-frames",
        title: "Its frames",
        frames: 6,
        frameMs: 140,
      },
    ),
    primitive(
      "Scroll",
      "A view over something longer than itself, moved by a wheel, a finger, the arrows or a stick. Its header stays at the top while the rest passes under it.",
      ScrollPrimitiveSpecimen,
    ),
    primitive(
      "Field",
      "Somewhere to put a value: a line of text, a number, a range or several lines. The caret, the selection, the clipboard and the input method are handled in C++.",
      FieldPrimitiveSpecimen,
    ),
    primitive(
      "Plot",
      "A drawing made of commands: lines, rectangles, polygons, wedges, engravings, words. The kit's charts are plots, and so is this town hall.",
      PlotPrimitiveSpecimen,
    ),
    primitive(
      "Layer",
      "Lifts what it holds out of its place, above the rest, and pins it: to the screen's edges, to the pointer, or to a point in the game's world.",
      LayerPrimitiveSpecimen,
    ),
    primitive(
      "InputGlyph",
      "The key, button, stick or chord a player should press, drawn as the thing under their finger. Its parts are drawn for the pixels they land on, so a cap at 14 pixels is as clear as one at 32.",
      InputGlyphSizesSpecimen,
    ),
    primitive(
      "InputGlyph",
      "Each shape is the control's own. A bumper rounds its outer shoulder, a trigger slopes away from the finger, and a paddle turns at the foot.",
      InputGlyphShapesSpecimen,
      { id: "primitive-inputglyph-shapes", title: "Its shapes" },
    ),
    primitive(
      "InputGlyph",
      "A stick is a cap in a well. Pushed, the cap leans to the edge and an arrowhead stands beside it, so the direction still reads at the smallest size. Clicked, it goes dark, because moving a stick and pressing it are different things to ask of a player.",
      InputGlyphSticksSpecimen,
      { id: "primitive-inputglyph-sticks", title: "Its sticks" },
    ),
    primitive(
      "InputGlyph",
      "A cap blinks while the game listens for a new key and leaves an empty slot when nothing is bound. `inks` colours one, for a kiosk's numbered buttons or a game's own look.",
      InputGlyphStatesSpecimen,
      {
        id: "primitive-inputglyph-states",
        title: "Its states and inks",
        frames: 2,
        frameMs: 240,
      },
    ),
  ],
};
