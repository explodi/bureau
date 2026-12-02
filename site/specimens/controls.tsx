/** Keys, checks, fields and pickers: what a player presses and types into. */
import { useEffect, useState } from "react";
import { Box, Field, Text } from "bureau/primitives";
import { host } from "bureau/host";
import {
  Button,
  CloseButton,
  GroupBox,
  HoldButton,
  Icon,
  KeyRow,
  Toolbar,
  ToolbarSeparator,
} from "bureau/kit/Bureau.tsx";
import {
  Caption,
  Checkbox,
  CheckboxGroup,
  Radio,
  RadioGroup,
} from "bureau/kit/Check.tsx";
import { Segmented } from "bureau/kit/Segmented.tsx";
import { Select } from "bureau/kit/Select.tsx";
import { TextField } from "bureau/kit/TextField.tsx";
import { Notebook, Tabs } from "bureau/kit/Tabs.tsx";
import { Keycap } from "bureau/kit/Keycap.tsx";
import { Badge } from "bureau/kit/Badge.tsx";
import { Tile } from "bureau/kit/Tile.tsx";
import { Mark, type MarkName } from "bureau/kit/Mark.tsx";
import { ToolboxIcon } from "bureau/kit/ToolboxIcon.tsx";
import type { SpecimenGroup } from "./specimen.ts";
import { Plate, Row } from "./plate.tsx";

/**
 * A cottage in 16 pixels, standing in for a game's own toolbox art: a
 * `/toolbox/pixel/<name>.png` the game ships.
 */
const HOUSE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAwElEQVR42mNgoBAwkqD2PzZ9TKTY1lLXjiHGQqSNOAEuA/7fDE9GEVBfOZfoMMDQjMUQRlwGwDVfvn0eRUJX1RDZEKyBiFMzshhUzX90F/wnNxkge+H/u8OzCOp4ffcMg3rCLLjlGLEgZJsGZ8MMRBa7uSCNcDQmz/7PcPZoM4pYf5g1VhdhTYnomvEBrAZcWFDHcGFBHYZ4zpzf2A3I2mfwH9nfMIwOpqSwwtkwPYzemfpwzVunXyTK2d6Z+nA2AGOASO40PoLaAAAAAElFTkSuQmCC";

function SettingsSpecimen() {
  const [windowMode, setWindowMode] = useState<
    "windowed" | "borderless" | "fullscreen"
  >("borderless");
  const [resolution, setResolution] = useState("2560x1440");
  const [frameLimit, setFrameLimit] = useState("144");
  const [vsync, setVsync] = useState(true);
  const [textSize, setTextSize] = useState<"small" | "medium" | "large">(
    "medium",
  );
  const [subtitles, setSubtitles] = useState(true);
  const [screenShake, setScreenShake] = useState(false);
  return (
    <Plate gap={16}>
      <Box gap={16}>
        <GroupBox legend="Display">
          <Segmented
            segments={[
              { id: "windowed", label: "Windowed" },
              { id: "borderless", label: "Borderless" },
              { id: "fullscreen", label: "Fullscreen" },
            ]}
            activeId={windowMode}
            onSelect={setWindowMode}
            fill
          />
          <Box align="center" gap={16}>
            <Box grow={1}>
              <Caption>Resolution</Caption>
            </Box>
            <Select
              value={resolution}
              onChange={setResolution}
              options={[
                { value: "1280x720", label: "1280 × 720" },
                { value: "1920x1080", label: "1920 × 1080" },
                { value: "2560x1440", label: "2560 × 1440" },
              ]}
            />
          </Box>
          <Box align="center" gap={16}>
            <Box grow={1}>
              <Caption>Frame rate limit</Caption>
            </Box>
            <TextField
              type="number"
              width={110}
              suffix="fps"
              value={frameLimit}
              onValueChange={setFrameLimit}
            />
          </Box>
          <Checkbox checked={vsync} onCheckedChange={setVsync}>
            Wait for vertical sync
          </Checkbox>
        </GroupBox>
        <GroupBox legend="Interface">
          <Caption>Text size</Caption>
          <RadioGroup value={textSize} onChange={setTextSize} direction="row">
            <Radio value="small">Small</Radio>
            <Radio value="medium">Medium</Radio>
            <Radio value="large">Large</Radio>
          </RadioGroup>
          <Checkbox checked={subtitles} onCheckedChange={setSubtitles}>
            Show subtitles
          </Checkbox>
          <Checkbox
            checked={screenShake}
            onCheckedChange={setScreenShake}
            description="Explosions and earthquakes rock the camera."
          >
            Screen shake
          </Checkbox>
        </GroupBox>
      </Box>
      <KeyRow align="end" wide>
        <Button>Defaults</Button>
        <Button isDefault>Apply</Button>
      </KeyRow>
    </Plate>
  );
}

function ButtonsSpecimen() {
  return (
    <Plate>
      <Row>
        <Button autoFocus>Build</Button>
        <Button>Demolish</Button>
        <Button disabled>Upgrade</Button>
      </Row>
      <Row>
        <Button mark="left">Back</Button>
        <Button mark="right">Next</Button>
        <Button pressed>Paused</Button>
        <Button variant="danger">Delete save</Button>
      </Row>
    </Plate>
  );
}

function ButtonsDarkSpecimen() {
  return (
    <Plate chrome="dark">
      <Row>
        <Button>Build</Button>
        <Button>Demolish</Button>
        <Button disabled>Upgrade</Button>
      </Row>
      <Row>
        <Button mark="left">Back</Button>
        <Button mark="right">Next</Button>
        <Button pressed>Paused</Button>
        <Button variant="danger">Delete save</Button>
      </Row>
    </Plate>
  );
}

function ButtonHoverSpecimen() {
  return (
    <Plate>
      <Row>
        <Button id="hovered" variant="flat">Read the manual</Button>
        <Button variant="ghost">Skip</Button>
        <CloseButton label="Close" />
      </Row>
    </Plate>
  );
}

function ButtonSizesSpecimen() {
  return (
    <Plate>
      <Row>
        <Button size="compact">Rename</Button>
        <Button>Save</Button>
        <Button size="large">Continue</Button>
      </Row>
      <Box direction="column" width={240} gap={6}>
        <Button wide>Load the autosave from the start of winter</Button>
        <Button wide>Quit to the title screen</Button>
      </Box>
    </Plate>
  );
}

function ToolbarSpecimen() {
  const [device, setDevice] = useState("gamepad");
  const devices = ["gamepad", "gamepad-retro", "joystick", "arcade-stick"];
  return (
    <Plate>
      <Toolbar>
        {devices.map((name) => (
          <Button
            key={name}
            variant="toolbar"
            latched={device === name}
            onPress={() => setDevice(name)}
          >
            <Icon src={`/icons/controller-${name}.png`} />
          </Button>
        ))}
        <ToolbarSeparator />
        <Button variant="toolbar" mark="rotate-left" />
        <Button variant="toolbar" mark="info" />
      </Toolbar>
      <Row>
        <Button variant="toolbar" size="compact">
          <Icon src="/icons/controller-gamepad.png" />
        </Button>
        <Button variant="toolbar">
          <Icon src="/icons/controller-gamepad.png" />
        </Button>
        <Button variant="toolbar" size="large">
          <Icon src="/icons/controller-gamepad.png" />
        </Button>
      </Row>
    </Plate>
  );
}

function HoldButtonSpecimen() {
  // The player is holding Delete down as the picture is taken.
  const [holding, setHolding] = useState(true);
  const [deleted, setDeleted] = useState(false);
  useEffect(() => host.observeKeyHold("Delete", setHolding), []);
  return (
    <Plate>
      <Row>
        <Button progress={0.6}>Uploading</Button>
        <HoldButton
          variant="danger"
          holding={holding}
          durationMs={2000}
          disabled={deleted}
          onHoldComplete={() => setDeleted(true)}
        >
          Hold to delete
        </HoldButton>
      </Row>
    </Plate>
  );
}

function KeyRowSpecimen() {
  return (
    <Plate width={420}>
      <Text typeStyle="ui-18-snug">
        Overwrite “Harbour town, spring”? The save you replace cannot be brought
        back.
      </Text>
      <KeyRow align="end" wide>
        <Button>Cancel</Button>
        <Button variant="danger">Overwrite</Button>
      </KeyRow>
      <KeyRow share wide>
        <Button>Load</Button>
        <Button>Rename</Button>
        <Button>Export</Button>
      </KeyRow>
    </Plate>
  );
}

function CheckboxSpecimen() {
  const [subtitles, setSubtitles] = useState(true);
  const [invertY, setInvertY] = useState(false);
  const [pauseInBackground, setPauseInBackground] = useState(true);
  return (
    <Plate gap={2}>
      <Checkbox checked={subtitles} onCheckedChange={setSubtitles}>
        Show subtitles
      </Checkbox>
      <Checkbox checked={invertY} onCheckedChange={setInvertY}>
        Invert the camera's vertical axis
      </Checkbox>
      <Checkbox
        checked={pauseInBackground}
        onCheckedChange={setPauseInBackground}
        description="The clock stops while you are in another window."
      >
        Pause in the background
      </Checkbox>
      <Checkbox
        disabled
        description="Sign in to keep your saves on every machine."
      >
        Cloud saves
      </Checkbox>
    </Plate>
  );
}

function CheckboxGroupSpecimen() {
  const [music, setMusic] = useState(true);
  const [musicVolume, setMusicVolume] = useState(60);
  const [ambience, setAmbience] = useState(false);
  const [ambienceVolume, setAmbienceVolume] = useState(35);
  return (
    <Plate gap={16}>
      <CheckboxGroup label="Music" checked={music} onCheckedChange={setMusic}>
        <Caption>{`Volume: ${musicVolume}%`}</Caption>
        <Field
          kind="range"
          width={280}
          min={0}
          max={100}
          value={String(musicVolume)}
          onChange={(next) => setMusicVolume(Number(next))}
        />
      </CheckboxGroup>
      <CheckboxGroup
        label="Ambient sounds"
        checked={ambience}
        onCheckedChange={setAmbience}
      >
        <Caption>{`Volume: ${ambienceVolume}%`}</Caption>
        <Field
          kind="range"
          width={280}
          min={0}
          max={100}
          value={String(ambienceVolume)}
          disabled={!ambience}
          onChange={(next) => setAmbienceVolume(Number(next))}
        />
      </CheckboxGroup>
    </Plate>
  );
}

function RadioSpecimen() {
  const [difficulty, setDifficulty] = useState<
    "story" | "standard" | "ironman"
  >("standard");
  const [clock, setClock] = useState<"12" | "24">("24");
  return (
    <Plate gap={16}>
      <GroupBox legend="Difficulty">
        <RadioGroup value={difficulty} onChange={setDifficulty}>
          <Radio value="story" description="Raiders never reach the walls.">
            Story
          </Radio>
          <Radio
            value="standard"
            description="Harvests fail and raids come, as written."
          >
            Standard
          </Radio>
          <Radio
            value="ironman"
            description="One save, written as you play. No going back."
          >
            Ironman
          </Radio>
        </RadioGroup>
      </GroupBox>
      <Box align="center" gap={16}>
        <Caption>Clock</Caption>
        <RadioGroup value={clock} onChange={setClock} direction="row">
          <Radio value="12">12-hour</Radio>
          <Radio value="24">24-hour</Radio>
        </RadioGroup>
      </Box>
    </Plate>
  );
}

function SegmentedSpecimen() {
  const [speed, setSpeed] = useState<"pause" | "normal" | "fast" | "fastest">(
    "normal",
  );
  const [period, setPeriod] = useState<"season" | "year" | "decade">("year");
  return (
    <Plate>
      <Box direction="column" gap={12} width={360}>
        <Segmented
          segments={[
            { id: "pause", label: <Mark mark="pause" /> },
            { id: "normal", label: "Normal" },
            { id: "fast", label: "Fast" },
            { id: "fastest", label: "Fastest" },
          ]}
          activeId={speed}
          onSelect={setSpeed}
          fill
        />
        <Segmented
          segments={[
            { id: "season", label: "Season" },
            { id: "year", label: "Year", mark: "down" },
            { id: "decade", label: "Decade" },
          ]}
          activeId={period}
          onSelect={setPeriod}
          fill
        />
      </Box>
    </Plate>
  );
}

function SelectSpecimen() {
  const [shown, setShown] = useState<"all" | "manual" | "auto">("all");
  const [order, setOrder] = useState<"played" | "name" | "days">("played");
  const saves = [
    ["Harbour town, spring", "Day 212"],
    ["Harbour town, autumn", "Day 140"],
    ["Ironman, first try", "Day 61"],
    ["Autosave", "Day 58"],
    ["The mountain pass", "Day 9"],
  ];
  // Opened as a click on it would open it.
  useEffect(() => {
    const orderKey = host.find("save-order");
    if (orderKey) host.press(orderKey);
  }, []);
  return (
    <Plate gap={12}>
      <Box align="center" gap={12}>
        <Caption>Show</Caption>
        <Select
          value={shown}
          onChange={setShown}
          options={[
            { value: "all", label: "All saves" },
            { value: "manual", label: "Saved by hand" },
            { value: "auto", label: "Autosaves" },
          ]}
        />
        <Caption>Sort by</Caption>
        <Select
          id="save-order"
          value={order}
          onChange={setOrder}
          options={[
            { value: "played", label: "Last played" },
            { value: "name", label: "Name" },
            { value: "days", label: "Days survived" },
          ]}
        />
      </Box>
      <Box direction="column" width="100%" gap={6}>
        {saves.map(([name, day]) => (
          <Box key={name} justify="between">
            <Text typeStyle="ui-16-solid">{name}</Text>
            <Text typeStyle="ui-16-figures-solid">{day}</Text>
          </Box>
        ))}
      </Box>
    </Plate>
  );
}

function TextFieldSpecimen() {
  const [name, setName] = useState("Wrenfold");
  const [seed, setSeed] = useState("");
  const [funds, setFunds] = useState("50000");
  const [taxRate, setTaxRate] = useState("140");
  const taxRateValid = Number(taxRate) >= 0 && Number(taxRate) <= 40;
  return (
    <Plate gap={10}>
      <Box align="center" gap={16}>
        <Box width={150}>
          <Caption>Settlement</Caption>
        </Box>
        <TextField
          width={220}
          value={name}
          onValueChange={setName}
          capitalize
          autoFocus
        />
      </Box>
      <Box align="center" gap={16}>
        <Box width={150}>
          <Caption>Map seed</Caption>
        </Box>
        <TextField
          width={220}
          type="number"
          value={seed}
          onValueChange={setSeed}
          placeholder="Random"
        />
      </Box>
      <Box align="center" gap={16}>
        <Box width={150}>
          <Caption>Starting funds</Caption>
        </Box>
        <TextField
          width={220}
          type="number"
          prefix="$"
          value={funds}
          onValueChange={setFunds}
        />
      </Box>
      <Box align="center" gap={16}>
        <Box width={150}>
          <Caption>Tax rate</Caption>
        </Box>
        <TextField
          width={220}
          type="number"
          suffix="%"
          value={taxRate}
          onValueChange={setTaxRate}
          invalid={!taxRateValid}
        />
      </Box>
    </Plate>
  );
}

function NotebookSpecimen() {
  const [sheet, setSheet] = useState<"gear" | "potions" | "quest" | "notes">(
    "gear",
  );
  const gear = [
    ["Iron longsword", "3.5 kg"],
    ["Boiled leather jerkin", "6.0 kg"],
    ["Hooded lantern", "1.2 kg"],
    ["Fifty feet of rope", "4.0 kg"],
    ["Waterskin", "1.5 kg"],
  ];
  return (
    <Plate padding={0}>
      <Box direction="column" width={460}>
        <Notebook
          id="inventory"
          tabs={[
            { id: "gear", label: "Gear" },
            {
              id: "potions",
              label: "Potions",
              badge: { mark: "3", tone: "notice" },
            },
            {
              id: "quest",
              label: "Quest items",
              badge: { mark: "!", tone: "alert" },
            },
            { id: "notes", label: "Notes" },
          ]}
          activeId={sheet}
          onSelect={setSheet}
        >
          <Box direction="column" padding={[14, 20, 18, 20]} gap={6}>
            {gear.map(([item, weight]) => (
              <Box key={item} justify="between">
                <Text typeStyle="ui-16-solid">{item}</Text>
                <Text typeStyle="ui-16-figures-solid">{weight}</Text>
              </Box>
            ))}
          </Box>
        </Notebook>
      </Box>
    </Plate>
  );
}

function TabsSpecimen() {
  const [season, setSeason] = useState<
    "spring" | "summer" | "autumn" | "winter"
  >("autumn");
  return (
    <Plate chrome="dark">
      <Box direction="column" width={400}>
        <Box padding={[0, 8]}>
          <Tabs
            id="almanac"
            ground="paper"
            tabs={[
              { id: "spring", label: "Spring" },
              { id: "summer", label: "Summer" },
              { id: "autumn", label: "Autumn" },
              { id: "winter", label: "Winter" },
            ]}
            activeId={season}
            onSelect={setSeason}
          />
        </Box>
        <Box
          direction="column"
          gap={6}
          padding={16}
          fill="paper"
          surface="frame"
          ink="ink"
        >
          <Text typeStyle="ui-16-solid">
            Bring the barley in before the first frost.
          </Text>
          <Text typeStyle="ui-16-solid">
            Sow winter wheat on the east field.
          </Text>
          <Text typeStyle="ui-16-solid">Apples fetch the best price now.</Text>
        </Box>
      </Box>
    </Plate>
  );
}

function KeycapSpecimen() {
  const [listening, setListening] = useState<string | null>("Jump");
  const bindings = [
    { action: "Move forward", key: "W" },
    { action: "Interact", key: "E" },
    { action: "Jump", key: "Space" },
    { action: "Quick save", key: "F5" },
    { action: "Photo mode", key: null },
  ];
  return (
    <Plate gap={12}>
      <Box direction="column" width={380} gap={4}>
        {bindings.map(({ action, key }) => {
          const isListening = listening === action;
          return (
            <Box key={action} align="center" gap={16} minHeight={40}>
              <Box width={140}>
                <Text typeStyle="ui-18-snug">{action}</Text>
              </Box>
              <Box grow={1}>
                <Keycap
                  size="large"
                  label={isListening ? "press a key…" : key ?? "not set"}
                  waiting={isListening}
                  unbound={!isListening && key === null}
                />
              </Box>
              <Button
                flush
                onPress={() => setListening(isListening ? null : action)}
              >
                {isListening ? "Cancel" : "Rebind"}
              </Button>
            </Box>
          );
        })}
      </Box>
      <Text typeStyle="ui-15-solid">
        Hold <Keycap label="Shift" /> as you move to walk instead of run.
      </Text>
    </Plate>
  );
}

function BadgeSpecimen() {
  return (
    <Plate>
      <Row gap={14}>
        <Button>
          Letters
          <Badge>3</Badge>
        </Button>
        <Button>
          Research
          <Badge>!</Badge>
        </Button>
        <Button variant="toolbar">
          <Icon src="/icons/controller-gamepad.png" />
          <Badge>2</Badge>
        </Button>
      </Row>
    </Plate>
  );
}

function TileSpecimen() {
  const lessons = [
    {
      title: "Look around",
      about: "Tilt the right stick to turn the camera.",
      icon: "/icons/controller-rs-left.png",
      learnt: true,
    },
    {
      title: "Pick it up",
      about: "Press A beside anything that glints.",
      icon: "/icons/controller-face-a-filled.png",
      learnt: true,
    },
    {
      title: "Quick menu",
      about: "Hold the left trigger to open the wheel.",
      icon: "/icons/controller-l2.png",
      learnt: false,
    },
    {
      title: "Map",
      about: "Press down on the D-pad to unfold the map.",
      icon: "/icons/controller-dpad-solid-down.png",
      learnt: false,
    },
  ];
  return (
    <Plate>
      <Box wrap gap={8} width={520}>
        {lessons.map((lesson) => (
          <Box key={lesson.title} width={256}>
            <Tile
              muted={!lesson.learnt}
              shelf={lesson.learnt ? "tall" : "short"}
              stretch
            >
              <Icon src={lesson.icon} size="large" />
              <Box direction="column" grow={1} shrink={1} basis="0%" gap={2}>
                <Text typeStyle="ui-18-normal">{lesson.title}</Text>
                <Text typeStyle="text-chrome">{lesson.about}</Text>
              </Box>
            </Tile>
          </Box>
        ))}
      </Box>
    </Plate>
  );
}

function ToolboxIconSpecimen() {
  return (
    <Plate>
      <Row gap={0}>
        <Button variant="dock-tile" dockEnd="first">
          <ToolboxIcon src={HOUSE} />
        </Button>
        <Button variant="dock-tile">
          <ToolboxIcon src={HOUSE} shadow />
        </Button>
        <Button variant="dock-tile" latched>
          <ToolboxIcon src={HOUSE} outlined />
        </Button>
        <Button variant="dock-tile">
          <ToolboxIcon src={HOUSE} grayscale />
        </Button>
        <Button variant="dock-tile">
          <ToolboxIcon src={HOUSE} faded />
        </Button>
        <Button variant="dock-tile" dockEnd="last">
          <ToolboxIcon src={HOUSE} locked />
        </Button>
      </Row>
    </Plate>
  );
}

function MarkSpecimen() {
  const marks: MarkName[] = [
    "left",
    "right",
    "up",
    "down",
    "previous",
    "play",
    "pause",
    "next",
    "plus",
    "minus",
    "close",
    "rotate-left",
    "rotate-right",
    "hammer",
    "info",
  ];
  return (
    <Plate>
      <Row gap={10}>
        {marks.map((mark) => <Mark key={mark} mark={mark} />)}
      </Row>
      <Row gap={10}>
        {marks.map((mark) => <Mark key={mark} mark={mark} size={32} />)}
      </Row>
      <Row gap={10}>
        {marks.map((mark) => <Mark key={mark} mark={mark} dead />)}
      </Row>
    </Plate>
  );
}

export const CONTROLS: SpecimenGroup = {
  id: "controls",
  title: "Keys, checks and fields",
  about:
    "What a player presses, ticks and types into. Every control answers the mouse, a finger, the keyboard and a controller, and its states come from the same token data as its looks.",
  specimens: [
    {
      id: "settings",
      title: "A settings sheet",
      about:
        "An options window built from the kit: a `Segmented` strip, a `Select`, a `TextField` with its unit inside the cell, checks and radios in titled `GroupBox` frames, and a `KeyRow` at the foot. The window's own code is rows and labels; each control brings its own sizes, states and input handling.",
      source: "kit/Bureau.tsx",
      names: ["GroupBox", "KeyRow", "Button"],
      render: SettingsSpecimen,
    },
    {
      id: "button",
      title: "Button",
      about:
        "A raised key that sinks when pressed. It takes a mark that stands on the side it points, stays down as a toggle with `pressed`, and goes red for an action that destroys something.",
      source: "kit/Bureau.tsx",
      names: ["Button"],
      render: ButtonsSpecimen,
    },
    {
      id: "button-dark",
      title: "Button, on the dark chrome",
      about:
        "The same keys on an instrument. The dark chrome restates every role ink, so nothing in the component knows which chrome it sits on.",
      source: "kit/Bureau.tsx",
      names: ["Button"],
      render: ButtonsDarkSpecimen,
    },
    {
      id: "button-flat",
      title: "Flat and ghost keys",
      about:
        "A link-like key that grows a plate under the pointer, a bare key that gains its bevel on hover, and the compact close key every title bar ends with.",
      source: "kit/Bureau.tsx",
      names: ["Button", "CloseButton"],
      render: ButtonHoverSpecimen,
      hover: "hovered",
    },
    {
      id: "button-sizes",
      title: "Key sizes",
      about:
        "The standard key is 33px. A `compact` key draws a 28px face for dense rows and keeps a 36px hit area round it, and a `large` one is 44px for big surfaces. A `wide` key fills its column and wraps a long label instead of clipping it.",
      source: "kit/Bureau.tsx",
      names: ["Button"],
      render: ButtonSizesSpecimen,
    },
    {
      id: "toolbar-keys",
      title: "Toolbar keys",
      about:
        "Square keys holding an `Icon`, drawn at the largest whole multiple of its pixels that fits the key's art slot, or a `mark` alone. In a `Toolbar` the open view's key is `latched`, sunk into a well, and the arrow keys move along the row.",
      source: "kit/Bureau.tsx",
      names: ["Toolbar", "ToolbarSeparator", "Button", "Icon"],
      render: ToolbarSpecimen,
    },
    {
      id: "hold-button",
      title: "HoldButton and progress",
      about:
        "A `HoldButton` fills its face while `holding` and calls `onHoldComplete` once it has been held for `durationMs`; letting go early empties it. The game says what holds it, since only the game knows which key or pad button means this key. A key with `progress` shows the action it started under way, and refuses another press until it ends.",
      source: "kit/Bureau.tsx",
      names: ["HoldButton", "Button"],
      render: HoldButtonSpecimen,
      frames: 5,
      frameMs: 400,
    },
    {
      id: "key-row",
      title: "KeyRow",
      about:
        "A row of keys at a key's height, gathered at one edge. A translated label that no longer fits drops its key to a second line; with `share`, the keys split the row in equal parts instead.",
      source: "kit/Bureau.tsx",
      names: ["KeyRow"],
      render: KeyRowSpecimen,
    },
    {
      id: "checkbox",
      title: "Checkbox",
      about:
        "An on/off setting. The box, its label and its description are one target, so a click anywhere on the row, Space or the pad's A toggles it. A disabled one is stippled, label and all.",
      source: "kit/Check.tsx",
      names: ["Checkbox"],
      render: CheckboxSpecimen,
    },
    {
      id: "checkbox-group",
      title: "CheckboxGroup and Caption",
      about:
        "An enabling checkbox with the settings that depend on it indented beneath. While it is clear they are stippled, but keep their values for when it is ticked again; a `Caption` over a control stipples with them.",
      source: "kit/Check.tsx",
      names: ["CheckboxGroup", "Caption"],
      render: CheckboxGroupSpecimen,
    },
    {
      id: "radio",
      title: "Radio and RadioGroup",
      about:
        "One answer out of several. The `RadioGroup` decides which diamond is marked and hands the answer back in the caller's own type; its radios stack, or stand in a row for a two-answer question.",
      source: "kit/Check.tsx",
      names: ["RadioGroup", "Radio"],
      render: RadioSpecimen,
    },
    {
      id: "segmented",
      title: "Segmented",
      about:
        "One of a few views or modes, as equal keys in a sunken track with the chosen one raised. A segment's label can be a mark, and a segment can carry one beside its words, such as a sort's direction.",
      source: "kit/Segmented.tsx",
      names: ["Segmented"],
      render: SegmentedSpecimen,
    },
    {
      id: "select",
      title: "Select",
      about:
        "A pop-up list on one key, as wide as its widest option so it never changes width with its value. It opens on a click, Enter, Space, the arrows or the pad's A, stays down while its list is up, and the list scrolls if the screen is short.",
      source: "kit/Select.tsx",
      names: ["Select"],
      render: SelectSpecimen,
      hover: "save-order-opt-1",
    },
    {
      id: "text-field",
      title: "TextField",
      about:
        "A sunken cell for a name or a figure. Figures sit right in tabular digits and prose sits left, a unit such as `$` or `%` stands inside the cell, and `invalid` rings it in red while the player keeps typing. On a pad, A on a text field opens an on-screen keyboard.",
      source: "kit/TextField.tsx",
      names: ["TextField"],
      render: TextFieldSpecimen,
    },
    {
      id: "notebook",
      title: "Notebook",
      about:
        "Folder tabs filed in front of the page they pick. The strip is one tab stop that the arrow keys move along, the bumpers flip the pages on a pad, and a tab can carry a count or a `!` for a page that wants attention.",
      source: "kit/Tabs.tsx",
      names: ["Notebook"],
      render: NotebookSpecimen,
    },
    {
      id: "tabs",
      title: "Tabs",
      about:
        "The strip alone, over a page the program draws itself. With `ground=\"paper\"` its tabs are cut from an instrument's paper rather than a window's face, and the open one joins the page below it.",
      source: "kit/Tabs.tsx",
      names: ["Tabs"],
      render: TabsSpecimen,
    },
    {
      id: "keycap",
      title: "Keycap",
      about:
        "A keyboard key, drawn to the same measure as the pad's button glyphs, in a line of text or as a rebinding row's control. It blinks while `waiting` for a key, and is engraved and empty when `unbound`.",
      source: "kit/Keycap.tsx",
      names: ["Keycap"],
      render: KeycapSpecimen,
    },
    {
      id: "badge",
      title: "Badge",
      about:
        "A yellow chip pinned to a key's top-right corner, for a count or something that wants a decision. It is yellow with black ink on both chromes.",
      source: "kit/Badge.tsx",
      names: ["Badge"],
      render: BadgeSpecimen,
    },
    {
      id: "tile",
      title: "Tile",
      about:
        "A flat, ringed tile the player browses and reads but never presses, such as an achievement or a lesson. It takes focus, so the pad can walk a shelf of them, and `muted` drops one not yet earned onto the ground.",
      source: "kit/Tile.tsx",
      names: ["Tile"],
      render: TileSpecimen,
    },
    {
      id: "toolbox-icon",
      title: "ToolboxIcon",
      about:
        "A tool's pixel-art picture at a fixed UI size, centred in its key, here in the dock's edge-to-edge `dock-tile` keys. It wears one look at a time: a hard shadow, the chosen tool's outline, drained of colour when switched off, faded when unusable, or washed out behind a lock.",
      source: "kit/ToolboxIcon.tsx",
      names: ["ToolboxIcon"],
      render: ToolboxIconSpecimen,
    },
    {
      id: "mark",
      title: "Mark",
      about:
        "Symbols cut into a key, row or header at 16, 20 or 32px, drawn as vectors with a shadowed wall and a lit edge so they stay sharp at any scale. A dead mark greys into one tone rather than being stippled, which would break its one-pixel wall into dots.",
      source: "kit/Mark.tsx",
      names: ["Mark"],
      render: MarkSpecimen,
    },
  ],
};
