/** The whole interface: the edges of the screen, and one window over the town. */
import { useState } from "react";
import { Box, Layer } from "bureau/primitives";
import { Ending } from "./Ending.tsx";
import { Farm } from "./Farm.tsx";
import { FrontPage } from "./FrontPage.tsx";
import { useCompany } from "./game.ts";
import { Goose } from "./Goose.tsx";
import { Headline } from "./Headline.tsx";
import { Labels } from "./Labels.tsx";
import { Letter } from "./Letter.tsx";
import { Shop } from "./Shop.tsx";
import { isOnTheLeft, useShortcuts } from "./shortcuts.ts";
import { Start } from "./Start.tsx";
import { TopBar } from "./TopBar.tsx";
import { Works } from "./Works.tsx";

const WINDOWS = { farm: Farm, works: Works, shop: Shop, goose: Goose };

export function App() {
  const { afloat, day, ending, letter, open } = useCompany();
  const [isReading, setIsReading] = useState(false);
  // The first duck leaves the works as the clock starts.
  const hasStarted = day > 1 || afloat > 0;
  useShortcuts(hasStarted && !isReading && !ending);

  const Window = open && WINDOWS[open];
  // A window stands on the side of the town its building does not.
  const isOnTheRight = !ending && open !== null && isOnTheLeft(open);
  return (
    <>
      <Labels />
      <Layer stacking="hud" cover passThrough>
        <Box direction="column" height="100%" passThrough>
          <TopBar />
          <Box
            grow={1}
            minHeight={0}
            padding={8}
            align="start"
            justify={isOnTheRight ? "end" : "start"}
            passThrough
          >
            {ending ? <Ending ending={ending} /> : Window && <Window />}
          </Box>
          <Headline onPress={() => setIsReading(true)} />
        </Box>
      </Layer>
      {!hasStarted && <Start />}
      {/* A letter waits until the paper is put down. */}
      {isReading
        ? <FrontPage onClose={() => setIsReading(false)} />
        : letter && <Letter letter={letter} />}
    </>
  );
}
