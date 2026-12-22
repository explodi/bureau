import {
  GamepadAxis,
  GamepadButton,
  type GamepadSnapshot,
  type PadFamily,
  type PadLabel,
} from "./pad_types.ts";
import type { InputControl, InputGlyphPart } from "bureau/primitives";
import type { PadPromptStyle } from "./gamepadPreferences.ts";
import { confirmAction } from "./Gamepad.ts";
import {
  defaultActionButton,
  PAD_ACTIONS,
  type PadAction,
  type PadActionDefinition,
} from "bureau/pad_actions";

export type PadGlyph = InputGlyphPart;

const XBOX_LABELS = [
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
  "LeftStick",
  "RightStick",
  "DpadUp",
  "DpadDown",
  "DpadLeft",
  "DpadRight",
  "L4",
  "R4",
  "L5",
  "R5",
];

export function labelsOf(
  pad: GamepadSnapshot | null,
  style: PadPromptStyle = "auto",
  confirm: "bottom" | "right" = "bottom",
): PadLabel[] {
  const family = style === "auto" ? pad?.family ?? "xbox" : style;
  const labels = [...XBOX_LABELS];
  if (family === "playstation") {
    labels.splice(
      0,
      10,
      "Cross",
      "Circle",
      "Square",
      "Triangle",
      "L1",
      "R1",
      "L2",
      "R2",
      "TouchpadPress",
      "Options",
    );
    labels.splice(
      16,
      4,
      "EdgeLeftBack",
      "EdgeRightBack",
      "EdgeLeftFn",
      "EdgeRightFn",
    );
  } else if (family === "nintendo") {
    labels.splice(
      0,
      10,
      "B",
      "A",
      "Y",
      "X",
      "L",
      "R",
      "ZL",
      "ZR",
      "Minus",
      "Plus",
    );
  } else if (family === "steam-deck") {
    labels.splice(4, 4, "L1", "R1", "L2", "R2");
  } else if (family === "steam-controller") {
    labels.splice(16, 2, "LeftGrip", "RightGrip");
  } else if (family === "numbered") {
    labels.splice(0, 4, "3", "1", "4", "2");
  }
  if (style === "auto") {
    pad?.labels?.forEach((label, index) => {
      if (label) labels[index] = label;
    });
  }
  if (confirm === "right") [labels[0], labels[1]] = [labels[1]!, labels[0]!];
  return labels;
}

const NAMES: Record<string, string> = {
  LeftStick: "Left stick",
  RightStick: "Right stick",
  LeftStickPress: "Press left stick",
  RightStickPress: "Press right stick",
  DpadUp: "D-pad up",
  DpadDown: "D-pad down",
  DpadLeft: "D-pad left",
  DpadRight: "D-pad right",
  LeftTrackpad: "Left trackpad",
  RightTrackpad: "Right trackpad",
  LeftTrackpadPress: "Press left trackpad",
  RightTrackpadPress: "Press right trackpad",
  Touchpad: "Touchpad",
  TouchpadPress: "Press touchpad",
  EdgeLeftBack: "Left back button",
  EdgeRightBack: "Right back button",
  EdgeLeftFn: "Left Fn",
  EdgeRightFn: "Right Fn",
  LeftGrip: "Left grip",
  RightGrip: "Right grip",
};
type Drawn = Omit<InputControl, "kind" | "name">;

const face = (label: string): Drawn => ({ shape: "round", label });
const shoulder = (
  shape: "bumper" | "trigger" | "paddle",
  side: "left" | "right",
  label: string,
): Drawn => ({ shape, side, label });
/** The four-player kiosk pad's numbered buttons, in the colours they are. */
const numbered = (
  label: string,
  color: "blue-sky" | "green" | "yellow-bright" | "red-pink",
): Drawn => ({ shape: "round", label, inks: { face: `db32-${color}` } });

/** Every control a pad names, as the thing under the player's finger. */
const CONTROLS: Record<string, Drawn> = {
  A: face("A"),
  B: face("B"),
  X: face("X"),
  Y: face("Y"),
  Cross: { shape: "round", art: "cross" },
  Circle: { shape: "round", art: "circle" },
  Square: { shape: "round", art: "square" },
  Triangle: { shape: "round", art: "triangle" },
  LB: shoulder("bumper", "left", "LB"),
  RB: shoulder("bumper", "right", "RB"),
  L1: shoulder("bumper", "left", "L1"),
  R1: shoulder("bumper", "right", "R1"),
  L: shoulder("bumper", "left", "L"),
  R: shoulder("bumper", "right", "R"),
  LT: shoulder("trigger", "left", "LT"),
  RT: shoulder("trigger", "right", "RT"),
  L2: shoulder("trigger", "left", "L2"),
  R2: shoulder("trigger", "right", "R2"),
  ZL: shoulder("trigger", "left", "ZL"),
  ZR: shoulder("trigger", "right", "ZR"),
  L4: shoulder("paddle", "left", "L4"),
  R4: shoulder("paddle", "right", "R4"),
  L5: shoulder("paddle", "left", "L5"),
  R5: shoulder("paddle", "right", "R5"),
  LeftGrip: shoulder("paddle", "left", "LG"),
  RightGrip: shoulder("paddle", "right", "RG"),
  EdgeLeftBack: shoulder("paddle", "left", "LB"),
  EdgeRightBack: shoulder("paddle", "right", "RB"),
  EdgeLeftFn: { shape: "pill", label: "L Fn" },
  EdgeRightFn: { shape: "pill", label: "R Fn" },
  View: { shape: "pill", art: "view" },
  Menu: { shape: "pill", art: "menu" },
  OptionsSymbol: { shape: "pill", art: "menu" },
  Create: { shape: "pill", art: "create" },
  Minus: { shape: "round", art: "minus" },
  Plus: { shape: "round", art: "plus" },
  Share: { shape: "pill", label: "SHARE" },
  Options: { shape: "pill", label: "OPTIONS" },
  Select: { shape: "pill", label: "SELECT" },
  Start: { shape: "pill", label: "START" },
  Back: { shape: "pill", label: "BACK" },
  LeftStick: { shape: "stick", label: "L" },
  RightStick: { shape: "stick", label: "R" },
  LeftStickPress: { shape: "stick", label: "L", pressed: true },
  RightStickPress: { shape: "stick", label: "R", pressed: true },
  Dpad: { shape: "dpad" },
  DpadUp: { shape: "dpad", direction: "up" },
  DpadDown: { shape: "dpad", direction: "down" },
  DpadLeft: { shape: "dpad", direction: "left" },
  DpadRight: { shape: "dpad", direction: "right" },
  LeftTrackpad: { shape: "trackpad", label: "L" },
  RightTrackpad: { shape: "trackpad", label: "R" },
  LeftTrackpadPress: {
    shape: "trackpad",
    label: "L",
    pressed: true,
  },
  RightTrackpadPress: {
    shape: "trackpad",
    label: "R",
    pressed: true,
  },
  Touchpad: { shape: "touchpad", art: "dots" },
  TouchpadPress: { shape: "touchpad", art: "dots", pressed: true },
};
const NUMBERED: Record<string, Drawn> = {
  "3": numbered("3", "blue-sky"),
  "1": numbered("1", "green"),
  "4": numbered("4", "yellow-bright"),
  "2": numbered("2", "red-pink"),
};

export function glyphFor(
  label: PadLabel,
  family: PadFamily | PadPromptStyle = "xbox",
): PadGlyph {
  const name = NAMES[label] ?? label;
  const drawn = (family === "numbered" ? NUMBERED[label] : undefined) ??
    CONTROLS[label];
  // A label no pad Bureau knows carries is a word, so it reads as a key.
  if (!drawn) return { kind: "keycap", label, name };
  // The first Steam Controller's trackpads are round.
  const round = family === "steam-controller" && drawn.shape === "trackpad";
  return {
    kind: "control",
    ...drawn,
    ...(round ? { shape: "dish" as const } : {}),
    name,
  };
}

/** A stick an action only clicks is drawn pushed in. */
function clicked(label: PadLabel, action: PadAction): PadLabel {
  const isStick = label === "LeftStick" || label === "RightStick";
  const moves = (PAD_ACTIONS[action] as PadActionDefinition).axes !== undefined;
  return isStick && !moves ? `${label}Press` : label;
}

export function glyphsForAction(
  action: PadAction,
  pad: GamepadSnapshot | null,
  style: PadPromptStyle = "auto",
  confirm: "bottom" | "right" = "bottom",
): PadGlyph[] {
  const nativeAction = confirmAction(action, confirm);
  const origins = pad?.origins?.[nativeAction];
  if (origins?.length) {
    return origins.map((origin) => {
      if (origin.label) {
        if (style === "auto" || origin.label.includes("Trackpad")) {
          return glyphFor(clicked(origin.label, action), pad?.family);
        }
        const physical = labelsOf(pad).indexOf(origin.label);
        const label = physical < 0
          ? origin.label
          : labelsOf(null, style)[physical] ?? origin.label;
        return glyphFor(clicked(label, action), style);
      }
      if (origin.image) {
        return { kind: "image", source: origin.image, name: origin.name };
      }
      return { kind: "keycap", label: origin.name, name: origin.name };
    });
  }
  if (
    pad?.source === "steam" && (pad.actions || pad.origins)
  ) {
    return [];
  }
  const button = defaultActionButton(action);
  if (button !== undefined) {
    return [
      glyphFor(
        clicked(labelsOf(pad, style, confirm)[button]!, action),
        style === "auto" ? pad?.family : style,
      ),
    ];
  }
  const axes = (PAD_ACTIONS[action] as PadActionDefinition).axes;
  if (axes?.[0] === GamepadAxis.LEFT_X) return [glyphFor("LeftStick")];
  if (axes?.[0] === GamepadAxis.RIGHT_X) return [glyphFor("RightStick")];
  return [{ kind: "keycap", label: "—", name: "Unbound" }];
}

export function labelForButton(
  button: GamepadButton,
  pad: GamepadSnapshot | null,
  style: PadPromptStyle,
): PadLabel {
  return labelsOf(pad, style)[button] ?? "Button";
}
