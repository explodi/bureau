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

function drawnStrip() {
  const root = createNativeRoot(() => {});
  root.renderSync(
    <Tabs
      id="sheets"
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

Deno.test("every tab's card reaches the strip's foot, where the page's rule lies", () => {
  const cards = drawnStrip().filter((node) => node.props.slant !== undefined);
  assertEquals(
    cards.map((card) => (card.props.inset as { bottom: number }).bottom),
    [0, 0],
  );
});

Deno.test("the open tab's card lays a line of its ground below its foot", () => {
  const cards = drawnStrip().filter((node) => node.props.slant !== undefined);
  assertEquals(cards.map((card) => card.props.surface), [
    "tab-top",
    "open-tab-on-face",
  ]);
});

Deno.test("the open tab alone stands above the page, over its rule", () => {
  const standing = drawnStrip().filter((node) =>
    node.props.position === "sticky"
  );
  assertEquals(standing.map((node) => node.props.id), ["sheets-general"]);
});

// The host shows a mark by its one rule for focus: a click's shows none.
Deno.test("both tabs hold their marks with neither focused, for the host to show", () => {
  const marks = drawnStrip().filter((node) =>
    node.props.look === "tab-focus-mark"
  );
  // Each mark is two pieces: its top run and its sides.
  assertEquals(marks.length, 4);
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

/** The native node of each ledger tab, before and after the selection moves. */
function nodesAcross(fromId: string, toId: string) {
  const root = createNativeRoot(() => {});
  const strip = (activeId: string) => (
    <Tabs
      id="ledgers"
      tabs={LEDGERS}
      activeId={activeId}
      onSelect={() => {}}
    />
  );
  const tabNodes = () =>
    nativeNodes()
      .filter((node) => node.props.look === "tab")
      .map((node) => `${node.props.id} ${node.id}`)
      .sort();
  root.renderSync(strip(fromId));
  const before = tabNodes();
  root.renderSync(strip(toId));
  const after = tabNodes();
  root.renderSync(null);
  return { before, after };
}

// A tab built anew would lose the focus a key or a click just gave it.
Deno.test("every tab keeps its node when the next tab opens", () => {
  const { before, after } = nodesAcross("payroll", "levies");
  assertEquals(after, before);
});

Deno.test("every tab keeps its node when the previous tab opens", () => {
  const { before, after } = nodesAcross("loans", "levies");
  assertEquals(after, before);
});
