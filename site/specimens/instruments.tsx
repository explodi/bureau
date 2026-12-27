/** Instruments, the HUD's keys and the kit's moving parts. */
import { type ReactNode, useState } from "react";
import {
  Box,
  Image,
  type Ink,
  Plot,
  type PlotCommand,
  Text,
} from "bureau/primitives";
import { CloseButton } from "bureau/kit/Bureau.tsx";
import {
  Instrument,
  InstrumentBody,
  InstrumentFooter,
  InstrumentFooterActions,
  InstrumentFooterInfo,
  InstrumentFooterLine,
  InstrumentHeader,
  InstrumentMainKey,
  InstrumentMetric,
  InstrumentRowRemoveKey,
  InstrumentScoreHeader,
  InstrumentSection,
} from "bureau/kit/Instrument.tsx";
import { useInstrumentStack } from "bureau/kit/instrument_stack.ts";
import { HudKey, HudKeyRow } from "bureau/kit/HudKey.tsx";
import {
  TOUCH_DRAWER_PICTURE_SIZE,
  TouchDrawer,
} from "bureau/kit/TouchDrawer.tsx";
import { GlitchText } from "bureau/kit/GlitchText.tsx";
import { RainbowWave } from "bureau/kit/RainbowWave.tsx";
import { Conveyor } from "bureau/kit/Conveyor.tsx";
import { FlipBook } from "bureau/kit/FlipBook.tsx";
import { FadeToBlack } from "bureau/kit/FadeToBlack.tsx";
import { Badge } from "bureau/kit/Badge.tsx";
import { Stamp } from "bureau/kit/Readouts.tsx";
import { StatList } from "bureau/kit/StatList.tsx";
import { List, ListLabel, ListRow } from "bureau/kit/List.tsx";
import { Segmented } from "bureau/kit/Segmented.tsx";
import type { SpecimenGroup } from "./specimen.ts";
import { Plate } from "./plate.tsx";

/**
 * Pixel art a game would load from its own files (`/hud/pause.png`), kept
 * here as data so the pictures need none.
 */
const ART = {
  pause:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAAJklEQVR42mNgoBVgZGBgYPj///9/uAAjIyOMjS7ORIrJw14x7QAAI3IIDs9rSpAAAAAASUVORK5CYII=",
  play:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAANElEQVR42mNgIBf8////Pz55JlI0MJFiAxMpTmIixQ94FTMyMjISpRhdIU7F2BSSHM4kAQCJ7hgDm2/lDQAAAABJRU5ErkJggg==",
  fast:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAALUlEQVR42mNgoCn4////f2LEmEjRwESKDUykOAlDMSMjIyMuMSZiFZIcGrQDAALsJ/MvNWATAAAAAElFTkSuQmCC",
  layers:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAASklEQVR42mNkQAPReQ//M+AATAwkAEYYI/7sE5wm/ln4l3STWX5/MoOaGIQhmXJ7HfluJs0ZxChaOkmekfSgQ3gQE7DynWIk280A2uwTIvowg1wAAAAASUVORK5CYII=",
  mail:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAAQklEQVR42mNgIAEw/v///z+xipkYGBgY5qzbgVcRXP4/FMxeu/0/NoAszoBLAhufAZdJ2GxiIGQ1MiA9NGiimCQAAByOtGNJ2Gg8AAAAAElFTkSuQmCC",
  chart:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAAQUlEQVR42mNgoCbI2mfwP2ufwX8GBgYGJlI0YlX8+5PZ/9+fzP4TpZigyTfDk//fDE/+T7Iz6K+Y8f////8ZaAEAXtsUIoVX7t8AAAAASUVORK5CYII=",
  bell:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAATElEQVR42mNgwALuF6r9xybOiC7w+5MZXCEr3ykUeSZcCrHZwMRAAiBPMboTGBgYGGQaBVCcQrrJ2EzFZjojrjClGDDiiz3F/lso8gA9mx8Z68cWaAAAAABJRU5ErkJggg==",
  cottage:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAoklEQVR42mNgoCVYY2T0f42R0X8YPzIs6H9kWNB/ZDVM+DRjY6MDJkKaCRnCSKxCZBBy7hwjVhcQoxldHROpmtHVMzIwMDDcDE/+T25Mwf1yc0EaSYaIKpswCNmmMaKEQZtuHUObbh1OTdjkmfDZsm3bVYZt267idQkLMqfqchNexdjkmShN7hQbwDjzacD/izcfkKVZX12BgdE7U/8/JS4AAJR5N9UQleNWAAAAAElFTkSuQmCC",
} as const;

/** A number below `count` that a place on the map always rolls. */
function roll(x: number, y: number, count: number) {
  return (((x * 73856093) ^ (y * 19349663)) >>> 0) % count;
}

/** Roofs seen from above: the slope towards the light, then the one away. */
const ROOFS: ReadonlyArray<readonly [Ink, Ink]> = [
  ["db32-red-pink", "db32-red"],
  ["db32-tan", "db32-brown"],
  ["db32-gray-light", "db32-gray-medium"],
  ["db32-skin", "db32-tan"],
  ["db32-cyan-bright", "db32-blue-slate"],
];

/**
 * What the game draws under its HUD, standing in for it here: blocks of
 * houses and parks between streets, seen from above.
 */
function World(
  { width, height, children }: {
    width: number;
    height: number;
    children?: ReactNode;
  },
) {
  const block = 96;
  const street = 14;
  const lot = (block - street) / 2;
  const commands: PlotCommand[] = [];
  /** A roof or a crown of leaves, its shadow cast down and to the right. */
  const raise = (
    x: number,
    y: number,
    width: number,
    height: number,
    [lit, shade]: readonly [Ink, Ink],
  ) => {
    const ridge = Math.round(height / 2);
    commands.push(
      { kind: "rect", x: x + 3, y: y + 3, width, height, ink: "db32-slate" },
      { kind: "rect", x, y, width, height: ridge, ink: lit },
      {
        kind: "rect",
        x,
        y: y + ridge,
        width,
        height: height - ridge,
        ink: shade,
      },
    );
  };
  for (let column = 0; column * block < width; column++) {
    for (let row = 0; row * block < height; row++) {
      const left = column * block + street;
      const top = row * block + street;
      const isPark = roll(column, row, 5) === 0;
      commands.push({
        kind: "rect",
        x: left,
        y: top,
        width: block - street,
        height: block - street,
        ink: isPark ? "db32-green-teal" : "db32-green-olive",
      });
      for (let index = 0; index < 4; index++) {
        const across = index % 2;
        const down = Math.floor(index / 2);
        const x = left + across * lot;
        const y = top + down * lot;
        const kind = roll(column * 2 + across, row * 2 + down, 8);
        if (isPark) {
          const tree = ["db32-green-lime", "db32-green"] as const;
          raise(x + 8 + kind * 2, y + 6 + (kind % 3) * 4, 14, 14, tree);
          continue;
        }
        const roof = ROOFS[kind];
        if (!roof) continue;
        const wide = 24 + (kind % 3) * 5;
        const deep = 30 - (kind % 2) * 8;
        raise(x + (lot - wide) / 2, y + (lot - deep) / 2, wide, deep, roof);
      }
    }
  }
  return (
    // Out over the specimen's 4px margin to the window's edges, where the
    // HUD pins itself.
    <Box
      margin={-4}
      width={width}
      height={height}
      fill="db32-gray-dark"
      overflow="hidden"
    >
      <Box position="absolute" inset={{ top: 0, left: 0 }}>
        <Plot width={width} height={height} commands={commands} />
      </Box>
      {children}
    </Box>
  );
}

type Speed = "paused" | "normal" | "fast";

function PowerStationSpecimen() {
  const [selected, setSelected] = useState(true);
  const [level, setLevel] = useState(2);
  const [speed, setSpeed] = useState<Speed>("normal");
  return (
    <World width={800} height={480}>
      {selected && (
        <Instrument>
          <InstrumentScoreHeader
            heading="Power station"
            badge={<Stamp glyph large tone="good">B</Stamp>}
            facts={[
              { text: `Level ${level}` },
              { text: "Running hot", tone: "warn" },
            ]}
            right={
              <CloseButton
                label="Close"
                onPress={() => setSelected(false)}
              />
            }
          />
          <InstrumentBody>
            <InstrumentSection title="Output">
              <StatList
                items={[
                  { label: "Generating", value: "412 MW" },
                  { label: "Demand", value: "468 MW" },
                  { label: "Imported", value: "56 MW", ink: "ink-warn" },
                ]}
              />
            </InstrumentSection>
            <InstrumentSection title="Plant" last>
              <StatList
                items={[
                  { label: "Workers", value: "86 of 90" },
                  { label: "Coal in store", value: "9 days" },
                  { label: "Smoke", value: "1.2 kt a month" },
                ]}
              />
            </InstrumentSection>
          </InstrumentBody>
          <InstrumentFooter actionable>
            <InstrumentFooterInfo>
              <InstrumentFooterLine>
                Upkeep $2,400 a month
              </InstrumentFooterLine>
            </InstrumentFooterInfo>
            <InstrumentFooterActions>
              <InstrumentMainKey onPress={() => setLevel(level + 1)}>
                Upgrade
              </InstrumentMainKey>
            </InstrumentFooterActions>
          </InstrumentFooter>
        </Instrument>
      )}
      <HudKeyRow side="left">
        <HudKey
          icon={ART.pause}
          pressed={speed === "paused"}
          onPress={() => setSpeed("paused")}
        />
        <HudKey
          icon={ART.play}
          pressed={speed === "normal"}
          onPress={() => setSpeed("normal")}
        />
        <HudKey
          icon={ART.fast}
          pressed={speed === "fast"}
          onPress={() => setSpeed("fast")}
        />
      </HudKeyRow>
      <HudKeyRow side="right">
        <HudKey icon={ART.layers} />
        <HudKey icon={ART.chart} />
        <HudKey icon={ART.mail}>
          <Badge>3</Badge>
        </HudKey>
      </HudKeyRow>
    </World>
  );
}

function InstrumentHeadersSpecimen() {
  const stack = useInstrumentStack();
  return (
    <Box direction="column" gap={12}>
      <Instrument inline>
        <InstrumentHeader heading="Public works" />
      </Instrument>
      <Instrument inline>
        <InstrumentHeader heading="Buy buses" back={stack.pop} />
      </Instrument>
      <Instrument inline>
        <InstrumentScoreHeader
          heading="Health"
          badge={<Stamp glyph large tone="good">A</Stamp>}
          facts={[{ text: "3 clinics" }, { text: "No waiting list" }]}
        />
      </Instrument>
      <Instrument inline>
        <InstrumentScoreHeader
          heading="Line 4"
          badge={<Stamp glyph large>4</Stamp>}
          facts={[{ text: "1 stop" }, { text: "Needs 2", tone: "warn" }]}
          back={stack.pop}
        />
      </Instrument>
    </Box>
  );
}

const BOATS = [
  { id: "tug", name: "Harbour tug", count: 2, about: "2 at work · 12 crew" },
  { id: "ferry", name: "Ferry", count: 3, about: "3 at work · 240 seats" },
  { id: "barge", name: "Cargo barge", count: 1, about: "Idle at the quay" },
];

function FleetSpecimen() {
  const [tab, setTab] = useState<"routes" | "fleet">("fleet");
  const [chosen, setChosen] = useState("ferry");
  const [boats, setBoats] = useState(6);
  return (
    <Instrument inline>
      <InstrumentHeader heading="Harbour" />
      <Segmented
        segments={[
          { id: "routes", label: "Routes" },
          { id: "fleet", label: "Fleet" },
        ]}
        activeId={tab}
        onSelect={setTab}
      />
      <InstrumentBody>
        <List>
          {BOATS.map((boat) => (
            <ListRow
              key={boat.id}
              selected={boat.id === chosen}
              onClick={() => setChosen(boat.id)}
              actions={
                <InstrumentRowRemoveKey
                  onBand={false}
                  mark="minus"
                  onPress={() => setBoats(boats - 1)}
                  tooltip={<Text>Sell the oldest</Text>}
                />
              }
            >
              <ListLabel
                title={boat.name}
                titleNote={`×${boat.count}`}
                subtitle={boat.about}
                subtitleTone={boat.id === "barge" ? "warn" : undefined}
              />
            </ListRow>
          ))}
        </List>
      </InstrumentBody>
      <InstrumentFooter actionable>
        <InstrumentFooterInfo>
          <InstrumentFooterLine>{`${boats} boats`}</InstrumentFooterLine>
          <InstrumentFooterLine tone="warn">1 idle</InstrumentFooterLine>
        </InstrumentFooterInfo>
        <InstrumentFooterActions>
          <InstrumentMainKey onPress={() => setBoats(boats + 1)}>
            Buy a boat
          </InstrumentMainKey>
        </InstrumentFooterActions>
      </InstrumentFooter>
    </Instrument>
  );
}

function InstrumentFootersSpecimen() {
  const [pumps, setPumps] = useState(4);
  const [lines, setLines] = useState(3);
  return (
    <Box direction="column" gap={12}>
      <Instrument inline>
        <InstrumentHeader heading="Parks" />
        <InstrumentFooter>
          <InstrumentMetric label="Homes by a park" value="64%" tone="good" />
        </InstrumentFooter>
      </Instrument>
      <Instrument inline>
        <InstrumentHeader heading="Water" />
        <InstrumentFooter actionable>
          <InstrumentFooterInfo>
            <InstrumentFooterLine>{`${pumps} pumps`}</InstrumentFooterLine>
            <InstrumentFooterLine tone="warn">
              Low pressure
            </InstrumentFooterLine>
          </InstrumentFooterInfo>
          <InstrumentFooterActions>
            <InstrumentMainKey onPress={() => setPumps(pumps + 1)}>
              Build a pump
            </InstrumentMainKey>
          </InstrumentFooterActions>
        </InstrumentFooter>
      </Instrument>
      <Instrument inline>
        <InstrumentHeader heading={`Tram line ${lines}`} />
        <InstrumentFooter actionable>
          <InstrumentFooterActions>
            <InstrumentMainKey danger onPress={() => setLines(lines - 1)}>
              Remove line
            </InstrumentMainKey>
          </InstrumentFooterActions>
        </InstrumentFooter>
      </Instrument>
    </Box>
  );
}

function HudKeysSpecimen() {
  const [paused, setPaused] = useState(false);
  const [fastForward, setFastForward] = useState(false);
  const [layersShown, setLayersShown] = useState(true);
  return (
    <World width={620} height={160}>
      <HudKeyRow side="left">
        <HudKey
          icon={paused ? ART.play : ART.pause}
          onPress={() => setPaused(!paused)}
        />
        <HudKey
          icon={ART.fast}
          held={fastForward}
          onHold={(phase) => setFastForward(phase === "start")}
        />
      </HudKeyRow>
      <HudKeyRow side="right">
        <HudKey
          icon={ART.layers}
          pressed={layersShown}
          onPress={() => setLayersShown(!layersShown)}
        />
        <HudKey
          id="letters"
          icon={ART.mail}
          tooltip={<Text>3 unread letters</Text>}
        >
          <Badge>3</Badge>
        </HudKey>
        <HudKey icon={ART.bell} />
        <HudKey icon={ART.chart} disabled />
      </HudKeyRow>
    </World>
  );
}

function TouchDrawerSpecimen() {
  const [section, setSection] = useState<"homes" | "shops" | "farms">("homes");
  const [index, setIndex] = useState(1);
  const [open, setOpen] = useState(true);
  const count = 5;
  if (!open) return null;
  return (
    <Box width={640}>
      <TouchDrawer
        title="Buildings"
        tabs={[
          { id: "homes", label: "Homes" },
          { id: "shops", label: "Shops" },
          { id: "farms", label: "Farms" },
        ]}
        activeTab={section}
        onSelectTab={setSection}
        name="Cottage"
        picture={
          <Image
            source={ART.cottage}
            width={TOUCH_DRAWER_PICTURE_SIZE}
            height={TOUCH_DRAWER_PICTURE_SIZE}
          />
        }
        place={{ index, count }}
        onStep={(step) => setIndex((index + step + count) % count)}
        onTake={() => setOpen(false)}
        onClose={() => setOpen(false)}
        figures={
          <StatList
            items={[
              { label: "Cost", value: "$12,000" },
              { label: "Residents", value: "4" },
              { label: "Upkeep", value: "$40 a month" },
            ]}
          />
        }
      >
        <Text>Two storeys and a garden, for a family of four.</Text>
        <Text>Needs a road beside it and running water.</Text>
      </TouchDrawer>
    </Box>
  );
}

function GlitchTextSpecimen() {
  return (
    <Instrument inline>
      <InstrumentScoreHeader
        heading="Treasury"
        badge={<Stamp glyph large tone="bad">F</Stamp>}
        facts={[{ text: "Taxes due Friday" }, { text: "3 loans" }]}
        scrambled
      />
      <InstrumentBody>
        <InstrumentSection title="Balance" last>
          <Box typeStyle="mono-26-bold-solid">
            <FlipBook
              frameMs={100}
              frame={() => <GlitchText text="$1,250,000" intensity={0.6} />}
            />
          </Box>
          <Text typeStyle="ui-13-solid" ink="ink-warn">
            Locked until the ransom is paid.
          </Text>
        </InstrumentSection>
      </InstrumentBody>
    </Instrument>
  );
}

function RainbowWaveSpecimen() {
  return (
    <Plate chrome="dark" gap={4}>
      <Text typeStyle="ui-12-caps-solid" ink="ink-neutral">
        Population milestone
      </Text>
      <Box align="baseline" gap={8}>
        <RainbowWave text="10,000" typeStyle="bold-pixels-32-solid" />
        <Text typeStyle="ui-18-solid">residents</Text>
      </Box>
    </Plate>
  );
}

/** A log seen from the side, its cut end towards the saw. */
function Log() {
  return (
    <Box>
      <Box width={16} height={8} fill="db32-brown" />
      <Box width={4} height={8} fill="db32-tan" />
    </Box>
  );
}

/** Two planks off the saw, stacked. */
function Planks() {
  return (
    <Box direction="column" gap={2}>
      <Box width={22} height={3} fill="db32-skin" />
      <Box width={22} height={3} fill="db32-skin" />
    </Box>
  );
}

function ConveyorSpecimen() {
  return (
    <Instrument inline>
      <InstrumentHeader heading="Sawmill" />
      <InstrumentBody>
        <InstrumentSection title="Logs in">
          <Box fill="db32-gray-dark" padding={[4, 0]}>
            <Conveyor
              direction="right"
              length={256}
              across={8}
              pitch={32}
              speed={40}
              marks={[<Log key="log" />]}
            />
          </Box>
          <StatList items={[{ label: "From the forest", value: "48 a day" }]} />
        </InstrumentSection>
        <InstrumentSection title="Planks out" last>
          <Box fill="db32-gray-dark" padding={[4, 0]}>
            <Conveyor
              direction="right"
              length={256}
              across={8}
              pitch={32}
              speed={80}
              marks={[<Planks key="planks" />]}
            />
          </Box>
          <StatList items={[{ label: "To the joinery", value: "190 a day" }]} />
        </InstrumentSection>
      </InstrumentBody>
    </Instrument>
  );
}

/** Where a die's pips stand on its three-by-three grid, for 1 to 6. */
const PIPS = [
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
];

/** A die showing `pips`, from 1 to 6. */
function Die({ pips }: { pips: number }) {
  const commands: PlotCommand[] = [
    { kind: "rect", x: 0, y: 0, width: 40, height: 40, ink: "db32-black" },
    { kind: "rect", x: 2, y: 2, width: 36, height: 36, ink: "db32-white" },
    ...(PIPS[pips - 1] ?? []).map(([x = 0, y = 0]): PlotCommand => ({
      kind: "rect",
      x: 7 + x * 10,
      y: 7 + y * 10,
      width: 6,
      height: 6,
      ink: "db32-black",
    })),
  ];
  return <Plot width={40} height={40} commands={commands} />;
}

function FlipBookSpecimen() {
  return (
    <Plate chrome="dark" direction="row" gap={16}>
      <FlipBook frameMs={120} frame={(index) => <Die pips={index + 1} />} />
      <Box direction="column" gap={4}>
        <Text typeStyle="ui-14-solid">Rolling for initiative</Text>
        <Text typeStyle="ui-12-solid" ink="dark">
          The highest roll moves first.
        </Text>
      </Box>
    </Plate>
  );
}

function FadeToBlackSpecimen() {
  return (
    <World width={420} height={240}>
      <FadeToBlack />
    </World>
  );
}

export const INSTRUMENTS: SpecimenGroup = {
  id: "instruments",
  title: "Instruments and motion",
  about:
    "Instruments are the dark panels a game keeps over its world, read at a glance rather than opened: what a selected building is doing, how a district is served, a fleet to buy into. They are built from parts with fixed metrics and pin themselves to the screen's corners beside the HUD's keys. The moving parts after them are run by the host on its own clock, so React renders nothing from one frame to the next.",
  specimens: [
    {
      id: "instrument",
      title: "Instrument",
      about:
        "A panel pinned over the game's world, 280px wide at the top-right corner unless it is given an `anchor`, its body shrinking first so the header and footer never clip. It is assembled from a header, a scrolling body of sections and a footer, and everything inside it takes the dark chrome with no change of its own.",
      source: "kit/Instrument.tsx",
      names: [
        "Instrument",
        "InstrumentScoreHeader",
        "InstrumentBody",
        "InstrumentSection",
        "InstrumentFooter",
        "InstrumentFooterInfo",
        "InstrumentFooterLine",
        "InstrumentFooterActions",
        "InstrumentMainKey",
      ],
      render: PowerStationSpecimen,
      window: { width: 800, height: 480 },
    },
    {
      id: "instrument-headers",
      title: "Instrument headers",
      about:
        "`InstrumentHeader` is the 33px bar of a view with nothing to report but its name. `InstrumentScoreHeader` stays 44px with or without its badge and sets the view's status as facts on one line, a fact with a `tone` read as a verdict. `back` puts a `BackKey` at the left, as tall as the bar.",
      source: "kit/Instrument.tsx",
      names: ["InstrumentHeader", "InstrumentScoreHeader", "BackKey"],
      render: InstrumentHeadersSpecimen,
    },
    {
      id: "instrument-list",
      title: "Instrument with a list",
      about:
        "A body of rows the player picks from, with a `Segmented` strip between the header and the body so it never scrolls away. `InstrumentRowRemoveKey` stands on the hovered or selected row alone, and the footer's `InstrumentMainKey` is the key the pad's Y presses.",
      source: "kit/Instrument.tsx",
      names: ["InstrumentBody", "InstrumentRowRemoveKey", "InstrumentMainKey"],
      render: FleetSpecimen,
    },
    {
      id: "instrument-footers",
      title: "Instrument footers",
      about:
        "The strip under the body, 33px for a reading and 44px with `actionable` for keys. `InstrumentMetric` sets one label and its value, `InstrumentFooterInfo` stacks `InstrumentFooterLine`s at the left, a `warn` line a size smaller, and `InstrumentFooterActions` keeps the keys at the right.",
      source: "kit/Instrument.tsx",
      names: [
        "InstrumentFooter",
        "InstrumentMetric",
        "InstrumentFooterInfo",
        "InstrumentFooterLine",
        "InstrumentFooterActions",
        "InstrumentMainKey",
      ],
      render: InstrumentFootersSpecimen,
    },
    {
      id: "hud-key",
      title: "HudKey",
      about:
        "The square keys in the HUD's bottom corners: a picture on a see-through checkerboard face that turns solid while the key is `pressed` or held. A `HudKeyRow` pins its keys to one corner and lets the gaps between them through to the world. A disabled key stipples only its picture, and with a pad in hand `glyph` floats the face button that fires the key above it.",
      source: "kit/HudKey.tsx",
      names: ["HudKey", "HudKeyRow"],
      render: HudKeysSpecimen,
      window: { width: 620, height: 160 },
      hover: "letters",
    },
    {
      id: "touch-drawer",
      title: "TouchDrawer",
      about:
        "The dock's drawer for a finger, which cannot hover to read a tooltip: it shows one tool at a time, with its name, its copy and its figures in the open. The picture is the key that takes the tool, and the arrows step through the open tab's tools.",
      source: "kit/TouchDrawer.tsx",
      names: ["TouchDrawer"],
      render: TouchDrawerSpecimen,
    },
    {
      id: "glitch-text",
      title: "GlitchText",
      about:
        "Text corrupted with combining marks, symbols and the odd famous glitch, for a system the story says is hacked, without touching the translated strings. It draws a new corruption each time it mounts, so in a `FlipBook` it flickers; a `scrambled` score header glitches its facts and keeps its heading readable.",
      source: "kit/GlitchText.tsx",
      names: ["GlitchText"],
      render: GlitchTextSpecimen,
      frames: 6,
      frameMs: 100,
    },
    {
      id: "rainbow-wave",
      title: "RainbowWave",
      about:
        "A figure the player must notice: each glyph bobs through the palette a step behind the one before, so the wave and the colours travel along it. The host runs it, and under reduced motion it stands still.",
      source: "kit/RainbowWave.tsx",
      names: ["RainbowWave"],
      render: RainbowWaveSpecimen,
      at: 560,
      frames: 10,
      frameMs: 140,
    },
    {
      id: "conveyor",
      title: "Conveyor",
      about:
        "Marks carried steadily along a run for as long as it is mounted: logs on a belt, packets on a wire. The `marks` repeat every `pitch` pixels and move at `speed` pixels a second, and the run clips whatever lies past its ends.",
      source: "kit/Conveyor.tsx",
      names: ["Conveyor"],
      render: ConveyorSpecimen,
      frames: 8,
      frameMs: 100,
    },
    {
      id: "flip-book",
      title: "FlipBook",
      about:
        "Six frames shown in turn in one place, `frameMs` each: a die rolling, a flickering figure. The first frame sizes the book, and it is the one left standing under reduced motion.",
      source: "kit/FlipBook.tsx",
      names: ["FlipBook"],
      render: FlipBookSpecimen,
      frames: 6,
      frameMs: 120,
    },
    {
      id: "fade-to-black",
      title: "FadeToBlack",
      about:
        "The screen going black over a second while the game does something the player waits for, such as leaving a city. It holds every key and pad press until it is unmounted.",
      source: "kit/FadeToBlack.tsx",
      names: ["FadeToBlack"],
      render: FadeToBlackSpecimen,
      window: { width: 420, height: 240 },
      frames: 6,
      frameMs: 200,
    },
  ],
};
