/**
 * The floating hint a game mounts once at its root: the provider the kit's
 * tooltips, stamps and cards ask for, and the `Hint` that shows what they
 * hand it, under the node they name.
 */
import { type ReactNode, useMemo, useState } from "react";
import { host } from "bureau/host";
import { Hint } from "bureau/kit/Hint.tsx";
import { type HintActions, HintProvider } from "bureau/kit/hint_context.tsx";
import type { HintAnchor, HintState } from "bureau/kit/bureau_hint_channel.ts";

export function FloatingHints({ children }: { children: ReactNode }) {
  const [hint, setHint] = useState<HintState & { anchor: HintAnchor | null }>(
    { visible: false, content: null, x: 0, y: 0, anchor: null },
  );
  const actions = useMemo<HintActions>(() => ({
    showTooltip: (x, y, content) =>
      setHint({ visible: true, content, x, y, anchor: null }),
    showTooltipAtNode: (node, content) => {
      const rect = host.measure(node);
      const centerX = rect.left + rect.width / 2;
      const anchor = { topY: rect.top, bottomY: rect.bottom, centerX };
      setHint({ visible: true, content, x: centerX, y: rect.bottom, anchor });
    },
    hideTooltip: () => setHint((shown) => ({ ...shown, visible: false })),
    updateTooltipPosition: (x, y) => setHint((shown) => ({ ...shown, x, y })),
  }), []);
  return (
    <HintProvider value={actions}>
      {children}
      <Hint {...hint} />
    </HintProvider>
  );
}
