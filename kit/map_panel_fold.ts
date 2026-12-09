/**
 * Where a screen is too small for a map's legend and its instrument together
 * (the iPad, iPhone and Android editions), one of them folds: the legend into
 * an "i" key, the instrument into its header. Pressing the folded one opens
 * it and folds the other. A view with only one of them never folds it, and
 * every view with both opens on its instrument. An instrument at work, a view
 * pushed on its stack, holds the screen: it stands open, and the legend folds
 * with no key, which would fold the instrument mid-task.
 */
import {
  createContext,
  useCallback,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
import { platform } from "platform";

/** Where the map's panels stand below a program's top bar, in UI points. */
export const MAP_PANELS_BELOW_BAR = 60;
/** Where they stand with no bar above them: as far from the top edge as from
 *  the side. */
export const MAP_PANELS_AT_EDGE = 10;
/** How far below the screen's top edge the map's panels stand: the legend,
 *  its folded key and the instruments. */
export const MapPanelTop = createContext(MAP_PANELS_BELOW_BAR);

export type MapPanel = "legend" | "instrument";

export type MapPanels = {
  /** The platform folds a panel while both are up. */
  folds: boolean;
  legends: number;
  instruments: number;
  /** The panel that stands open while both are up. */
  open: MapPanel;
  /** Instruments showing a view pushed on their stack. */
  working: number;
};

/** Whether `panel` stands folded among `panels`. */
export function isFolded(panel: MapPanel, panels: MapPanels): boolean {
  const bothUp = panels.legends > 0 && panels.instruments > 0;
  const open = panels.working > 0 ? "instrument" : panels.open;
  return panels.folds && bothUp && open !== panel;
}

/** Whether a folded panel shows the key that opens it. */
export function showsKey(panels: MapPanels): boolean {
  return panels.working === 0;
}

const mounted = { legend: 0, instrument: 0 };
let working = 0;
let open: MapPanel = "instrument";
const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function panelsNow(): MapPanels {
  return {
    folds: platform.capabilities.foldsMapPanels,
    legends: mounted.legend,
    instruments: mounted.instrument,
    open,
    working,
  };
}

/**
 * The fold of a map panel while it is up. `takesPart` false leaves it out: a
 * legend with nothing to key, an instrument laid in a page.
 */
export function useMapPanelFold(
  panel: MapPanel,
  takesPart = true,
): { folded: boolean; hasKey: boolean; unfold: () => void } {
  useLayoutEffect(() => {
    if (!takesPart) return;
    mounted[panel]++;
    changed();
    return () => {
      mounted[panel]--;
      if (mounted[panel] === 0) open = "instrument";
      changed();
    };
  }, [panel, takesPart]);
  const isPanelFolded = useSyncExternalStore(
    subscribe,
    () => takesPart && isFolded(panel, panelsNow()),
  );
  const hasKey = useSyncExternalStore(subscribe, () => showsKey(panelsNow()));
  const unfold = useCallback(() => {
    open = panel;
    changed();
  }, [panel]);
  return { folded: isPanelFolded, hasKey, unfold };
}

/** An instrument at work while `atWork`: a view is pushed on its stack. */
export function useMapPanelWork(atWork: boolean): void {
  useLayoutEffect(() => {
    if (!atWork) return;
    working++;
    changed();
    return () => {
      working--;
      changed();
    };
  }, [atWork]);
}
