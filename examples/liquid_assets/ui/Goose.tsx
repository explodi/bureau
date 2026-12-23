/** The goose: what she asks, what she thinks, and what she would sell for. */
import { Box, Image } from "bureau/primitives";
import { BodyText, Button } from "bureau/kit/Bureau.tsx";
import { Meter } from "bureau/kit/Meter.tsx";
import { StatList } from "bureau/kit/StatList.tsx";
import { BuildingWindow } from "./BuildingWindow.tsx";
import { type Company, dollars, game, tables, useCompany } from "./game.ts";

export function Goose() {
  const company = useCompany();
  const share = Math.round((company.days.at(-1)?.share ?? 0) * 100);
  const canBuy = company.cash >= tables.goosePrice;
  const inHand = Math.max(0, Math.min(company.cash, tables.goosePrice));
  const saved = Math.floor(inHand / 100) * 100; // whole dollars
  return (
    <BuildingWindow title="Goose & Daughters">
      <Box gap={12} align="center">
        <Box surface="well" fill="db32-blue-ice">
          <Image source="/img/goose.png" pixelScale={2} />
        </Box>
        <Box direction="column" grow={1} basis={0}>
          <BodyText>{remark(company, share)}</BodyText>
        </Box>
      </Box>
      <StatList
        items={[
          { label: "Her price", value: dollars(company.goosePrice) },
          { label: "Her share", value: `${100 - share}%` },
        ]}
      />
      <Meter
        value={company.cash}
        max={tables.goosePrice}
        label="Towards buying her out"
        readout={`${dollars(saved)} of ${dollars(tables.goosePrice)}`}
      />
      <Button
        fill
        layout={{ gap: 8 }}
        disabled={!canBuy}
        onPress={() => game.buyTheGoose()}
      >
        <Image source="/img/money.png" pixelScale={1} stipple={!canBuy} />
        {`Buy her out for ${dollars(tables.goosePrice)}`}
      </Button>
    </BuildingWindow>
  );
}

/** What she has to say about it. */
function remark(company: Company, share: number): string {
  if (company.cash >= tables.goosePrice) {
    return "“I am not for sale. I am, however, listening.”";
  }
  if (company.cash >= tables.goosePrice * 0.7) {
    return "“I have had the good chair valued. No reason.”";
  }
  if (company.isJammed) {
    return "“I can hear your canal from here. It has stopped.”";
  }
  if (company.cash < 0) {
    return "“The bank and I have lunch. Your name came up.”";
  }
  if (share > 50) return "“Ducks are a fashion. Geese are a commitment.”";
  if (company.cash >= tables.goosePrice * 0.4) {
    return "“You count your money very loudly.”";
  }
  if (company.price < company.goosePrice) {
    return "“Cheap. I say that as a compliment to the price.”";
  }
  return "“Oh. Are you still open?”";
}
