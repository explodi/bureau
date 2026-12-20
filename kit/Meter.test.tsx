import { assertEquals } from "@std/assert";
import { Meter } from "./Meter.tsx";
import { createNativeRoot, nativeNodes } from "./primitives/reconciler.ts";

function dividers(weights: number[]) {
  const root = createNativeRoot(() => {});
  const segments = weights.map((weight) => ({ weight }));
  root.renderSync(<Meter mode="segmented" value={0} segments={segments} />);
  const widths = [...nativeNodes()]
    .filter((node) => node.props.surface === "meter-band")
    .map((node) => node.props.width);
  root.renderSync(null);
  return widths;
}

Deno.test("a single band has no divider at the end of the track", () => {
  assertEquals(dividers([1]), []);
});

Deno.test("dividers follow only bands with another visible band after them", () => {
  assertEquals(dividers([0, 1, 0, 2, 1, 0]), ["25%", "50%"]);
});

Deno.test("an empty track has no dividers", () => {
  assertEquals(dividers([0, 0]), []);
});
