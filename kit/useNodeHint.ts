import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { useHintActions } from "./hint_context.tsx";
import type { HostNode } from "./primitives/host.ts";

// The last `useNodeHint` trigger that showed the floating hint: a stale
// unmount or detach from an earlier trigger never hides a newer one's hint.
let activeNodeHintOwner: symbol | null = null;

/**
 * Hover and focus that drive the floating hint (<Hint>) from a primitive
 * `Box`: spread `{...tip(content)}` on the box. Focus mirrors hover so a pad
 * gets the same hints as the mouse. Inside a window, help goes to the status
 * bar instead (`useBoxHint`).
 */
export function useNodeHint() {
  const { showTooltipAtNode, hideTooltip } = useHintActions();
  const attached = useRef(new Set<HostNode>());
  const active = useRef<{ node: HostNode; token: symbol } | null>(null);

  const hideIfActive = useCallback(() => {
    const shown = active.current;
    active.current = null;
    if (shown && activeNodeHintOwner === shown.token) {
      activeNodeHintOwner = null;
      hideTooltip();
    }
  }, [hideTooltip]);

  // A conditional child box taken away while its parent stays mounted hears
  // no leave: check after each commit whether its node is still attached.
  useEffect(() => {
    const shown = active.current;
    if (shown && !attached.current.has(shown.node)) {
      hideIfActive();
    }
  });

  // A hook owner taken away hears no leave, and its hint would stay up.
  useEffect(() => hideIfActive, [hideIfActive]);

  return useCallback(
    (content: ReactNode) => {
      let anchor: HostNode | null = null;
      const show = (shown: boolean) => {
        if (!shown || !anchor) {
          if (!anchor || active.current?.node === anchor) hideIfActive();
          return;
        }
        const token = Symbol();
        activeNodeHintOwner = token;
        active.current = { node: anchor, token };
        showTooltipAtNode(anchor, content);
      };
      return {
        nodeRef: (node: HostNode | null) => {
          if (node !== null) {
            attached.current.add(node);
            anchor = node;
          } else if (anchor !== null) {
            attached.current.delete(anchor);
            anchor = null;
          }
        },
        onHoverChange: (inside: boolean) => show(inside),
        onFocusChange: (focused: boolean) => show(focused),
      };
    },
    [showTooltipAtNode, hideIfActive],
  );
}
