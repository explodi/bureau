import { assert } from "@std/assert";
import { exampleSource, LOOP } from "./example.ts";

Deno.test("the loop the home page shows is the example game's", () => {
  // A comment at the end of a line may be left off.
  const lines = exampleSource("src/main.cpp").split("\n")
    .map((line) => line.trim().replace(/\s+\/\/.*$/, ""));
  let from = 0;
  for (const shown of LOOP.split("\n").map((line) => line.trim())) {
    if (!shown) continue;
    const at = lines.indexOf(shown, from);
    assert(at >= 0, `src/main.cpp has no "${shown}" after line ${from}`);
    from = at + 1;
  }
});
