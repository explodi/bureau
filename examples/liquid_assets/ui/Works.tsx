/** The works: what a day of ducks costs, and a bigger works to make more. */
import { Box, Image, Text } from "bureau/primitives";
import { BodyText, Button } from "bureau/kit/Bureau.tsx";
import { StatList } from "bureau/kit/StatList.tsx";
import { BuildingWindow, Part } from "./BuildingWindow.tsx";
import { dollars, game, tables, useCompany } from "./game.ts";

export function Works() {
  const { advert, cash, isJammed, price, rubber, works } = useCompany();
  const { ducks, name, upkeep } = tables.works[works]!;
  const next = tables.works[works + 1];
  const rubberCost = ducks * tables.rubbers[rubber]!.cost;
  const advertCost = tables.adverts[advert]!.cost;
  const total = rubberCost + advertCost + upkeep;
  return (
    <BuildingWindow title={name}>
      <Box gap={12} align="center">
        <Image source="/img/works.png" pixelScale={2} />
        <Box direction="column" gap={6} grow={1} basis={0}>
          <Text typeStyle="ui-18-solid" ink={isJammed ? "ink-bad" : "ink"}>
            {isJammed ? "Jammed" : `${ducks} ducks a day`}
          </Text>
          <BodyText small>
            {isJammed
              ? "The canal is full, right back to the chute. A lower price moves ducks."
              : "It makes them whether or not anybody wants them."}
          </BodyText>
        </Box>
      </Box>

      <Part name="What a day costs">
        <StatList
          items={[
            { label: "Rubber", value: dollars(rubberCost) },
            { label: "Adverts", value: dollars(advertCost) },
            { label: "Wages and coal", value: dollars(upkeep) },
            {
              label: `Together, or ${Math.ceil(total / price)} ducks sold`,
              value: dollars(total),
            },
          ]}
        />
      </Part>

      {next
        ? (
          <Part
            name={`Bigger: ${next.ducks} ducks a day, ${
              dollars(next.upkeep)
            } in wages and coal`}
          >
            <Button
              fill
              disabled={cash < next.price}
              onPress={() => game.buildWorks()}
            >
              {`Build ${next.name} for ${dollars(next.price)}`}
            </Button>
          </Part>
        )
        : <BodyText small>It cannot get bigger. The canal has asked.</BodyText>}
    </BuildingWindow>
  );
}
