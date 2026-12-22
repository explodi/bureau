import { assert, assertEquals } from "@std/assert";
import { combinations, PLAY_SPECIMENS, PLAYGROUNDS } from "./play.tsx";

Deno.test("each playground's code has a place for each of its controls", () => {
  for (const { title, code, controls } of PLAYGROUNDS) {
    const places = [...code.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name);
    assertEquals(
      new Set(places),
      new Set(controls.map(({ name }) => name)),
      title,
    );
  }
});

Deno.test("a playground starts, shows and is gestured at values it has", () => {
  for (const { title, controls, gesture } of PLAYGROUNDS) {
    const find = (name: string) => controls.find((each) => each.name === name);
    for (const { name, start, shown = [], values } of controls) {
      const ids = values.map(({ id }) => id);
      assertEquals(new Set(ids).size, ids.length, `${title} ${name}`);
      for (const id of [start, ...shown]) assert(ids.includes(id), id);
    }
    const { press, drag, wheel, listen } = gesture;
    for (const name of [press?.control, drag?.x, drag?.y, wheel, listen]) {
      if (name) assert(find(name), `${title} has no ${name}`);
    }
  }
});

Deno.test("every combination has a picture of its own", () => {
  const ids = new Set(PLAY_SPECIMENS.map(({ id }) => id));
  const expected = PLAYGROUNDS.reduce(
    (sum, playground) => sum + combinations(playground).length,
    0,
  );
  assertEquals(ids.size, expected);
});
