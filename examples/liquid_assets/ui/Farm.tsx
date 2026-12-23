/** The rubber farm: what the ducks are made of, and what they have come to. */
import { Box, Image } from "bureau/primitives";
import { BodyText } from "bureau/kit/Bureau.tsx";
import {
  Sheet,
  SheetCell,
  SheetHeaderCell,
  SheetRow,
} from "bureau/kit/Sheet.tsx";
import { BuildingWindow, Part } from "./BuildingWindow.tsx";
import { type Choice, Choices } from "./Choices.tsx";
import { type Day, dollars, game, tables, useCompany } from "./game.ts";

/** In the order of kRubbers (src/company.cpp). */
const PICTURES = ["tyre", "gum", "latex"];

const RUBBERS: Choice[] = tables.rubbers.map((rubber, index) => ({
  picture: `/img/${PICTURES[index]}.png`,
  name: rubber.name,
  cost: dollars(rubber.cost),
  gain: `Quality ${rubber.quality}`,
  hint:
    `Quality ${rubber.quality} out of 100. The goose makes do with ${tables.gooseQuality}.`,
}));

export function Farm() {
  const { days, rubber } = useCompany();
  return (
    <BuildingWindow title="Rubber farm">
      <Part name="Rubber, by the duck">
        <Choices of={RUBBERS} chosen={rubber} onChoose={game.setRubber} />
      </Part>

      <Part name="The last few days">
        {days.length > 0
          ? <Accounts days={days.slice(-4)} />
          : (
            <Box align="center" gap={12}>
              <Image source="/img/tree.png" pixelScale={2} />
              <Box grow={1} basis={0}>
                <BodyText small>
                  There have not been any. The trees started this morning and
                  are being encouraged.
                </BodyText>
              </Box>
            </Box>
          )}
      </Part>
    </BuildingWindow>
  );
}

function Accounts({ days }: { days: Day[] }) {
  return (
    <Sheet
      columns={[{ width: 60 }, {}, {}, {}]}
      header={
        <SheetRow>
          <SheetHeaderCell>Day</SheetHeaderCell>
          <SheetHeaderCell numeric>Made</SheetHeaderCell>
          <SheetHeaderCell numeric>Sold</SheetHeaderCell>
          <SheetHeaderCell numeric>Profit</SheetHeaderCell>
        </SheetRow>
      }
    >
      {days.toReversed().map(({ day, made, sold, profit }) => (
        <SheetRow key={day}>
          <SheetCell>{day}</SheetCell>
          <SheetCell numeric>{made}</SheetCell>
          <SheetCell numeric>{sold}</SheetCell>
          <SheetCell numeric tone={profit < 0 ? "bad" : "good"}>
            {dollars(profit)}
          </SheetCell>
        </SheetRow>
      ))}
    </Sheet>
  );
}
