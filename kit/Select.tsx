import { platform } from "platform";
import { CONTROL_METRICS } from "./tokens.ts";
import { getFocusedNode, host, type HostNode } from "bureau/host";
import {
  Box,
  type KeyEvent,
  Layer,
  type LayerAnchor,
  Scroll,
  Text,
} from "bureau/primitives";
/**
 * Select — the register's pop-up list, for mouse, keyboard and gamepad.
 *
 * The kit owns the list and its input handling, so a mouse, a keyboard and a
 * gamepad all reach every option the same way. The look is OPENSTEP's
 * pop-up: one raised key with a handle at its right end.
 *
 * Gamepad model:
 *   - Closed + focused: A (or Enter/Space/click) opens the listbox. The value
 *     never cycles in place: the bumpers belong to tab strips and the D-pad
 *     to form navigation.
 *   - Open: D-pad/stick up/down moves the highlight. A (or Enter/Space/click
 *     on option) commits. B (or Escape) cancels.
 *   - On a group, A or right opens its flyout; left or B goes back to the list.
 */

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  GamepadPriority,
  getInputMode,
  useGamepadFrame,
  usePadContext,
} from "./input/useGamepad.ts";
import { playKitSound } from "./sounds.ts";
import { markPopoverOpen } from "./popoverState.ts";
import { keepMeasure } from "./measured_state.ts";
import { Mark } from "./Mark.tsx";
import { FLYOUT_MARGIN, placeFlyout } from "./select_flyout.ts";

export type SelectOption<T extends string> = {
  value: T;
  label: React.ReactNode;
};

/** Options behind one row of the list, which opens them in a flyout. */
export type SelectGroup<T extends string> = {
  label: React.ReactNode;
  options: readonly SelectOption<T>[];
};

export type SelectEntry<T extends string> = SelectOption<T> | SelectGroup<T>;

function optionsOf<T extends string>(
  entry: SelectEntry<T> | undefined,
): readonly SelectOption<T>[] {
  if (!entry) return [];
  return "options" in entry ? entry.options : [entry];
}

interface SelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SelectEntry<T>[];
  disabled?: boolean;
  id?: string;
  navigationGrid?: string;
  onOpenChange?: (open: boolean) => void;
  /**
   * Stretch the key across its container instead of sizing it to the widest
   * option. A pop-up in a form column reads as a field and takes the column's
   * width; a pop-up beside a label stays shrink-to-fit, as OPENSTEP sized it.
   */
  fill?: boolean;
}

// WHY: parent dialog's nav registers at MODAL; popover input must outrank it.
const POPOVER_PRIORITY: number = GamepadPriority.MODAL + 20;

/**
 * How long the pointer rests on a row before its flyout replaces another: long
 * enough to cross the rows between a group and an option in its flyout.
 */
const FLYOUT_DELAY_MS = 200;

/** A flyout's highlight before the keys or the pointer have entered it. */
const NOT_ENTERED = -1;

/** `index` moved by `delta` in a list of `count`, round its ends. */
function stepped(index: number, delta: 1 | -1, count: number): number {
  return (Math.max(index, delta === 1 ? -1 : 0) + delta + count) % count;
}

export function Select<T extends string>(
  {
    value,
    onChange,
    options,
    disabled,
    id,
    navigationGrid,
    onOpenChange,
    fill,
  }: SelectProps<T>,
) {
  const triggerRef = useRef<HostNode | null>(null);
  const listboxRef = useRef<HostNode | null>(null);
  const flyoutRef = useRef<HostNode | null>(null);
  const optionRefs = useRef(new Map<number, HostNode>());

  const [open, setOpen] = useState(false);
  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);
  usePadContext("menu", open, POPOVER_PRIORITY);
  const currentIndex = Math.max(
    0,
    options.findIndex((entry) =>
      optionsOf(entry).some((option) => option.value === value)
    ),
  );
  const [highlightIndex, setHighlightIndex] = useState(currentIndex);
  const [flyout, setFlyout] = useState<
    { group: number; highlight: number } | null
  >(null);
  const [restingOn, setRestingOn] = useState<number | null>(null);
  const isInFlyout = flyout !== null && flyout.highlight !== NOT_ENTERED;
  // The list is a Layer, drawn over the window rather than clipped by its
  // scrolling body, and placed from the trigger's measured rectangle each
  // layout while open. The placement means nothing while closed, so closing
  // drops it in the same render, with no reset effect.
  const [measuredListboxStyle, setMeasuredListboxStyle] = useState<
    { anchor: LayerAnchor; width: number; maxHeight: number } | null
  >(null);
  const listboxStyle = open ? measuredListboxStyle : null;

  const openFlyout = useCallback((group: number, highlight: number) => {
    const entry = options[group];
    const isGroup = entry !== undefined && "options" in entry;
    setFlyout(isGroup ? { group, highlight } : null);
    setHighlightIndex(group);
    setRestingOn(null);
  }, [options]);

  /** Opens a group's flyout with the current option highlighted, or the first. */
  const enterFlyout = useCallback((group: number) => {
    const current = optionsOf(options[group])
      .findIndex((option) => option.value === value);
    openFlyout(group, Math.max(0, current));
  }, [options, value, openFlyout]);

  /** From the flyout to the list. */
  const leaveFlyout = useCallback(() => {
    setFlyout(null);
    setRestingOn(null);
  }, []);

  const openList = useCallback(() => {
    if (disabled) return;
    playKitSound("open");
    leaveFlyout();
    setHighlightIndex(currentIndex);
    setOpen(true);
  }, [disabled, currentIndex, leaveFlyout]);

  const closeList = useCallback(() => {
    setOpen(false);
    host.focus(triggerRef.current);
  }, []);

  const commit = useCallback((option: SelectOption<T> | undefined) => {
    if (!option) return;
    playKitSound("select"); // "set it" accent on choosing an option
    if (option.value !== value) onChange(option.value);
    setOpen(false);
    host.focus(triggerRef.current);
  }, [value, onChange]);

  const step = useCallback((delta: 1 | -1) => {
    setRestingOn(null);
    if (flyout && isInFlyout) {
      const count = optionsOf(options[flyout.group]).length;
      const highlight = stepped(flyout.highlight, delta, count);
      setFlyout({ group: flyout.group, highlight });
      return;
    }
    setFlyout(null);
    setHighlightIndex(stepped(highlightIndex, delta, options.length));
  }, [options, flyout, isInFlyout, highlightIndex]);

  const confirm = useCallback(() => {
    if (flyout && isInFlyout) {
      commit(optionsOf(options[flyout.group])[flyout.highlight]);
      return;
    }
    const entry = options[highlightIndex];
    if (!entry) return;
    if ("options" in entry) enterFlyout(highlightIndex);
    else commit(entry);
  }, [options, flyout, isInFlyout, highlightIndex, commit, enterFlyout]);

  const pressGroup = (group: number) => {
    // A press on a row takes the focus, and the menu's keys go to the trigger.
    host.focus(triggerRef.current, true);
    // A finger has no pointer to rest elsewhere: its second tap closes the
    // flyout, which may cover the other rows.
    const closes = flyout?.group === group && getInputMode() === "touch";
    if (closes) leaveFlyout();
    else openFlyout(group, NOT_ENTERED);
  };

  useEffect(() => {
    if (!open || restingOn === null) return;
    const timer = platform.timers.setTimeout(
      () => openFlyout(restingOn, NOT_ENTERED),
      FLYOUT_DELAY_MS,
    );
    return () => platform.timers.clearTimeout(timer);
  }, [open, restingOn, openFlyout]);

  useEffect(() => {
    if (!open) return;
    const release = markPopoverOpen();
    return release;
  }, [open]);

  // Pin the list's layer to the trigger. It opens upward when less than 200px
  // is left below and more is above, so the screen edge never crops it. Its
  // tallest is the room in that direction, so a long list scrolls inside
  // rather than being cut off.
  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      // The trigger's rectangle is from the window's origin; screen anchors
      // are relative to the safe-area viewport's corner.
      const rect = host.measure(trigger);
      const view = host.viewport();
      const top = rect.top - view.top;
      const bottom = rect.bottom - view.top;
      const viewportH = view.height;
      const spaceBelow = viewportH - bottom;
      const spaceAbove = top;
      const openUpwards = spaceBelow < 200 && spaceAbove > spaceBelow;
      const margin = 8;
      // Long option lists (e.g. the stats picker with ~20 entries) would
      // otherwise expand to the full available space and bleed past the
      // viewport when the trigger sits high on the screen. Cap to 60% of the
      // viewport so the listbox always leaves room around it and scrolls
      // when there's more content than fits.
      const safeMax = Math.min(
        (openUpwards ? spaceAbove : spaceBelow) - margin,
        viewportH * 0.6,
      );
      const maxHeight = Math.max(120, safeMax);
      const width = Math.min(
        rect.width,
        Math.max(120, view.width - 2 * margin),
      );
      const left = Math.max(
        0,
        Math.min(rect.left - view.left, Math.max(0, view.width - width)),
      );
      const anchor: LayerAnchor = openUpwards
        ? { kind: "screen", left, bottom: viewportH - top }
        : { kind: "screen", left, top: bottom };
      const style = { anchor, width, maxHeight };
      setMeasuredListboxStyle((last) => keepMeasure(last, style));
    };
    updatePosition();
    const trigger = triggerRef.current;
    if (trigger) return host.observeLayout(updatePosition);
  }, [open]);

  // A press anywhere but the trigger and the list closes it; the trigger
  // toggles the list itself.
  useEffect(() => {
    if (!open) return;
    return host.observeOutside(
      () => [triggerRef.current, listboxRef.current, flyoutRef.current],
      () => setOpen(false),
    );
  }, [open]);

  // Scroll highlighted option into view as the user navigates.
  useLayoutEffect(() => {
    if (!open) return;
    host.scrollIntoView(optionRefs.current.get(highlightIndex));
  }, [open, highlightIndex]);

  // Gamepad: closed — A opens the focused trigger. The trigger's role is
  // "none", so the pad's form controls never press it; it claims A above the
  // dialog's navigation so the dialog does not also confirm.
  useGamepadFrame(
    (input) => {
      if (!input.connected) return;
      if (getFocusedNode() !== triggerRef.current) return;
      if (input.wasPressed("menu_confirm")) openList();
    },
    { enabled: !open && !disabled, priority: POPOVER_PRIORITY },
  );

  // Gamepad: open — own all relevant input above MODAL priority.
  useGamepadFrame(
    (input) => {
      if (!input.connected) return;

      if (input.wasPressed("menu_back")) {
        if (isInFlyout) leaveFlyout();
        else closeList();
        return;
      }

      if (input.wasPressed("menu_confirm")) confirm();
      else if (input.wasPressed("menu_up")) step(-1);
      else if (input.wasPressed("menu_down")) step(1);
      else if (input.wasPressed("menu_left")) leaveFlyout();
      else if (input.wasPressed("menu_right") && !isInFlyout) {
        enterFlyout(highlightIndex);
      }
    },
    { enabled: open, priority: POPOVER_PRIORITY },
  );

  const handleKey = (key: KeyEvent) => {
    if (disabled || key.phase !== "down") return false;
    if (!open) {
      const opens = key.key === "Enter" || key.key === " " ||
        key.key === "ArrowDown" || key.key === "ArrowUp";
      if (opens) openList();
      return opens;
    }
    switch (key.key) {
      case "Escape":
        if (isInFlyout) leaveFlyout();
        else closeList();
        return true;
      case "ArrowDown":
        step(1);
        return true;
      case "ArrowUp":
        step(-1);
        return true;
      case "ArrowLeft":
        leaveFlyout();
        return true;
      case "ArrowRight":
        if (!isInFlyout) enterFlyout(highlightIndex);
        return true;
      case "Enter":
      case " ":
        confirm();
        return true;
    }
    return false;
  };

  const flyoutEntry = open && flyout ? options[flyout.group] : undefined;
  const hasGroups = options.some((entry) => "options" in entry);
  const allOptions = options.flatMap(optionsOf);
  const shownIndex = Math.max(
    0,
    allOptions.findIndex((option) => option.value === value),
  );
  const optionId = (i: number) => `${id ?? "bureau-select"}-opt-${i}`;
  const label = (content: React.ReactNode) =>
    typeof content === "string"
      ? <Text typeStyle="ui-15-solid" lines={1} ellipsis>{content}</Text>
      : content;

  return (
    <Box
      maxWidth="100%"
      width={fill ? "100%" : undefined}
      height={CONTROL_METRICS.standard.height}
      shrink={fill ? undefined : 0}
    >
      <Box
        nodeRef={(node) => {
          triggerRef.current = node;
        }}
        id={id}
        role="none"
        look="select"
        // Pressing a pop-up IS opening it: the key stays down while its list
        // is up, the only thing tying the floating list back to its key.
        held={open}
        disabled={disabled}
        focusable
        navigable={navigationGrid !== undefined}
        navigationGrid={navigationGrid}
        align="center"
        gap={12}
        grow={fill ? 1 : undefined}
        minWidth={0}
        height={CONTROL_METRICS.standard.height}
        margin={[0, 1]}
        padding={[4, 16]}
        // Opening sounds itself (open2); closing by the key is the plain click.
        feedback="none"
        onPress={() => {
          if (!open) return openList();
          playKitSound("click");
          closeList();
        }}
        onKey={handleKey}
      >
        {
          /* Every label is laid out and only the current one shows, so the
            key is as wide as its widest option and never changes width when
            the value does: an OPENSTEP pop-up was sized to its longest item. */
        }
        <Box direction="column" grow={1} basis="0%" minWidth={0}>
          {allOptions.map((option, i) => (
            <Box
              key={option.value}
              height={i === shownIndex ? undefined : 0}
              overflow="hidden"
              hidden={i !== shownIndex}
            >
              {label(option.label)}
            </Box>
          ))}
        </Box>
        <Box
          shrink={0}
          width={18}
          height={12}
          fill="face"
          surface={disabled
            ? "select-handle-dead"
            : open
            ? "select-handle-pressed"
            : "select-handle"}
          hidden
        />
      </Box>
      {open && listboxStyle && (
        <Layer anchor={listboxStyle.anchor} stacking="popup">
          <Box
            direction="column"
            look="pulldown-plate"
            // The list's size is its rows', inside its 2px plate. One with
            // groups is no wider, which leaves its flyouts the room.
            width={hasGroups ? undefined : listboxStyle.width + 4}
            maxHeight={listboxStyle.maxHeight + 4}
            padding={2}
          >
            <Scroll
              nodeRef={(node) => {
                listboxRef.current = node;
              }}
              direction="column"
              grow={1}
              minHeight={0}
            >
              {options.map((entry, i) => {
                const isGroup = "options" in entry;
                return (
                  <OptionRow
                    key={isGroup ? `group-${i}` : entry.value}
                    nodeRef={(node) => {
                      if (node) optionRefs.current.set(i, node);
                      else optionRefs.current.delete(i);
                    }}
                    id={optionId(i)}
                    label={entry.label}
                    selected={i === currentIndex}
                    highlighted={i === highlightIndex}
                    opensFlyout={isGroup}
                    onHover={() => {
                      setHighlightIndex(i);
                      // A finger that rests is about to press.
                      if (hasGroups && getInputMode() !== "touch") {
                        setRestingOn(i);
                      }
                    }}
                    onPress={() =>
                      isGroup ? pressGroup(i) : commit(entry)}
                  />
                );
              })}
            </Scroll>
          </Box>
        </Layer>
      )}
      {flyout && flyoutEntry && listboxStyle && (
        <Flyout
          key={flyout.group}
          nodeRef={flyoutRef}
          row={() => optionRefs.current.get(flyout.group)}
          id={optionId(flyout.group)}
          options={optionsOf(flyoutEntry)}
          value={value}
          highlight={flyout.highlight}
          onHighlight={(highlight) => openFlyout(flyout.group, highlight)}
          onChoose={commit}
        />
      )}
    </Box>
  );
}

/** A group's options, in a list of their own beside the group's row. */
function Flyout<T extends string>(
  { nodeRef, row, id, options, value, highlight, onHighlight, onChoose }: {
    nodeRef: React.RefObject<HostNode | null>;
    row: () => HostNode | undefined;
    id: string;
    options: readonly SelectOption<T>[];
    value: T;
    highlight: number;
    onHighlight: (index: number) => void;
    onChoose: (option: SelectOption<T>) => void;
  },
) {
  const optionRefs = useRef(new Map<number, HostNode>());
  const [place, setPlace] = useState<
    { left: number; top: number; maxHeight: number } | null
  >(null);

  useLayoutEffect(() => {
    const update = () => {
      const rowNode = row();
      const plate = nodeRef.current;
      if (!rowNode || !plate) return;
      const view = host.viewport();
      const next = {
        ...placeFlyout(host.measure(rowNode), host.measure(plate), view),
        maxHeight: view.height - 2 * FLYOUT_MARGIN,
      };
      setPlace((last) => keepMeasure(last, next));
    };
    update();
    return host.observeLayout(update);
  }, [row, nodeRef]);

  useLayoutEffect(() => {
    host.scrollIntoView(optionRefs.current.get(highlight));
  }, [highlight]);

  return (
    <Layer
      // Off the screen until it is measured.
      anchor={{
        kind: "screen",
        left: place?.left ?? -9999,
        top: place?.top ?? 0,
      }}
      stacking="popup"
    >
      <Box
        nodeRef={(node) => {
          nodeRef.current = node;
        }}
        direction="column"
        look="pulldown-plate"
        maxHeight={place?.maxHeight}
        padding={2}
      >
        <Scroll direction="column" grow={1} minHeight={0}>
          {options.map((option, i) => (
            <OptionRow
              key={option.value}
              nodeRef={(node) => {
                if (node) optionRefs.current.set(i, node);
                else optionRefs.current.delete(i);
              }}
              id={`${id}-${i}`}
              label={option.label}
              selected={option.value === value}
              highlighted={i === highlight}
              onHover={() => onHighlight(i)}
              onPress={() => onChoose(option)}
            />
          ))}
        </Scroll>
      </Box>
    </Layer>
  );
}

function OptionRow(
  {
    nodeRef,
    id,
    label,
    selected,
    highlighted,
    opensFlyout = false,
    onHover,
    onPress,
  }: {
    nodeRef: (node: HostNode | null) => void;
    id: string;
    label: React.ReactNode;
    selected: boolean;
    highlighted: boolean;
    opensFlyout?: boolean;
    onHover: () => void;
    onPress: () => void;
  },
) {
  return (
    <Box
      nodeRef={nodeRef}
      id={id}
      role="none"
      selected={selected}
      look={highlighted ? "menu-row-highlighted" : "menu-row"}
      align="center"
      gap={12}
      height={32}
      shrink={0}
      padding={[0, 14]}
      focusable={false}
      onHoverChange={(inside) => {
        if (inside) onHover();
      }}
      onPress={onPress}
    >
      <Box grow={1} minWidth={0}>
        {typeof label === "string"
          ? <Text typeStyle="ui-15-solid">{label}</Text>
          : label}
      </Box>
      {opensFlyout && (
        <Mark
          mark="right"
          size={16}
          material={highlighted ? "highlight" : "chrome"}
        />
      )}
    </Box>
  );
}
