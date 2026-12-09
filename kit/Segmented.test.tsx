import { assertEquals } from "@std/assert";
import { Segmented } from "./Segmented.tsx";
import { createNativeRoot, nativeNodes } from "./primitives/reconciler.ts";

const VIEWS = [
  { id: "air", label: "Air", icon: "/icons/air.png" },
  { id: "heat", label: "Heat", icon: "/icons/heat.png" },
] as const;

function drawnStrip() {
  const root = createNativeRoot(() => {});
  root.renderSync(
    <Segmented segments={VIEWS} activeId="air" onSelect={() => {}} />,
  );
  const nodes = [...nativeNodes()];
  root.renderSync(null);
  return nodes;
}

Deno.test("an icon key draws its icon", () => {
  const icon = drawnStrip().find((node) =>
    node.props.source === "/icons/heat.png"
  );
  assertEquals(icon?.props.width, 16);
});

Deno.test("an icon key writes no label", () => {
  const words = drawnStrip().filter((node) => node.type === "#text");
  assertEquals(words, []);
});

Deno.test("an icon key is named by its label", () => {
  const key = drawnStrip().find((node) => node.props.label === "Heat");
  assertEquals(key?.props.selected, false);
});

Deno.test("an unchosen icon stands back", () => {
  const icon = drawnStrip().find((node) =>
    node.props.source === "/icons/heat.png"
  );
  assertEquals(icon?.props.opacity, 0.55);
});

Deno.test("the chosen icon is drawn whole", () => {
  const icon = drawnStrip().find((node) =>
    node.props.source === "/icons/air.png"
  );
  assertEquals(icon?.props.opacity, undefined);
});
