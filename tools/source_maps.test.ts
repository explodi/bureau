import { assertEquals } from "@std/assert";
import { decodeMappings, joinSourceMaps, lookup } from "./source_maps.ts";

Deno.test("a joined map places each script's code in its own source", () => {
  const joined = joinSourceMaps([
    {
      line: 0,
      // Line 0, column 4 came from line 2, column 1.
      map: { version: 3, sources: ["a.ts"], names: [], mappings: "IAEC" },
    },
    {
      line: 3,
      // Line 1, column 0 came from line 5, column 0.
      map: { version: 3, sources: ["b.ts"], names: [], mappings: ";AAKA" },
    },
  ]);
  const lines = decodeMappings(joined.mappings);
  assertEquals(joined.sources, ["a.ts", "b.ts"]);
  assertEquals(lookup(lines, 0, 9), {
    generatedColumn: 4,
    source: 0,
    line: 2,
    column: 1,
  });
  assertEquals(lookup(lines, 4, 0), {
    generatedColumn: 0,
    source: 1,
    line: 5,
    column: 0,
  });
  assertEquals(lookup(lines, 3, 0), undefined);
});
