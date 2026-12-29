import { assertEquals } from "@std/assert";
import {
  HintAction,
  HintHeading,
  HintKeys,
  HintLine,
  HintPair,
  HintRows,
  HintWarning,
} from "./HintRows.tsx";
import { createNativeRoot, nativeNodes } from "./primitives/reconciler.ts";

Deno.test("the pointer goes through every row of a hint", () => {
  const root = createNativeRoot(() => {});
  root.renderSync(
    <HintRows>
      <HintLine>Click to plant</HintLine>
      <HintHeading>Hotel</HintHeading>
      <HintPair label="Rent">$1,200</HintPair>
      <HintWarning>No power here.</HintWarning>
      <HintAction>
        <HintKeys>Hold</HintKeys>
      </HintAction>
    </HintRows>,
  );

  const boxes = [...nativeNodes()].filter((node) => node.type === "bureau-box");
  const passing = boxes.map((box) => box.props.passThrough);

  assertEquals(passing, [true, true, true, true, true, true, true]);
  root.renderSync(null);
});
