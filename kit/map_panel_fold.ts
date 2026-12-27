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
import { isBookDivision, useViewport } from "./useViewport.ts";

/** Where the map's panels stand below a program's top bar, in UI points. */
export const MAP_PANELS_BELOW_BAR = 60;
/** Where they stand with no bar above them: as far from the top edge as from
 *  the side. */
export const MAP_PANELS_AT_EDGE = 10;
/** How far below the screen's top edge the map's panels stand: the legend,
 *  its folded key and the instruments. */
export const MapPanelTop = createContext(MAP_PANELS_BELOW_BAR);

/** Below this width, a left-side inspection card collides with a right-side
 *  map instrument (two 280px panels + margins), so the instrument folds. */
export const MAP_CARD_OVERLAP_WIDTH = 580;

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
  /** A left-side inspection card is open on a narrow viewport. */
  cardConflicts?: boolean;
};

/** Whether `panel` stands folded among `panels`. */
export function isFolded(panel: MapPanel, panels: MapPanels): boolean {
  if (panel === "instrument" && panels.cardConflicts && panels.working === 0) {
    return true;
  }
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
let cards = 0;
let open: MapPanel = "instrument";
const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function panelsNow(bookFold: boolean, narrowViewport: boolean): MapPanels {
  return {
    // In book posture the legend and instrument sit on opposite pages of the
    // fold, so both stay open side by side.
    folds: platform.capabilities.foldsMapPanels && !bookFold,
    legends: mounted.legend,
    instruments: mounted.instrument,
    open,
    working,
    cardConflicts: narrowViewport && cards > 0,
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
  const { viewport, division } = useViewport();
  const bookFold = isBookDivision(viewport, division);
  const narrowViewport = viewport.width < MAP_CARD_OVERLAP_WIDTH;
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
    () => takesPart && isFolded(panel, panelsNow(bookFold, narrowViewport)),
  );
  const hasKey = useSyncExternalStore(
    subscribe,
    () => showsKey(panelsNow(bookFold, narrowViewport)),
  );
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

/** Registers an open left-side inspection card so narrow screens fold the
 *  opposite map instrument instead of overlapping the two 280px panels. */
export function useMapCardOpen(isOpen: boolean): void {
  useLayoutEffect(() => {
    if (!isOpen) return;
    cards++;
    changed();
    return () => {
      cards--;
      changed();
    };
  }, [isOpen]);
}
