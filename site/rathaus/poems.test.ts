import { assertEquals } from "@std/assert";
import { missingFrom, POEMS } from "./poems.ts";

for (const poem of POEMS) {
  Deno.test(`the ${poem.name} poem uses its whole alphabet`, () => {
    assertEquals(missingFrom(poem), []);
  });
}
