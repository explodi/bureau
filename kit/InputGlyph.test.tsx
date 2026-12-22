import { assertEquals } from "@std/assert";
import { glyphFor, glyphsForAction } from "./input/pad_glyphs.ts";
import { glyphForKey } from "./input/keyboard_prompts.ts";
import { inputGlyph } from "./primitives/input_glyph.ts";
import { INPUT_GLYPH_METRICS } from "./tokens.ts";

const shapeOf = (label: string, family?: Parameters<typeof glyphFor>[1]) => {
  const glyph = glyphFor(label, family);
  return glyph.kind === "control" ? glyph.shape : glyph.kind;
};

Deno.test("each control on a pad has the shape under the player's finger", () => {
  assertEquals(shapeOf("A"), "round");
  assertEquals(shapeOf("Cross", "playstation"), "round");
  assertEquals(shapeOf("LB"), "bumper");
  assertEquals(shapeOf("ZR", "nintendo"), "trigger");
  assertEquals(shapeOf("L4", "steam-deck"), "paddle");
  assertEquals(shapeOf("LeftStick"), "stick");
  assertEquals(shapeOf("DpadUp"), "dpad");
  assertEquals(shapeOf("LeftTrackpad", "steam-deck"), "trackpad");
  assertEquals(shapeOf("LeftTrackpad", "steam-controller"), "dish");
  assertEquals(shapeOf("A new pad's own word"), "keycap");
});

Deno.test("a stick an action moves stands up, and one it clicks is pushed in", () => {
  const [moved] = glyphsForAction("menu_scroll", null);
  assertEquals(moved?.kind === "control" && moved.shape, "stick");
  assertEquals(moved?.kind === "control" && moved.pressed, undefined);
  const pad = {
    id: "deck",
    source: "steam" as const,
    buttons: [],
    axes: [],
    origins: { menu_confirm: [{ label: "LeftStick", name: "L3" }] },
  };
  const [clicked] = glyphsForAction("menu_confirm", pad);
  assertEquals(clicked?.kind === "control" && clicked.pressed, true);
});

Deno.test("an arrow key carries its arrow, and a mouse button its mouse", () => {
  assertEquals(glyphForKey("ArrowUp"), {
    kind: "control",
    shape: "key",
    art: "up",
    name: "Arrow Up",
  });
  assertEquals(glyphForKey("Mouse3"), {
    kind: "control",
    shape: "mouse",
    art: "right",
    name: "Mouse 3",
  });
  assertEquals(glyphForKey("KeyQ").kind, "keycap");
});

Deno.test("a glyph is one node, unless the platform hands over a picture", () => {
  const drawn = inputGlyph(
    { glyph: [glyphFor("LB"), glyphFor("A")], size: "hint" },
    null,
  );
  assertEquals(drawn.type, "bureau-glyph");
  const mixed = inputGlyph(
    {
      glyph: [
        glyphFor("LB"),
        { kind: "image", source: "data:image/png;base64,", name: "Paddle" },
      ],
      size: "hint",
    },
    null,
  );
  assertEquals(mixed.type, "bureau-box");
});

Deno.test("every glyph size is a whole number of pixels", () => {
  for (const { height } of Object.values(INPUT_GLYPH_METRICS.sizes)) {
    assertEquals(height, Math.round(height));
  }
});
