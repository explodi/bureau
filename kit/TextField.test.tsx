import { assertEquals } from "@std/assert";
import type { ReactNode } from "react";
import { type Host, type HostNode, installHost } from "bureau/host";
import type { KeyEvent } from "bureau/primitives";
import { DialogSurface } from "./dialog_focus.ts";
import { TextField } from "./TextField.tsx";
import {
  createNativeRoot,
  type NativeNode,
  nativeNodes,
} from "./primitives/reconciler.ts";

function fakeHost(services: Partial<Host>): Host {
  return new Proxy(services as Host, {
    get(target, name) {
      const service = Reflect.get(target, name);
      if (!service) throw new Error(`Unexpected host call: ${String(name)}`);
      return service;
    },
  });
}

/** The type style the field's input is set in. */
function inputStyle(element: ReactNode): unknown {
  const root = createNativeRoot(() => {});
  root.renderSync(element);
  const field = [...nativeNodes()].find((node: NativeNode) =>
    node.type === "bureau-field"
  );
  root.renderSync(null);
  return field?.props.typeStyle;
}

function keyDown(key: string, mods: Partial<KeyEvent> = {}): KeyEvent {
  return {
    key,
    code: key,
    phase: "down",
    repeat: false,
    shift: false,
    control: false,
    alt: false,
    meta: false,
    ...mods,
  };
}

function withField(
  element: ReactNode,
  run: (
    field: NativeNode,
    dispatch: (handler: string, ...args: unknown[]) => unknown,
  ) => void,
) {
  const root = createNativeRoot(() => {});
  root.renderSync(element);
  const field = [...nativeNodes()].find((node: NativeNode) =>
    node.type === "bureau-field"
  );
  if (!field) throw new Error("expected a bureau-field node");
  try {
    run(field, (handler, ...args) => root.dispatch(field.id, handler, ...args));
  } finally {
    root.renderSync(null);
  }
}

Deno.test("a name being typed is capitalized", () => {
  assertEquals(
    inputStyle(<TextField value="newtown" placeholder="Up to 16" capitalize />),
    "ui-16-capitalize-solid",
  );
});

Deno.test("an empty name's placeholder keeps its own case", () => {
  assertEquals(
    inputStyle(<TextField value="" placeholder="Up to 16" capitalize />),
    "ui-16-solid",
  );
});

Deno.test("digitsOnly passes Enter, Escape, Backspace and digits, and blocks punctuation", () => {
  withField(
    <TextField type="number" digitsOnly value={10} />,
    (_field, dispatch) => {
      assertEquals(dispatch("onKey", keyDown("Enter")), false);
      assertEquals(dispatch("onKey", keyDown("Escape")), false);
      assertEquals(dispatch("onKey", keyDown("Backspace")), false);
      assertEquals(dispatch("onKey", keyDown("Home")), false);
      assertEquals(dispatch("onKey", keyDown("5")), false);
      assertEquals(dispatch("onKey", keyDown("a", { meta: true })), false);
      assertEquals(dispatch("onKey", keyDown(".")), true);
      assertEquals(dispatch("onKey", keyDown("-")), true);
      assertEquals(dispatch("onKey", keyDown("e")), true);
    },
  );
});

Deno.test("digitsOnly strips non-digits from onChange values", () => {
  let received = "";
  withField(
    <TextField
      type="number"
      digitsOnly
      value={10}
      onValueChange={(next) => {
        received = next;
      }}
    />,
    (_field, dispatch) => {
      dispatch("onChange", "-12.5");
      assertEquals(received, "125");
    },
  );
});

Deno.test("Enter without onEnter returns focus to the enclosing dialog surface", () => {
  let returnedToDialog = 0;
  withField(
    <DialogSurface.Provider
      value={() => {
        returnedToDialog += 1;
      }}
    >
      <TextField type="number" value={15} />
    </DialogSurface.Provider>,
    (_field, dispatch) => {
      dispatch("onSubmit", "15");
      assertEquals(returnedToDialog, 1);
    },
  );
});

Deno.test("Enter without onEnter blurs a field outside a dialog", () => {
  const blurred: Array<HostNode | null | undefined> = [];
  const restore = installHost(fakeHost({
    setInputMode() {},
    setGamepadConnected() {},
    blur: (node) => {
      blurred.push(node);
    },
  }));
  try {
    withField(<TextField type="number" value={15} />, (field, dispatch) => {
      dispatch("onSubmit", "15");
      assertEquals(blurred, [field]);
    });
  } finally {
    restore();
  }
});

Deno.test("Enter with onEnter calls onEnter instead of returning to the dialog", () => {
  let returnedToDialog = 0;
  let submitted = "";
  withField(
    <DialogSurface.Provider
      value={() => {
        returnedToDialog += 1;
      }}
    >
      <TextField
        value="rosebud"
        onEnter={(value) => {
          submitted = value;
        }}
      />
    </DialogSurface.Provider>,
    (_field, dispatch) => {
      dispatch("onSubmit", "rosebud");
      assertEquals(submitted, "rosebud");
      assertEquals(returnedToDialog, 0);
    },
  );
});
