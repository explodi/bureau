/** Prompts, glyphs, the controller's keyboard and the floating hint. */
import { useMemo, useState } from "react";
import { Box, Text } from "bureau/primitives";
import { host } from "bureau/host";
import type { PadAction } from "bureau/pad_actions";
import { Button } from "bureau/kit/Bureau.tsx";
import {
  InputGlyph,
  type InputGlyphPart,
  type InputGlyphSize,
} from "bureau/kit/InputGlyph.tsx";
import { InputPrompt } from "bureau/kit/InputPrompt.tsx";
import { Keycap } from "bureau/kit/Keycap.tsx";
import { glyphFor, glyphsForAction } from "bureau/kit/input/pad_glyphs.ts";
import type { PadPromptStyle } from "bureau/kit/input/gamepadPreferences.ts";
import { GamepadKeyboard } from "bureau/kit/GamepadKeyboard.tsx";
import { ControllerDisconnectNotice } from "bureau/kit/ControllerDisconnectNotice.tsx";
import { Hint } from "bureau/kit/Hint.tsx";
import {
  HintAction,
  HintHeading,
  HintKeys,
  HintLine,
  HintPair,
  HintRows,
  HintWarning,
} from "bureau/kit/HintRows.tsx";
import { type HintActions, HintProvider } from "bureau/kit/hint_context.tsx";
import type { HintAnchor, HintState } from "bureau/kit/bureau_hint_channel.ts";
import type { SpecimenGroup } from "./specimen.ts";
import { Plate, Row } from "./plate.tsx";

function PromptStylesSpecimen() {
  // A build menu's footer: each action, and its key on a keyboard.
  const footer: { action: PadAction; key: string; label: string }[] = [
    { action: "menu_confirm", key: "Enter", label: "Build" },
    { action: "menu_secondary", key: "R", label: "Rotate" },
    { action: "menu_tertiary", key: "I", label: "Details" },
    { action: "menu_tab_next", key: "Tab", label: "Next tab" },
    { action: "menu_back", key: "Esc", label: "Back" },
  ];
  const pads: { style: PadPromptStyle; name: string }[] = [
    { style: "xbox", name: "Xbox" },
    { style: "playstation", name: "PlayStation" },
    { style: "nintendo", name: "Nintendo" },
    { style: "steam-deck", name: "Steam Deck" },
  ];
  return (
    <Plate gap={10}>
      {pads.map(({ style, name }) => (
        <Row key={style} gap={0}>
          <Box width={120}>
            <Text typeStyle="ui-14-solid" ink="ink-neutral">{name}</Text>
          </Box>
          {footer.map(({ action, label }) => (
            <Box key={action} width={112} gap={6} align="center">
              <InputGlyph
                glyph={glyphsForAction(action, null, style)}
                size="text"
              />
              <Text>{label}</Text>
            </Box>
          ))}
        </Row>
      ))}
      <Row gap={0}>
        <Box width={120}>
          <Text typeStyle="ui-14-solid" ink="ink-neutral">Keyboard</Text>
        </Box>
        {footer.map(({ action, key, label }) => (
          <Box key={action} width={112} gap={6} align="center">
            <Keycap label={key} size="text" />
            <Text>{label}</Text>
          </Box>
        ))}
      </Row>
    </Plate>
  );
}

function PromptOnKeysSpecimen() {
  return (
    <Row gap={16}>
      {(["keyboard", "gamepad"] as const).map((device) => (
        <Plate key={device}>
          <Text>Leave the map without saving?</Text>
          <Row>
            <Button>
              <InputPrompt action="menu_back" device={device} />
              Stay
            </Button>
            <Button variant="danger">
              <InputPrompt action="menu_confirm" device={device} />
              Leave
            </Button>
          </Row>
        </Plate>
      ))}
    </Row>
  );
}

function PromptInTextSpecimen() {
  return (
    <Plate width={440} gap={8}>
      <Text typeStyle="ui-18-solid">Laying track</Text>
      <Text typeStyle="ui-15-loose">
        Press <InputPrompt action="city_use" device="gamepad" />{" "}
        at a station to start a line, and again where it ends.
      </Text>
      <Text typeStyle="ui-15-loose">
        Switch between road and rail with{" "}
        <InputPrompt action="menu_tab_previous" device="gamepad" /> and{" "}
        <InputPrompt action="menu_tab_next" device="gamepad" />.
      </Text>
      <Text typeStyle="ui-15-loose">
        Look around with{" "}
        <InputPrompt action="menu_scroll" device="gamepad" />, and press{" "}
        <InputPrompt action="menu_start" device="gamepad" /> to pause.
      </Text>
    </Plate>
  );
}

function InputGlyphSpecimen() {
  const sizes: InputGlyphSize[] = [
    "small",
    "legend",
    "hint",
    "text",
    "toolbar",
    "large",
  ];
  const confirm = glyphFor("A");
  const chord = [glyphFor("LB"), glyphFor("A")];
  const space: InputGlyphPart = {
    kind: "keycap",
    label: "Space",
    name: "Space",
  };
  const save: InputGlyphPart[] = [
    { kind: "keycap", label: "Ctrl", name: "Control" },
    { kind: "keycap", label: "S", name: "S" },
  ];
  return (
    <Plate gap={8}>
      {sizes.map((size) => (
        <Row key={size} gap={14}>
          <Box width={64}>
            <Text typeStyle="ui-12-solid" ink="ink-neutral">{size}</Text>
          </Box>
          <InputGlyph glyph={confirm} size={size} />
          <InputGlyph glyph={chord} size={size} />
          <InputGlyph glyph={space} size={size} />
          <InputGlyph glyph={save} size={size} />
        </Row>
      ))}
    </Plate>
  );
}

function KeyBindingsSpecimen() {
  return (
    <Plate gap={10}>
      <Row gap={0}>
        <Box width={150} />
        <Box width={150}>
          <Text typeStyle="ui-12-caps-solid" ink="ink-neutral">Keyboard</Text>
        </Box>
        <Text typeStyle="ui-12-caps-solid" ink="ink-neutral">Controller</Text>
      </Row>
      <Row gap={0}>
        <Box width={150}>
          <Text>Rotate left</Text>
        </Box>
        <Box width={150}>
          <Keycap label="Q" size="large" />
        </Box>
        <InputGlyph glyph={glyphFor("LB")} size="large" />
      </Row>
      <Row gap={0}>
        <Box width={150}>
          <Text>Rotate right</Text>
        </Box>
        <Box width={150}>
          <Keycap label="E" size="large" />
        </Box>
        <InputGlyph glyph={glyphFor("RB")} size="large" />
      </Row>
      <Row gap={0}>
        <Box width={150}>
          <Text>Open map</Text>
        </Box>
        <Box width={150}>
          <Keycap label="press a key…" size="large" waiting />
        </Box>
        <InputGlyph glyph={glyphFor("View")} size="large" />
      </Row>
      <Row gap={0}>
        <Box width={150}>
          <Text>Screenshot</Text>
        </Box>
        <Box width={150}>
          <Keycap label="F12" size="large" />
        </Box>
        <Keycap label="Not set" size="large" unbound />
      </Row>
    </Plate>
  );
}

function GamepadKeyboardSpecimen() {
  const [name, setName] = useState("Harbour district");
  const [typing, setTyping] = useState(true);
  return (
    <Box width={760} height={520}>
      {typing && (
        <GamepadKeyboard
          title="Name your save"
          initialValue={name}
          maxLength={32}
          capitalize
          onSubmit={(value) => {
            setName(value);
            setTyping(false);
          }}
          onCancel={() => setTyping(false)}
        />
      )}
    </Box>
  );
}

function GamepadKeyboardJapaneseSpecimen() {
  const [name, setName] = useState("港町");
  const [typing, setTyping] = useState(true);
  return (
    <Box width={760} height={570}>
      {typing && (
        <GamepadKeyboard
          title="セーブ名を入力"
          initialValue={name}
          maxLength={32}
          onSubmit={(value) => {
            setName(value);
            setTyping(false);
          }}
          onCancel={() => setTyping(false)}
        />
      )}
    </Box>
  );
}

function ControllerDisconnectSpecimen() {
  const [paused, setPaused] = useState(true);
  return (
    <Box width={548} height={224}>
      {paused && (
        <ControllerDisconnectNotice onResume={() => setPaused(false)} />
      )}
    </Box>
  );
}

function CursorReadoutSpecimen() {
  // The pointer rests at the picture's corner; the plate opens beside it.
  return (
    <Box width={234} height={166}>
      <Hint
        visible
        x={0}
        y={0}
        content={
          <HintRows>
            <HintHeading>Wind turbine</HintHeading>
            <HintPair label="Output">2.4 MW</HintPair>
            <HintPair label="Upkeep">120 coins a month</HintPair>
            <HintWarning>No power line reaches this tile yet.</HintWarning>
            <HintAction>
              <HintKeys>
                Press
                <InputPrompt action="city_use" device="gamepad" />
                to place
              </HintKeys>
            </HintAction>
          </HintRows>
        }
      />
    </Box>
  );
}

function ButtonTooltipSpecimen() {
  const [hint, setHint] = useState<HintState & { anchor: HintAnchor | null }>(
    { visible: false, content: null, x: 0, y: 0, anchor: null },
  );
  const actions = useMemo<HintActions>(() => ({
    showTooltip: (x, y, content) =>
      setHint({ visible: true, content, x, y, anchor: null }),
    showTooltipAtNode: (node, content) => {
      const rect = host.measure(node);
      const centerX = rect.left + rect.width / 2;
      const anchor = { topY: rect.top, bottomY: rect.bottom, centerX };
      setHint({ visible: true, content, x: centerX, y: rect.bottom, anchor });
    },
    hideTooltip: () => setHint((shown) => ({ ...shown, visible: false })),
    updateTooltipPosition: (x, y) => setHint((shown) => ({ ...shown, x, y })),
  }), []);
  return (
    <HintProvider value={actions}>
      <Box gap={8} height={110}>
        <Button>Build</Button>
        <Button
          id="demolish"
          tooltip={
            <HintRows>
              <HintLine>Clear the lot and refund half its cost.</HintLine>
              <HintKeys>
                <Keycap label="Del" />
                or
                <InputPrompt action="menu_secondary" device="gamepad" />
              </HintKeys>
            </HintRows>
          }
        >
          Demolish
        </Button>
        <Button>Upgrade</Button>
      </Box>
      <Hint {...hint} />
    </HintProvider>
  );
}

export const INPUT: SpecimenGroup = {
  id: "input",
  title: "Controllers, keyboards and hints",
  about:
    "One interface answers the mouse, a finger, the keyboard and a controller. Every prompt on screen names the button or key in the player's hands, a controller gets a keyboard of its own for text, and a hint opens beside whatever the pointer or the pad's focus rests on.",
  specimens: [
    {
      id: "prompt-styles",
      title: "The same prompts on every controller",
      about:
        "One build menu's footer, as each pad family draws it. `glyphsForAction` (kit/input/pad_glyphs.ts) turns an action into that family's button, following Nintendo's swapped face buttons and the Steam Deck's bumpers, and `InputGlyph` draws it. `InputPrompt` makes the same choice for the pad the player is holding, or for the style they pick in the settings.",
      source: "kit/InputGlyph.tsx",
      names: ["InputGlyph"],
      render: PromptStylesSpecimen,
    },
    {
      id: "prompt-on-keys",
      title: "InputPrompt",
      about:
        "Names an action's button or key, looked up again on every render, so a rebinding or a new controller shows at once. Without `device` it draws the pad's button while a controller is connected and the key otherwise; here each dialog asks for one.",
      source: "kit/InputPrompt.tsx",
      names: ["InputPrompt"],
      render: PromptOnKeysSpecimen,
    },
    {
      id: "prompt-in-text",
      title: "Prompts in a sentence",
      about:
        "Inside a `Text`, a prompt sets itself in the line at the size of the type around it, so a tutorial can name buttons mid-sentence. `Glyph`, from kit/Glyph.tsx, is the same component under its older name.",
      source: "kit/InputPrompt.tsx",
      names: ["InputPrompt"],
      render: PromptInTextSpecimen,
    },
    {
      id: "input-glyph",
      title: "InputGlyph",
      about:
        "Draws a button's picture, a key's cap, or a chord of them joined by plus signs. Its six sizes run from a legend's `small` to a rebinding row's `large`, and pictures and caps of one size share a height, so a key and a button line up in a sentence.",
      source: "kit/InputGlyph.tsx",
      names: ["InputGlyph"],
      render: InputGlyphSpecimen,
    },
    {
      id: "key-bindings",
      title: "Rebinding keys",
      about:
        "A controls page sets each binding on the `large` cap. `waiting` blinks the cap while the game listens for the new key, and `unbound` engraves an empty slot.",
      source: "kit/InputGlyph.tsx",
      names: ["InputGlyph"],
      render: KeyBindingsSpecimen,
      frames: 2,
      frameMs: 240,
    },
    {
      id: "gamepad-keyboard",
      title: "GamepadKeyboard",
      about:
        "The keyboard a player types with when a controller is all they hold. The D-pad walks the keys and the face buttons delete, enter and cancel, as the prompts on its keys say; each Latin language adds a row of its accents.",
      source: "kit/GamepadKeyboard.tsx",
      names: ["GamepadKeyboard"],
      render: GamepadKeyboardSpecimen,
      window: { width: 760, height: 520 },
    },
    {
      id: "gamepad-keyboard-ja",
      title: "GamepadKeyboard, in Japanese",
      about:
        "It opens in the game's language. Japanese types kana and turns a reading into kanji from the Jōyō and Jinmeiyō lists, Chinese types pinyin and Korean composes Hangul, and the player can switch language on the keyboard itself.",
      source: "kit/GamepadKeyboard.tsx",
      names: ["GamepadKeyboard"],
      render: GamepadKeyboardJapaneseSpecimen,
      window: { width: 760, height: 570 },
      language: "ja",
    },
    {
      id: "controller-disconnect",
      title: "ControllerDisconnectNotice",
      about:
        "Shown when the controller in use goes away. The game stays paused behind it until the player confirms on a pad, presses a key or clicks, so a dropped connection never leaves the game running unattended.",
      source: "kit/ControllerDisconnectNotice.tsx",
      names: ["ControllerDisconnectNotice"],
      render: ControllerDisconnectSpecimen,
      window: { width: 548, height: 224 },
      at: 400,
    },
    {
      id: "hint-readout",
      title: "HintRows",
      about:
        "The rows of a hint that says more than one thing: a heading, labels and figures that line up, a warning that costs the player something, and what they can do here. `HintKeys` sets words and prompts on one line.",
      source: "kit/HintRows.tsx",
      names: [
        "HintRows",
        "HintHeading",
        "HintPair",
        "HintWarning",
        "HintAction",
        "HintKeys",
      ],
      render: CursorReadoutSpecimen,
    },
    {
      id: "button-tooltip",
      title: "Hint",
      about:
        "The floating plate a key's `tooltip` opens beneath it, on the pointer's hover and the pad's focus alike. A game mounts one `Hint` and hands `HintProvider` the actions that show and move it; inside a window, help goes to the status bar instead.",
      source: "kit/Hint.tsx",
      names: ["Hint"],
      render: ButtonTooltipSpecimen,
      hover: "demolish",
    },
  ],
};
