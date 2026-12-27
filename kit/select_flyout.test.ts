import { assertEquals } from "@std/assert";
import { placeFlyout } from "./select_flyout.ts";

const DESKTOP = { left: 0, top: 0, width: 1280, height: 720 };
const PHONE = { left: 0, top: 0, width: 390, height: 844 };
const FLYOUT = { width: 200, height: 260 };

Deno.test("a flyout stands on the right of its row, level with it", () => {
  const row = { left: 100, right: 260, top: 300, bottom: 332 };
  assertEquals(placeFlyout(row, FLYOUT, DESKTOP), { left: 262, top: 298 });
});

Deno.test("a flyout with no room on the right stands on the left", () => {
  const row = { left: 1000, right: 1160, top: 300, bottom: 332 };
  assertEquals(placeFlyout(row, FLYOUT, DESKTOP), { left: 798, top: 298 });
});

Deno.test("a flyout with room on neither side drops below its row", () => {
  const row = { left: 20, right: 200, top: 300, bottom: 332 };
  assertEquals(placeFlyout(row, FLYOUT, PHONE), { left: 182, top: 332 });
});

Deno.test("a flyout rises to stay on the screen", () => {
  const row = { left: 100, right: 260, top: 600, bottom: 632 };
  assertEquals(placeFlyout(row, FLYOUT, DESKTOP), { left: 262, top: 452 });
});

Deno.test("a flyout is placed from the safe area's corner", () => {
  const notched = { left: 50, top: 20, width: 1180, height: 680 };
  const row = { left: 150, right: 310, top: 320, bottom: 352 };
  assertEquals(placeFlyout(row, FLYOUT, notched), { left: 262, top: 298 });
});
