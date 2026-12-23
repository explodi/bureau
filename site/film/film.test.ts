import { assertEquals, assertStringIncludes } from "@std/assert";
import film from "./film.json" with { type: "json" };
import { colouredLines, filmed, SHOP, versions } from "./film.ts";

Deno.test("The film ends on the example's own file, a save to each piece", () => {
  const all = versions();
  assertEquals(all.length, film.steps.length + 1);
  assertEquals(all.at(-1), Deno.readTextFileSync(SHOP));
  assertStringIncludes(all[0]!, "<Price />");
});

Deno.test("Its keys type every save in time, and then undo them all", () => {
  const { opening, keys, steps, undone } = filmed();
  const lines = [...opening];
  const at = (seconds: number) => {
    lines.splice(0, lines.length, ...opening);
    for (const key of keys.filter(({ at }) => at <= seconds)) {
      lines.splice(key.line, key.removed, ...key.lines);
    }
    return lines;
  };
  versions().slice(1).forEach((text, index) => {
    assertEquals(at(steps[index]!.saved), colouredLines(text));
  });
  assertEquals(at(undone), opening);
});

Deno.test("It is calm, and still short", () => {
  const { seconds, steps, undone } = film;
  assertEquals(seconds >= 18 && seconds <= 30, true);
  // Two seconds to look at each change before the next key.
  steps.forEach(({ shown }, index) => {
    const next = steps[index + 1]?.starts ?? undone;
    assertEquals(next - shown >= 2, true);
  });
  const times = steps.flatMap(({ starts, saved, shown }) => [
    starts,
    saved,
    shown,
  ]);
  const all = [0, ...times, undone, seconds];
  assertEquals(all, all.toSorted((a, b) => a - b));
});
