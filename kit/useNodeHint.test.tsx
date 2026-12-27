import { assertEquals } from "@std/assert";
import { Box } from "bureau/primitives";
import { CardRow } from "./Card.tsx";
import { type HintActions, HintProvider } from "./hint_context.tsx";
import { createNativeRoot, nativeNodes } from "./primitives/reconciler.ts";
import { useNodeHint } from "./useNodeHint.ts";

Deno.test("a hint goes when the box that shows it is taken away", () => {
  const told: string[] = [];
  const hints: HintActions = {
    showTooltip: () => {},
    showTooltipAtNode: () => told.push("shown"),
    hideTooltip: () => told.push("hidden"),
    updateTooltipPosition: () => {},
  };
  const root = createNativeRoot(() => {});
  root.renderSync(
    <HintProvider value={hints}>
      <CardRow label="Construction" figureHint="50 days left">bar</CardRow>
    </HintProvider>,
  );
  const figure = [...nativeNodes()].find((node) => node.props.onHoverChange)!;
  (figure.props.onHoverChange as (inside: boolean) => void)(true);

  root.renderSync(<HintProvider value={hints}>{null}</HintProvider>);

  assertEquals(told, ["shown", "hidden"]);
  root.renderSync(null);
});

Deno.test("a conditional child box hides its hint when removed while its parent stays mounted", () => {
  const told: string[] = [];
  const hints: HintActions = {
    showTooltip: () => {},
    showTooltipAtNode: () => told.push("shown"),
    hideTooltip: () => told.push("hidden"),
    updateTooltipPosition: () => {},
  };
  function Panel({ showBadge }: { showBadge: boolean }) {
    const tip = useNodeHint();
    return <Box>{showBadge && <Box {...tip("detail")} />}</Box>;
  }
  const root = createNativeRoot(() => {});
  root.renderSync(
    <HintProvider value={hints}>
      <Panel showBadge />
    </HintProvider>,
  );
  const badge = [...nativeNodes()].find((node) => node.props.onHoverChange)!;
  (badge.props.onHoverChange as (inside: boolean) => void)(true);

  root.renderSync(
    <HintProvider value={hints}>
      <Panel showBadge={false} />
    </HintProvider>,
  );

  assertEquals(told, ["shown", "hidden"]);
  root.renderSync(null);
});

Deno.test("unmounting an earlier hint owner does not hide a newer hint", () => {
  const told: string[] = [];
  const hints: HintActions = {
    showTooltip: () => {},
    showTooltipAtNode: () => told.push("shown"),
    hideTooltip: () => told.push("hidden"),
    updateTooltipPosition: () => {},
  };
  const root = createNativeRoot(() => {});
  root.renderSync(
    <HintProvider value={hints}>
      <CardRow key="a" label="A" figureHint="first">a</CardRow>
      <CardRow key="b" label="B" figureHint="second">b</CardRow>
    </HintProvider>,
  );
  const [first, second] = [...nativeNodes()].filter((node) =>
    node.props.onHoverChange
  );
  (first!.props.onFocusChange as (focused: boolean) => void)(true);
  (second!.props.onHoverChange as (inside: boolean) => void)(true);

  root.renderSync(
    <HintProvider value={hints}>
      <CardRow key="b" label="B" figureHint="second">b</CardRow>
    </HintProvider>,
  );

  assertEquals(told, ["shown", "shown"]);
  root.renderSync(null);
});
