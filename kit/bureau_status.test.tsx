import { assertEquals } from "@std/assert";
import type { ReactNode } from "react";
import { Button, Frame, StatusBar } from "./Bureau.tsx";
import {
  createNativeRoot,
  type NativeNode,
  nativeNodes,
} from "./primitives/reconciler.ts";

type Listener = (is: boolean, visible?: boolean) => void;

/** A window whose status bar shows the hints of the controls in it. */
function shownWith(controls: ReactNode) {
  return (
    <Frame>
      {controls}
      <StatusBar>All quiet</StatusBar>
    </Frame>
  );
}

/** A window with one key that has a hint; what its status bar says, and how to use it. */
function windowWithAKey() {
  const root = createNativeRoot(() => {});
  const show = (controls: ReactNode) => root.renderSync(shownWith(controls));
  const key = <Button hint="Rings the bell.">Bell</Button>;
  show(key);
  const nodes = () => [...nativeNodes()];
  const button = nodes().find((node) => node.props.role === "button")!;
  const tell = (event: "onHoverChange" | "onFocusChange", ...is: boolean[]) => {
    (button.props[event] as Listener)(is[0]!, is[1]);
    show(key);
  };
  return {
    tell,
    remove: () => {
      show(null);
      show(null);
    },
    says: () => textOf(nodes()),
    close: () => root.renderSync(null),
  };
}

function textOf(nodes: NativeNode[]): string {
  // The status bar comes last.
  return nodes.findLast((node) => node.text !== "")?.text ?? "";
}

Deno.test("a hint shows while its control is pointed at", () => {
  const { tell, says, close } = windowWithAKey();
  assertEquals(says(), "All quiet");
  tell("onHoverChange", true);
  assertEquals(says(), "Rings the bell.");
  tell("onHoverChange", false);
  assertEquals(says(), "All quiet");
  close();
});

Deno.test("focus shows a hint where it is marked, and not after a click", () => {
  const { tell, says, close } = windowWithAKey();
  tell("onFocusChange", true, false);
  assertEquals(says(), "All quiet");
  tell("onFocusChange", true, true);
  assertEquals(says(), "Rings the bell.");
  tell("onFocusChange", false);
  assertEquals(says(), "All quiet");
  close();
});

Deno.test("a control that goes away takes its hint along", () => {
  const { tell, remove, says, close } = windowWithAKey();
  tell("onHoverChange", true);
  remove();
  assertEquals(says(), "All quiet");
  close();
});

Deno.test("a removed control does not clear another control's active hint", () => {
  const root = createNativeRoot(() => {});
  const show = (showOne: boolean) =>
    root.renderSync(shownWith(
      <>
        {showOne && <Button key="one" hint="First hint">One</Button>}
        <Button key="two" hint="Second hint">Two</Button>
      </>,
    ));
  show(true);
  const [one, two] = [...nativeNodes()].filter((node) =>
    node.props.role === "button"
  );
  (one!.props.onFocusChange as Listener)(true, true);
  (two!.props.onHoverChange as Listener)(true);
  show(false);
  show(false);
  assertEquals(textOf([...nativeNodes()]), "Second hint");
  root.renderSync(null);
});
