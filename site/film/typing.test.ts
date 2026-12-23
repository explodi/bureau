import { assert, assertEquals } from "@std/assert";
import { apply, typing } from "./typing.ts";

const FIRST = `import { Text } from "bureau/primitives";

export function Shop() {
  const { basin } = useCompany();
  return <Text>{basin}</Text>;
}
`;
const SECOND = `import { Text } from "bureau/primitives";
import { Window } from "bureau/kit/Bureau.tsx";

export function Shop() {
  const { basin, price } = useCompany();
  return (
    <Window title="The bath shop">
      <Text>{basin}</Text>
    </Window>
  );
}
`;

Deno.test("Typing leads from one version to the next, both ways", () => {
  for (const [before, after] of [[FIRST, SECOND], [SECOND, FIRST]]) {
    assertEquals(typing(before!, after!).reduce(apply, before!), after);
  }
  assertEquals(typing(FIRST, FIRST), []);
  assertEquals(typing("a", "b\nc").reduce(apply, "a"), "b\nc");
});

Deno.test("Typing goes forward in time, and changes no more than it must", () => {
  const strokes = typing(FIRST, SECOND);
  strokes.reduce((last, { ms }) => {
    assert(ms >= last);
    return ms;
  }, 0);
  const price = typing("{ basin }", "{ basin, price }");
  assertEquals(price.map(({ inserted }) => inserted).join(""), ", price");
  assertEquals(price[0]!.at, "{ basin".length);
});

Deno.test("A new line is opened before it is typed into", () => {
  const before = "a\nc\n";
  const steps: string[] = [];
  typing(before, "a\n  b\nc\n").reduce((text, stroke) => {
    steps.push(apply(text, stroke));
    return steps.at(-1)!;
  }, before);
  assertEquals(steps, ["a\n\nc\n", "a\n  \nc\n", "a\n  b\nc\n"]);
});
