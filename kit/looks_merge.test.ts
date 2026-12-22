import { assertEquals, assertThrows } from "@std/assert";
import { withChanges } from "./looks_merge.ts";

Deno.test("a table no one changes is the kit's own", () => {
  const tempos = { snap: 120, fill: 240 };
  assertEquals(withChanges("tempos", tempos, undefined), tempos);
});

Deno.test("a change keeps what it does not name", () => {
  const controls = {
    standard: { height: 33, icon: 20 },
    large: { height: 44 },
  };
  assertEquals(
    withChanges("controls", controls, { standard: { height: 40 } }),
    { standard: { height: 40, icon: 20 }, large: { height: 44 } },
  );
});

Deno.test("a changed list replaces the kit's whole", () => {
  assertEquals(
    withChanges("bevels", { raised: ["ring", "top"] }, { raised: ["ring"] }),
    { raised: ["ring"] },
  );
});

Deno.test("a change can set what the kit leaves out", () => {
  assertEquals(
    withChanges<unknown>("typeStyles", { body: { size: 14 } }, {
      body: { italic: true },
    }),
    { body: { size: 14, italic: true } },
  );
});

Deno.test("a name the kit does not have is refused", () => {
  assertThrows(
    () => withChanges("palette", { red: "#ac3232" }, { rde: "#ff0000" }),
    Error,
    'looks: palette has no "rde"',
  );
});
