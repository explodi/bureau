import { assertEquals } from "@std/assert";
import {
  getFocusedNode,
  host,
  type HostNode,
  installHost,
  notifyFocus,
} from "bureau/host";
import { manageDialogFocus } from "./dialog_focus.ts";

let nextId = 1;
const node = (): HostNode => ({
  id: nextId++,
  type: "bureau-box",
  props: {},
  text: "",
  children: [],
  attached: true,
});

/** A dialog with one key, in its body or in its footer, that opened while another key
 * had the focus. `layOut` stands for the view's next turn. */
function openDialog(place: "body" | "footer") {
  const [root, body, footer, key, before] = [
    node(),
    node(),
    node(),
    node(),
    node(),
  ];
  const holder = place === "body" ? body : footer;
  const inside = [body, footer, key];
  let waiting: (() => void)[] = [];
  let layoutChanged = () => {};
  const restoreHost = installHost({
    ...host,
    focusables: (of) => of === holder ? [key] : [],
    contains: (of, node) =>
      node === of || (of === root && node !== null && inside.includes(node)),
    connected: () => true,
    focus: (next) => next && notifyFocus(next),
    afterLayout: (callback) => {
      waiting.push(callback);
      return () => waiting = waiting.filter((one) => one !== callback);
    },
    observeLayout: (update) => {
      layoutChanged = update;
      return () => {};
    },
    markNavigable: () => () => {},
  });
  notifyFocus(before);
  const close = manageDialogFocus({
    root,
    body: () => body,
    footer: () => footer,
  });
  const layOut = () => {
    layoutChanged();
    for (const callback of waiting.splice(0)) callback();
  };
  layOut();
  return {
    key,
    before,
    layOut,
    close: () => {
      close();
      const left = getFocusedNode();
      restoreHost();
      return left;
    },
  };
}

for (const place of ["body", "footer"] as const) {
  Deno.test(`a dialog focuses the key in its ${place}, and gives the focus back`, () => {
    const { key, before, close } = openDialog(place);
    assertEquals(getFocusedNode(), key);
    assertEquals(close(), before);
  });

  Deno.test(`a dialog with a key in its ${place} leaves a focus that moved elsewhere`, () => {
    const { layOut, close } = openDialog(place);
    const elsewhere = node();
    notifyFocus(elsewhere);
    layOut();
    layOut();
    assertEquals(getFocusedNode(), elsewhere);
    assertEquals(close(), elsewhere);
  });
}
