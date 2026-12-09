import { assertEquals } from "@std/assert";
import { nextKey, padKeyRows } from "./pad_keyboard.ts";
import { padKeyboards } from "./pad_text.ts";

const ABC = padKeyRows("abc", "letters", "en");

Deno.test("right from a steps to s in its own row", () => {
  assertEquals(nextKey(ABC, { row: 1, col: 0 }, "right"), { row: 1, col: 1 });
});

Deno.test("right from p reaches Backspace, at the top row's end", () => {
  assertEquals(nextKey(ABC, { row: 0, col: 9 }, "right"), {
    row: 0,
    col: 10,
  });
});

Deno.test("right from a row's last key wraps to its first", () => {
  assertEquals(nextKey(ABC, { row: 0, col: 10 }, "right"), {
    row: 0,
    col: 0,
  });
});

Deno.test("left from a row's first key wraps to its last", () => {
  assertEquals(nextKey(ABC, { row: 0, col: 0 }, "left"), { row: 0, col: 10 });
});

Deno.test("down from s lands on z, below it", () => {
  assertEquals(nextKey(ABC, { row: 1, col: 1 }, "down"), { row: 2, col: 1 });
});

Deno.test("up from the space bar lands on v, above its middle", () => {
  assertEquals(nextKey(ABC, { row: 3, col: 1 }, "up"), { row: 2, col: 4 });
});

Deno.test("down from the bottom row stays put", () => {
  assertEquals(nextKey(ABC, { row: 3, col: 1 }, "down"), { row: 3, col: 1 });
});

Deno.test("down from Backspace lands on l, the second row's last", () => {
  assertEquals(nextKey(ABC, { row: 0, col: 10 }, "down"), { row: 1, col: 8 });
});

Deno.test("Backspace ends ABC's top row", () => {
  assertEquals(ABC[0]!.keys[10], { kind: "backspace" });
});

Deno.test("Shift starts ABC's third row", () => {
  assertEquals(ABC[2]!.keys[0], { kind: "shift" });
});

Deno.test("Spanish's own keyboard puts ñ in a row over ABC's", () => {
  const rows = padKeyRows("accents", "letters", "es");
  assertEquals(rows[0]!.keys[6], { kind: "char", char: "ñ" });
  assertEquals(rows[1]!.keys[0], { kind: "char", char: "q" });
});

Deno.test("Japanese cycles hiragana, katakana and ABC", () => {
  assertEquals(padKeyboards("ja"), ["hiragana", "katakana", "abc"]);
});

Deno.test("Spanish cycles its own keyboard and ABC", () => {
  assertEquals(padKeyboards("es"), ["accents", "abc"]);
});

Deno.test("English types with ABC alone", () => {
  assertEquals(padKeyboards("en"), ["abc"]);
});
