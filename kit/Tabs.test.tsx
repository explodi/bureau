import { assertEquals } from "@std/assert";
import { Tabs } from "./Tabs.tsx";
import {
  createNativeRoot,
  type NativeNode,
  nativeNodes,
} from "./primitives/reconciler.ts";

const SHEETS = [
  { id: "general", label: "General" },
  { id: "graphics", label: "Graphics" },
];

const LEDGERS = [
  { id: "payroll", label: "Payroll" },
  { id: "levies", label: "Levies" },
  { id: "loans", label: "Loans" },
];

function drawnStrip(ground?: "face" | "paper") {
  const root = createNativeRoot(() => {});
  root.renderSync(
    <Tabs
      id="sheets"
      ground={ground}
      tabs={SHEETS}
      activeId="general"
      onSelect={() => {}}
    />,
  );
  const nodes = [...nativeNodes()];
  root.renderSync(null);
  return nodes;
}

/** The ids of the tabs under a node in the order they paint, depth first. */
function tabsUnder(node: NativeNode): unknown[] {
  const own = node.props.look === "tab" ? [node.props.id] : [];
  return [...own, ...node.children.flatMap(tabsUnder)];
}

/** The order the ledgers' strip paints its tabs in with one of them open. */
function paintOrder(activeId: string) {
  const root = createNativeRoot(() => {});
  root.renderSync(
    <Tabs
      id="ledgers"
      tabs={LEDGERS}
      activeId={activeId}
      onSelect={() => {}}
    />,
  );
  const strip = nativeNodes().find((node) => node.props.id === "ledgers");
  const order = tabsUnder(strip!);
  root.renderSync(null);
  return order;
}

Deno.test("a filed tab answers the pointer as tall as the open one", () => {
  const nodes = drawnStrip();
  const open = nodes.find((node) => node.props.id === "sheets-general");
  const filed = nodes.find((node) => node.props.id === "sheets-graphics");
  assertEquals(
    { open: open?.props.height, filed: filed?.props.height },
    { open: 33, filed: 33 },
  );
});

Deno.test("a filed tab's card stands 4px lower than the open one's", () => {
  const cards = drawnStrip().filter((node) => node.props.slant !== undefined);
  // The open tab paints last, over both its neighbours.
  assertEquals(
    cards.map((card) => (card.props.inset as { top: number }).top),
    [4, 0],
  );
});

Deno.test("a filed tab's card ends a pixel above the strip's foot, where the page's rule is, and the open one reaches it", () => {
  const cards = drawnStrip().filter((node) => node.props.slant !== undefined);
  assertEquals(
    cards.map((card) => (card.props.inset as { bottom: number }).bottom),
    [1, 0],
  );
});

Deno.test("a strip in a notebook hangs a pixel over its page, whose top row is the rule", () => {
  const strip = drawnStrip("face").find((node) => node.props.id === "sheets");
  assertEquals(strip?.props.margin, [0, 0, -1, 0]);
});

Deno.test("a strip on an instrument's paper stands on its frame, which rings the paper from outside", () => {
  const strip = drawnStrip("paper").find((node) => node.props.id === "sheets");
  assertEquals(strip?.props.margin, [0, 0, 0, 0]);
});

Deno.test("the tabs after the open one paint last one first, so each lies over the one further off", () => {
  assertEquals(paintOrder("payroll"), [
    "ledgers-loans",
    "ledgers-levies",
    "ledgers-payroll",
  ]);
});

Deno.test("the tabs before the open one paint in their order, so each lies over the one further off", () => {
  assertEquals(paintOrder("loans"), [
    "ledgers-payroll",
    "ledgers-levies",
    "ledgers-loans",
  ]);
});

Deno.test("the open tab paints after the tabs on both its sides", () => {
  assertEquals(paintOrder("levies"), [
    "ledgers-payroll",
    "ledgers-loans",
    "ledgers-levies",
  ]);
});
