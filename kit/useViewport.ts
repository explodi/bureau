/**
 * Reactive viewport and display-fold geometry. Subscribes to layout updates
 * and only triggers a re-render when the safe-area rectangle or active fold
 * division actually changes.
 */
import { useEffect, useState } from "react";
import { host, type HostDivision, type HostViewport } from "bureau/host";

export interface ViewportSnapshot {
  viewport: HostViewport;
  division: HostDivision | null;
}

/** A rectangular pane inside the safe-area viewport, in UI pixels. */
export interface ViewportPane {
  left: number;
  top: number;
  width: number;
  height: number;
}

function sameDivision(
  a: HostDivision | null,
  b: HostDivision | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.axis === b.axis &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height;
}

function sameSnapshot(a: ViewportSnapshot, b: ViewportSnapshot): boolean {
  return a.viewport.left === b.viewport.left &&
    a.viewport.top === b.viewport.top &&
    a.viewport.width === b.viewport.width &&
    a.viewport.height === b.viewport.height &&
    sameDivision(a.division, b.division);
}

function readSnapshot(): ViewportSnapshot {
  return {
    viewport: host.viewport(),
    division: host.division(),
  };
}

/**
 * The current safe-area viewport and active fold division, refreshed whenever
 * the host resizes, rotates, changes safe-area insets, or folds/unfolds.
 */
export function useViewport(): ViewportSnapshot {
  const [snapshot, setSnapshot] = useState<ViewportSnapshot>(readSnapshot);
  useEffect(() => {
    const sync = () => {
      const next = readSnapshot();
      setSnapshot((prev) => sameSnapshot(prev, next) ? prev : next);
    };
    sync();
    return host.observeLayout(sync);
  }, []);
  return snapshot;
}

/**
 * Splits `viewport` around an active `division` into two unobstructed panes
 * (`first`: top or left, `second`: bottom or right), or null when flat.
 */
export function splitPanes(
  viewport: Pick<HostViewport, "width" | "height">,
  division: HostDivision | null,
): { first: ViewportPane; second: ViewportPane } | null {
  if (!division) return null;
  if (division.axis === "vertical") {
    const leftWidth = Math.max(0, division.left);
    const rightLeft = Math.min(viewport.width, division.right);
    const rightWidth = Math.max(0, viewport.width - rightLeft);
    return {
      first: { left: 0, top: 0, width: leftWidth, height: viewport.height },
      second: {
        left: rightLeft,
        top: 0,
        width: rightWidth,
        height: viewport.height,
      },
    };
  }
  const topHeight = Math.max(0, division.top);
  const bottomTop = Math.min(viewport.height, division.bottom);
  const bottomHeight = Math.max(0, viewport.height - bottomTop);
  return {
    first: { left: 0, top: 0, width: viewport.width, height: topHeight },
    second: {
      left: 0,
      top: bottomTop,
      width: viewport.width,
      height: bottomHeight,
    },
  };
}

/** True when a horizontal fold divides the viewport into upper and lower panes
 *  large enough for tabletop/laptop split layouts. */
export function isTabletopDivision(
  viewport: Pick<HostViewport, "width" | "height">,
  division: HostDivision | null,
  minPaneHeight = 240,
): boolean {
  if (division?.axis !== "horizontal") return false;
  const panes = splitPanes(viewport, division);
  return panes !== null && panes.first.height >= minPaneHeight &&
    panes.second.height >= minPaneHeight;
}

/** True when a vertical fold divides the viewport into left and right pages
 *  large enough for two-page book layouts. */
export function isBookDivision(
  viewport: Pick<HostViewport, "width" | "height">,
  division: HostDivision | null,
  minPaneWidth = 300,
): boolean {
  if (division?.axis !== "vertical") return false;
  const panes = splitPanes(viewport, division);
  return panes !== null && panes.first.width >= minPaneWidth &&
    panes.second.width >= minPaneWidth;
}
