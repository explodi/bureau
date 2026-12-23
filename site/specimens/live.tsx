/**
 * The home page's component edited as its game runs: four saves of one file,
 * site/specimens/live/market_<n>.tsx, each drawn from the code the page shows.
 * The last throws as it renders, so the picture has what a running game has
 * then: the version before it, under kit/refresh/RefreshNotice.tsx.
 */
import { type ReactNode, useEffect, useState } from "react";
import { host } from "bureau/host";
import { Box, Image } from "bureau/primitives";
import { RefreshNotice } from "bureau/kit/refresh/RefreshNotice.tsx";
import type { UpdateFailure } from "bureau/kit/refresh/failure.ts";
import type { RefreshRuntime } from "bureau/kit/refresh/runtime.ts";
import type { Specimen } from "./specimen.ts";
import { Market as First } from "./live/market_1.tsx";
import { Market as Priced } from "./live/market_2.tsx";
import { Market as Measured } from "./live/market_3.tsx";

/** What the game says of market_4.tsx, saved as ui/Market.tsx. */
export const FAILURE: UpdateFailure = {
  component: "Market",
  message: "TypeError: Cannot read property 'price' of undefined",
  stack: "    at Market (ui/Market.tsx:20:38)",
};

export interface Save {
  /** Its picture, `live-<id>.png`. */
  id: string;
  /** What the page calls it. */
  label: string;
  /** The file as saved, in site/specimens/live/. */
  file: string;
  alt: string;
  render: () => ReactNode;
}

/** The game, where the player has pressed + twice before the first save. */
function Played({ children }: { children: ReactNode }) {
  const [presses, setPresses] = useState(0);
  useEffect(() => {
    const more = host.find("more");
    if (!more || presses === 2) return;
    host.press(more);
    setPresses(presses + 1);
  }, [presses]);
  return (
    <Box width={700} height={440} overflow="hidden">
      <Box position="absolute" inset={{ top: -60, left: -250 }}>
        <Image source="/art/world.png" pixelScale={2} />
      </Box>
      <Box position="absolute" inset={{ top: 56, left: 200 }}>{children}</Box>
    </Box>
  );
}

const failed: Pick<RefreshRuntime, "failure" | "subscribeFailure"> = {
  failure: () => FAILURE,
  subscribeFailure: () => () => {},
};

export const SAVES: Save[] = [
  {
    id: "first",
    label: "As it was",
    file: "market_1.tsx",
    alt:
      "A market window over a running game. The player has chosen 3 crates, and the button says Buy.",
    render: () => (
      <Played>
        <First />
      </Played>
    ),
  },
  {
    id: "price",
    label: "Say the price",
    file: "market_2.tsx",
    alt:
      "The same window, still at 3 crates. The button now says Buy for 360 coins.",
    render: () => (
      <Played>
        <Priced />
      </Played>
    ),
  },
  {
    id: "meter",
    label: "Add a meter",
    file: "market_3.tsx",
    alt:
      "The same window, still at 3 crates, with a meter of the room in the hold above the button.",
    render: () => (
      <Played>
        <Measured />
      </Played>
    ),
  },
  {
    id: "broken",
    label: "Break it",
    file: "market_4.tsx",
    alt:
      "The window as it was before the broken save, still at 3 crates, and a notice that says Market threw a TypeError in ui/Market.tsx at line 20.",
    render: () => (
      <>
        <Played>
          <Measured />
        </Played>
        <RefreshNotice runtime={failed as RefreshRuntime} />
      </>
    ),
  },
];

export const LIVE_SPECIMENS: Specimen[] = SAVES.map(
  ({ id, label, alt, render }) => ({
    id: `live-${id}`,
    title: label,
    about: alt,
    source: "kit/Bureau.tsx",
    names: ["Window"],
    render,
    window: { width: 708, height: 448 },
  }),
);
