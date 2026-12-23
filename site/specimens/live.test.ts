import { assert, assertEquals } from "@std/assert";
import { FAILURE, SAVES } from "./live.tsx";

const sourceOf = (file: string) =>
  Deno.readTextFileSync(new URL(`./live/${file}`, import.meta.url));

Deno.test("the failure the home page shows is where the last save throws", () => {
  const [, line, column] = FAILURE.stack.match(/:(\d+):(\d+)\)$/)!;
  const thrower = sourceOf(SAVES.at(-1)!.file).split("\n")[Number(line) - 1]!;
  assert(thrower.slice(Number(column) - 1).startsWith("offer!.price"), thrower);
});

Deno.test("every save keeps the hooks of the one before it, and so its state", () => {
  const hooks = SAVES.map(({ file }) => sourceOf(file).match(/= use\w+\(.*/g));
  for (const used of hooks) assertEquals(used, ["= useState(1);"]);
});
