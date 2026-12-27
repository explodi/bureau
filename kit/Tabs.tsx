import { getFocusedNode, host, type HostNode } from "bureau/host";
/**
 * Bureau folder tabs — the strip that picks which sheet a program is showing.
 *
 * Folder tabs are the register's form for picking a sheet; a pressed toolbar
 * button stays a toolbar button and belongs to <Button>.
 *
 * What the strip owns, beyond the pixels:
 *
 *  - A roving tab stop. The whole strip is ONE tab stop and Arrow/Home/End move
 *    inside it, which is the WAI-ARIA model: a keyboard player need not tab
 *    through every sheet name to get past the strip.
 *  - LB/RB cycling — see the handler below for why its caveat is load-bearing.
 *  - Optional badges, so a sheet can say it wants attention while the player is
 *    reading a different one.
 *
 * THE TAB'S FORM is a trapezoid slanted 10px on both sides, Mac OS 8's tab
 * panel: a shape in the frame's line with the face laid a pixel inside it, open at the
 * bottom, so the open tab and the page read as one piece of card. The host
 * draws the card whole, a slanted box, at the screen's own pixels. Each tab is
 * pulled left by both its slants, so neighbours interlock the way filed card
 * does. The open tab lies over both of its neighbours, and each card behind it
 * over the one further from it, so only the open tab stands in front.
 *
 * THE PAGE'S RULE, the line just above its top edge, parts the page from
 * every card filed behind it. Every card reaches the strip's foot, which is
 * the page's top edge: the rule lies over a filed card's foot, and the open
 * tab alone stands above the page and covers it. The rule and the open
 * tab's foot end on that one edge, so they meet at every scale: where a
 * pixel is not a whole number of the screen's, a pixel's overlap can round
 * to one screen pixel less than the rule is wide. For the same reason the
 * open tab lays one line of its face below its foot, not a pixel: it covers
 * a line the page holds against its top edge, as a sheet's sunk edge.
 *
 * Every tab is a standard control's height, and that whole box takes the
 * pointer. The card filed behind the page is drawn shorter at the box's foot,
 * so the strip stays one control tall while the open tab still stands above
 * the rest.
 */
import React, { useEffect, useRef, useState } from "react";
import { Box, type Ink, type KeyEvent, Scroll, Text } from "bureau/primitives";
import { CONTROL_METRICS, EFFECTS, type Recipe } from "./tokens.ts";
import {
  GamepadPriority,
  useGamepadFrame,
  useHintDevice,
} from "./input/useGamepad.ts";
import { InputPrompt } from "./InputPrompt.tsx";
import { useHint } from "./bureau_status.ts";
import { cycledTabIndex, tabIndexForKey } from "./tab_keys.ts";

/** A mark on a tab for a sheet that wants attention while another one is open. */
export type TabBadge = {
  /** One or two characters — "!" or a count. More than that blows the chip. */
  mark: string;
  tone: "alert" | "notice";
};

export type Tab<Id extends string = string> = {
  id: Id;
  label: string;
  badge?: TabBadge;
  /** Status-bar line while this tab is hovered or focused. Needs a
   *  <Frame> ancestor; outside one it is a no-op. */
  hint?: string;
};

type TabsProps<Id extends string> = {
  /** Id of the strip. Every tab derives its own id from it. */
  id: string;
  tabs: readonly Tab<Id>[];
  activeId: Id;
  onSelect: (id: Id) => void;
};

/** The tab's slant, and how far each tab's row is pulled over the tab before. */
const SLANT = 10;
const INTERLOCK = -(SLANT * 2) + 2;
const TAB_HEIGHT = CONTROL_METRICS.standard.height;
/** The open tab stands 4px taller than the card filed behind it. */
const FILED_CARD_DROP = 4;

const BADGE_TILES = {
  alert: { fill: "fill-alert", ink: "knockout-alert" },
  notice: { fill: "fill-notice", ink: "knockout-notice" },
} as const;

/**
 * The focus mark of a tab, cut to its card: the dotted rectangle four pixels
 * inside the tab, or the pad's band lining it, shows only inside the slanted
 * ends, which is its top run between the slants and its sides below where
 * they cross the slants. It is open at the foot, as the card is, so the open
 * tab runs into its page unbroken. The host shows it by its one rule for
 * focus (the tab's look leaves its mark to what the tab holds): a click
 * shows none, the keyboard and the pad do.
 */
function TabFocusMark({ height }: { height: number }) {
  const topRunInset = SLANT - 1;
  const sidesFrom = Math.ceil(height * 0.65);
  // The sides' rectangle reaches past the foot, so its bottom run, the band's
  // included, falls outside the card.
  const sidesHeight = height + EFFECTS.padFocus.backing;
  return (
    <>
      <Box
        position="absolute"
        inset={{ top: 0, left: topRunInset, right: topRunInset }}
        height={EFFECTS.padFocus.backing}
        overflow="hidden"
        passThrough
      >
        <Box
          position="absolute"
          inset={{ top: 0, left: -topRunInset, right: -topRunInset }}
          height={height}
          look="tab-focus-mark"
        />
      </Box>
      <Box
        position="absolute"
        inset={{ top: sidesFrom, left: 0, right: 0, bottom: 0 }}
        overflow="hidden"
        passThrough
      >
        <Box
          position="absolute"
          inset={{ top: -sidesFrom, left: 0, right: 0 }}
          height={sidesHeight}
          look="tab-focus-mark"
        />
      </Box>
    </>
  );
}

/**
 * The fill of the page a strip is filed in, which its tabs are cut from: a
 * window's face, or the paper of an instrument on the map.
 */
type TabGround = "face" | "paper";

/** What a filed tab lifts to under the pointer, a step off its ground. */
const LIFTED: Record<TabGround, Ink> = { face: "face-light", paper: "face" };
/** The open tab's edge, with a line of its ground below its foot. */
const OPEN_TOP: Record<TabGround, Recipe> = {
  face: "open-tab-on-face",
  paper: "open-tab-on-paper",
};

function TabKey(
  {
    stripId,
    tab,
    ground,
    selected,
    tabStop,
    leadingGlyph,
    trailingGlyph,
    nodeRef,
    onPress,
    onKey,
  }: {
    stripId: string;
    tab: Tab;
    ground: TabGround;
    selected: boolean;
    tabStop: boolean;
    leadingGlyph?: React.ReactNode;
    trailingGlyph?: React.ReactNode;
    nodeRef: (node: HostNode | null) => void;
    onPress: () => void;
    onKey: (key: KeyEvent) => boolean;
  },
) {
  const [hovered, setHovered] = useState(false);
  const drop = selected ? 0 : FILED_CARD_DROP;
  // Card filed behind the page lifts under the pointer; the open tab never
  // changes at all.
  const face: Ink = hovered && !selected ? LIFTED[ground] : ground;
  const { badge, hint } = tab;
  const hinted = useHint(hint);
  return (
    <Box
      nodeRef={nodeRef}
      id={`${stripId}-${tab.id}`}
      selected={selected}
      // The open tab alone stands above the page that follows the strip, so
      // its face covers the page's rule and the rule covers every filed foot.
      // A sticky box with no inset never moves.
      position={selected ? "sticky" : undefined}
      // The name is spelled out even without a badge: the bumper glyphs are
      // pictures with names of their own, which would join the tab's.
      focusable
      tabStop={tabStop}
      look="tab"
      ink="ink"
      align="center"
      gap={6}
      height={TAB_HEIGHT}
      minHeight={TAB_HEIGHT}
      minWidth={36}
      shrink={0}
      padding={[drop, SLANT + 14, 0, SLANT + 14]}
      onPress={onPress}
      onKey={onKey}
      onHoverChange={(inside) => {
        setHovered(inside);
        hinted.onHoverChange(inside);
      }}
      onFocusChange={hinted.onFocusChange}
    >
      <Box
        position="absolute"
        inset={{ top: drop, left: 0, right: 0, bottom: 0 }}
        slant={SLANT}
        fill={face}
        surface={selected ? OPEN_TOP[ground] : "tab-top"}
        passThrough
      >
        <TabFocusMark height={TAB_HEIGHT - drop} />
      </Box>
      {leadingGlyph}
      <Text typeStyle="ui-14-tab-solid" nowrap>{tab.label}</Text>
      {badge && (
        // A chip, not an icon: a bare mark on chrome reads as punctuation.
        <Box
          minWidth={18}
          height={18}
          padding={[0, 4]}
          align="center"
          justify="center"
          surface="ink-ring"
          fill={BADGE_TILES[badge.tone].fill}
          ink={BADGE_TILES[badge.tone].ink}
          hidden
        >
          <Text typeStyle="ui-12-solid">{badge.mark}</Text>
        </Box>
      )}
      {trailingGlyph}
    </Box>
  );
}

export function Tabs<Id extends string>(
  { id, tabs, activeId, onSelect, ground = "face" }:
    & TabsProps<Id>
    & {
      /** The fill of the page the strip is filed in; a window's face unsaid. */
      ground?: TabGround;
    },
) {
  const inputMode = useHintDevice();
  const showGamepadHints = inputMode === "gamepad";
  const keys = useRef(new Map<Id, HostNode>());

  const selectedIndex = tabs.findIndex((tab) => tab.id === activeId);
  // -1 means the program is showing a sheet this strip does not list. The first
  // tab then holds the roving stop, so the strip is still reachable by Tab
  // instead of becoming a row nobody can enter.
  const rovingIndex = selectedIndex < 0 ? 0 : selectedIndex;

  const select = (nextId: Id, moveFocus: boolean) => {
    onSelect(nextId);
    // Focus follows a keyboard or bumper move, because the roving stop moves
    // with the selection and would otherwise be left on a tab nobody is on.
    // A pointer press leaves focus where the pointer put it.
    if (moveFocus) host.focus(keys.current.get(nextId));
  };

  const handleKey = (key: KeyEvent) => {
    if (key.phase !== "down") return false;
    const nextIndex = tabIndexForKey(key.key, rovingIndex, tabs.length);
    if (nextIndex === null) return false;
    const nextTab = tabs[nextIndex];
    if (nextTab) select(nextTab.id, true);
    return true;
  };

  // LB/RB flip the sheets, the way they cycle them in the bank and the toolbox
  // — but never while a text box has focus, because the same two bumpers are how
  // a pad steps the number inside one. Registered just below the form controls'
  // UI band so that hook keeps the bumpers whenever it is the one that needs
  // them; a strip of one has nothing to cycle and stays off the frame entirely.
  useGamepadFrame(
    (input) => {
      if (!input.connected) return;
      const focused = getFocusedNode();
      const control = focused ? host.control(focused) : null;
      const typing = control?.kind === "text" || control?.kind === "number";
      if (typing) return;

      // `wasPressed` consumes the button, so RB is asked first and LB only when
      // RB did not fire — asking both unconditionally would eat a press meant
      // for a lower-priority handler.
      const step = input.wasPressed("menu_tab_next")
        ? 1
        : input.wasPressed("menu_tab_previous")
        ? -1
        : 0;
      if (step === 0) return;

      const nextIndex = cycledTabIndex(rovingIndex, step, tabs.length);
      const nextTab = nextIndex === null ? undefined : tabs[nextIndex];
      if (nextTab) select(nextTab.id, true);
    },
    { enabled: tabs.length > 1, priority: GamepadPriority.UI - 10 },
  );

  const showBumperGlyphs = showGamepadHints && tabs.length > 1;
  const lastIndex = tabs.length - 1;
  const key = (tab: Tab<Id>, index: number) => (
    <TabKey
      key={tab.id}
      stripId={id}
      tab={tab}
      ground={ground}
      selected={tab.id === activeId}
      tabStop={index === rovingIndex}
      leadingGlyph={showBumperGlyphs && index === 0 && (
        <InputPrompt action="menu_tab_previous" />
      )}
      trailingGlyph={showBumperGlyphs && index === lastIndex && (
        <InputPrompt action="menu_tab_next" />
      )}
      nodeRef={(node) => {
        if (node) keys.current.set(tab.id, node);
        else keys.current.delete(tab.id);
      }}
      onPress={() => select(tab.id, false)}
      onKey={handleKey}
    />
  );

  // Boxes paint in the order they come, and a card lies over the one further
  // from the open tab. So each tab shares a row with the tabs after it: before
  // the open tab it comes first and they paint over it; from the open tab on
  // it comes last, in a row laid from the right, and paints over them. Opening
  // another tab only turns rows round, so every tab keeps its node, and the
  // focus a key or a click just gave it.
  useEffect(() => {
    const active = keys.current.get(activeId);
    if (active) host.scrollIntoView(active);
  }, [activeId]);

  const rowFrom = (index: number): React.ReactNode => {
    const tab = tabs[index];
    if (tab === undefined) return null;
    const liesUnderTheRest = selectedIndex < 0 || index < selectedIndex;
    const card = key(tab, index);
    const rest = rowFrom(index + 1);
    return (
      <Box
        key="row"
        direction={liesUnderTheRest ? "row" : "row-reverse"}
        align="end"
        shrink={0}
        margin={index > 0 ? [0, 0, 0, INTERLOCK] : 0}
      >
        {liesUnderTheRest ? [card, rest] : [rest, card]}
      </Box>
    );
  };
  return (
    <Scroll
      axis="horizontal"
      scrollbar="hidden"
      maxWidth="100%"
      shrink={1}
      minWidth={0}
      padding={[0, 0, 2, 0]}
      margin={[0, 0, -2, 0]}
    >
      <Box id={id} align="end" shrink={0}>
        {rowFrom(0)}
      </Box>
    </Scroll>
  );
}

/**
 * A notebook: one subject, several aspects of it.
 *
 * This is the canonical shape for a tabbed program on the mayor's computer. A
 * notebook is NOT navigation between unrelated screens — it is the payroll and
 * the workplaces that pay it, the grid and the market that supplies it. The
 * form says so: filed card in front of the page it is filed in.
 *
 * The strip sits on a ground one step darker than the page, so the page reads
 * as lifted and the unselected card as behind it. The page's rule, just above
 * its top edge, is the line every tab is cut against: the open tab's face
 * covers it and it covers the foot of every card behind.
 */
export function Notebook<Id extends string>(
  { id, tabs, activeId, onSelect, children }:
    & TabsProps<Id>
    & { children: React.ReactNode },
) {
  const pageId = `${id}-page`;
  return (
    <Box
      direction="column"
      grow={1}
      shrink={1}
      basis="auto"
      minWidth={0}
      minHeight={0}
      fill="notebook-ground"
    >
      {
        /* The strip comes first, so Tab reaches the sheets before what is on
          them. */
      }
      <Box align="end" shrink={0} padding={[6, 8, 0, 8]}>
        <Tabs
          id={id}
          tabs={tabs}
          activeId={activeId}
          onSelect={onSelect}
        />
      </Box>
      <Box
        id={pageId}
        direction="column"
        grow={1}
        shrink={1}
        basis="auto"
        minWidth={0}
        minHeight={0}
        fill="face"
        surface="notebook-page"
      >
        {children}
      </Box>
    </Box>
  );
}
