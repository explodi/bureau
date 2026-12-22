/**
 * A racing game's garage, for the home page to dress four ways: in Bureau's
 * own looks and in the three of looks/. It asks only for roles, so
 * nothing here knows which one it is wearing.
 */
import { useState } from "react";
import { Box, InputGlyph, Plot, Text } from "bureau/primitives";
import type { PlotCommand, Point } from "bureau/primitives";
import type { ThemeInk } from "bureau/kit/tokens.ts";
import { Button } from "bureau/kit/Bureau.tsx";
import { List, ListLabel, ListRow } from "bureau/kit/List.tsx";
import { Meter } from "bureau/kit/Meter.tsx";
import { Segmented } from "bureau/kit/Segmented.tsx";
import { glyphFor } from "bureau/kit/input/pad_glyphs.ts";
import type { Specimen } from "./specimen.ts";

const SHELVES = [
  { id: "engine", label: "Engine" },
  { id: "tyres", label: "Tyres" },
  { id: "aero", label: "Aero" },
];

const PARTS = [
  { name: "High-lift camshafts", maker: "Tenmei", price: "2,500" },
  { name: "Twin-scroll turbo", maker: "Oberth & Co", price: "6,800" },
  { name: "Forged pistons", maker: "Tenmei", price: "2,200" },
  { name: "Side-exit exhaust", maker: "Officina Volta", price: "Fitted" },
  { name: "Lightened flywheel", maker: "Oberth & Co", price: "1,400" },
];

const FIGURES = [
  ["Top speed", "268", 0.81],
  ["Power", "340", 0.68],
  ["Grip", "0.97", 0.54],
] as const;

/* ── The car: a few faces, turned and seen from above the kerb ────────── */

/** Metres from the middle of the car: toward its tail, up, toward us. */
type Corner = readonly [x: number, y: number, z: number];

const YAW = 0.66;
const PITCH = 0.3;
const DISTANCE = 9;

function projected([x, y, z]: Corner): Point {
  const across = x * Math.cos(YAW) + z * Math.sin(YAW);
  const toward = z * Math.cos(YAW) - x * Math.sin(YAW);
  const up = y * Math.cos(PITCH) - toward * Math.sin(PITCH);
  const near = toward * Math.cos(PITCH) + y * Math.sin(PITCH);
  const scale = 930 / (DISTANCE - near);
  return [298 + across * scale, 188 - up * scale];
}

const mirrored = ([x, y, z]: Corner): Corner => [x, y, -z];
/** The face between an edge on our side and the same edge on the far one. */
const across = (a: Corner, b: Corner) => [a, b, mirrored(b), mirrored(a)];

function panel(corners: Corner[], ink: ThemeInk): PlotCommand {
  return {
    kind: "polygon",
    points: corners.map(projected),
    ink,
    stroke: { ink: "ink", width: 1.5 },
  };
}

/** A round face with a rim: a disc of ink, and a smaller one over it. */
function disc(
  at: (angle: number, radius: number) => Corner,
  radius: number,
  rim: number,
  ink: ThemeInk,
): PlotCommand[] {
  const filled = (size: number, fill: ThemeInk): PlotCommand => ({
    kind: "polygon",
    points: Array.from(
      { length: 64 },
      (_, index) => projected(at(index / 32 * Math.PI, size)),
    ),
    ink: fill,
  });
  return [filled(radius, "ink"), filled(radius - rim, ink)];
}

function wheel(x: number): PlotCommand[] {
  const at = (angle: number, radius: number): Corner => [
    x + Math.cos(angle) * radius,
    0.33 + Math.sin(angle) * radius,
    0.9,
  ];
  return [
    ...disc(at, 0.35, 0.02, "paper"),
    ...disc(at, 0.23, 0.02, "titlebar"),
  ];
}

function car(): PlotCommand[] {
  const toe: Corner = [-2.15, 0.2, 0.8];
  const nose: Corner = [-2.2, 0.5, 0.78];
  const scuttle: Corner = [-0.75, 0.82, 0.86];
  const front: Corner = [0.05, 1.22, 0.64];
  const back: Corner = [0.95, 1.24, 0.64];
  const deck: Corner = [1.55, 0.92, 0.84];
  const tail: Corner = [2.15, 0.94, 0.8];
  const heel: Corner = [2.1, 0.24, 0.84];
  const floor = (angle: number, radius: number): Corner => [
    Math.cos(angle) * radius,
    0,
    Math.sin(angle) * radius,
  ];
  const lamp = (from: number, to: number): Corner[] => [
    [-2.18, 0.4, from],
    [-2.18, 0.4, to],
    [-2.2, 0.5, to],
    [-2.2, 0.5, from],
  ];
  const strut = (z: number): Corner[] => [
    [1.95, 0.93, z],
    [2.1, 0.94, z],
    [2.15, 1.3, z],
    [2, 1.28, z],
  ];
  return [
    ...disc(floor, 2.45, 0.015, "paper"),
    ...disc(floor, 2.2, 0.01, "paper"),
    panel(across(toe, nose), "face"),
    panel(lamp(0.76, 0.36), "titlebar"),
    panel(lamp(-0.36, -0.76), "titlebar"),
    panel(across(nose, scuttle), "face"),
    // Two stripes, from the nose over the roof.
    panel([[-2.2, 0.5, 0.34], [-0.75, 0.82, 0.36], [-0.75, 0.82, 0.12], [
      -2.2,
      0.5,
      0.12,
    ]], "titlebar"),
    panel(across(scuttle, front), "shade"),
    panel(across(front, back), "face"),
    panel(across(back, deck), "shade"),
    panel(across(deck, tail), "face"),
    panel(strut(-0.7), "face"),
    panel([toe, nose, scuttle, deck, tail, heel], "face"),
    panel([scuttle, front, back, deck], "face"),
    panel([[-0.62, 0.85, 0.86], front, [0.42, 1.23, 0.64], [
      0.42,
      0.87,
      0.86,
    ]], "shade"),
    panel([
      [0.52, 0.87, 0.86],
      [0.52, 1.23, 0.64],
      back,
      [1.45, 0.92, 0.85],
    ], "shade"),
    panel([[-1.0, 0.3, 0.83], [1.0, 0.3, 0.83], [1.0, 0.42, 0.84], [
      -1.0,
      0.42,
      0.84,
    ]], "titlebar"),
    ...wheel(-1.45),
    ...wheel(1.42),
    panel(strut(0.7), "face"),
    panel(across([1.85, 1.29, 0.86], [2.3, 1.36, 0.86]), "titlebar"),
  ];
}

/* ── The screen ───────────────────────────────────────────────────────── */

export function Garage() {
  const [shelf, setShelf] = useState("engine");
  const [chosen, setChosen] = useState(1);
  return (
    <Box
      direction="column"
      width={1040}
      height={576}
      overflow="hidden"
      fill="chart-well"
      pattern="ledger"
      ink="ink"
    >
      <Box fill="titlebar" ink="titlebar-text" surface="titlebar" padding={14}>
        <Text typeStyle="ui-22-compact">Heron RS Turbo</Text>
        <Box grow={1} />
        <Text typeStyle="ui-22-compact">12,400 CR</Text>
      </Box>

      <Box gap={24} padding={24}>
        <Box direction="column" surface="frame" fill="face" width={384}>
          <Segmented segments={SHELVES} activeId={shelf} onSelect={setShelf} />
          <List>
            {PARTS.map((part, index) => (
              <ListRow
                key={part.name}
                selected={index === chosen}
                ring="none"
                height={62}
                onClick={() => setChosen(index)}
              >
                <ListLabel title={part.name} subtitle={part.maker} />
                <Text typeStyle="ui-15-solid">{part.price}</Text>
              </ListRow>
            ))}
          </List>
          <Box gap={10} padding={12}>
            <Button>Fit part</Button>
            <Button>Test drive</Button>
          </Box>
        </Box>

        <Box direction="column" gap={12} grow={1}>
          <Plot width={584} height={300} commands={car()} />
          <Box
            direction="column"
            surface="frame"
            fill="face"
            padding={14}
            gap={12}
          >
            {FIGURES.map(([label, reading, value]) => (
              <Box key={label} align="center" gap={12}>
                <Box width={104}>
                  <Text typeStyle="ui-15-solid">{label}</Text>
                </Box>
                <Box width={44}>
                  <Text typeStyle="ui-15-solid" ink="ink-neutral">
                    {reading}
                  </Text>
                </Box>
                <Box direction="column" grow={1}>
                  <Meter value={value} />
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      <Box gap={24} padding={[0, 24, 20, 24]} align="center">
        <Text typeStyle="ui-18-solid">
          <InputGlyph glyph={glyphFor("A")} /> Fit
        </Text>
        <Text typeStyle="ui-18-solid">
          <InputGlyph glyph={glyphFor("RB")} /> Next shelf
        </Text>
        <Box grow={1} />
        <Text typeStyle="ui-18-solid">
          Race <InputGlyph glyph={glyphFor("Menu")} />
        </Text>
      </Box>
    </Box>
  );
}

/** The racing game's looks, each a file in looks/. */
export const GARAGE_LOOKS = ["speedway", "chrome", "midnight"] as const;

export const GARAGE_SPECIMENS: Specimen[] = [undefined, ...GARAGE_LOOKS].map((
  look,
) => ({
  id: look ? `garage-${look}` : "garage",
  title: "A racing game's garage",
  about: "One screen, dressed by the looks it is given.",
  source: "kit/tokens.ts",
  names: ["BUREAU_TOKENS"],
  render: Garage,
  window: { width: 1048, height: 584 },
  looks: look && `site/specimens/looks/${look}.ts`,
}));
