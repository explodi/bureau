/**
 * The hint bus behind Bureau's status bar: the context <Frame> provides,
 * and the hooks controls write through. Bureau has NO floating tooltips; a
 * control's help text goes into its window's status bar while it is focused or
 * hovered (see Bureau.tsx for the why).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";

export type StatusContextValue = {
  hint: string;
  setHint: (next: string) => void;
  setHintForOwner?: (owner: symbol, next: string) => void;
  clearHintIfOwner?: (owner: symbol) => void;
};

export const StatusContext = createContext<
  StatusContextValue | null
>(null);

/**
 * Write a line into the enclosing <StatusBar>. Outside a <Frame>
 * the returned setter is a no-op, so a control can offer status help without
 * knowing whether its window has a status bar.
 */
export function useStatus(): (next: string) => void {
  const ctx = useContext(StatusContext);
  return useCallback((next: string) => ctx?.setHint(next), [ctx]);
}

/**
 * What a control does with its hint: it stands in the status bar while the
 * control is pointed at or its focus is marked, and leaves with a control
 * that goes away. The focus a click leaves is not marked, and says nothing.
 */
export function useHint(hint?: string) {
  const ctx = useContext(StatusContext);
  const setHint = ctx?.setHint;
  const setHintForOwner = ctx?.setHintForOwner;
  const clearHintIfOwner = ctx?.clearHintIfOwner;
  const owner = useRef<symbol | null>(null);
  const isShown = useRef(false);
  useEffect(() => () => {
    if (!isShown.current) return;
    isShown.current = false;
    if (clearHintIfOwner && owner.current !== null) {
      clearHintIfOwner(owner.current);
    } else {
      setHint?.("");
    }
  }, [clearHintIfOwner, setHint]);
  return useMemo(() => {
    const show = (shown: boolean) => {
      if (!hint) return;
      isShown.current = shown;
      if (shown) {
        owner.current ??= Symbol();
        if (setHintForOwner) setHintForOwner(owner.current, hint);
        else setHint?.(hint);
        return;
      }
      if (clearHintIfOwner && owner.current !== null) {
        clearHintIfOwner(owner.current);
      } else {
        setHint?.("");
      }
    };
    return {
      onHoverChange: show,
      onFocusChange: (focused: boolean, marked = false) => {
        if (!focused || marked) show(focused);
      },
    };
  }, [hint, setHint, setHintForOwner, clearHintIfOwner]);
}

/** The same for a primitive `Box`: spread these props onto it. */
export function useBoxHint(hint?: string) {
  const hinted = useHint(hint);
  return useMemo(
    (): Partial<typeof hinted> & { focusable?: true } =>
      hint ? { focusable: true, ...hinted } : {},
    [hint, hinted],
  );
}
