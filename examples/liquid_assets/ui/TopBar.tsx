/** The bar along the top: the company, its money, its share of the town, the clock. */
import { Box, Image, Text } from "bureau/primitives";
import { AnimatedNumber } from "bureau/kit/AnimatedNumber.tsx";
import { Button, Toolbar, ToolbarSeparator } from "bureau/kit/Bureau.tsx";
import { Meter } from "bureau/kit/Meter.tsx";
import { dollars, game, tables, useCompany } from "./game.ts";

export function TopBar() {
  const { cash, day, days, ending, name, speed } = useCompany();
  const yesterday = days.at(-1);
  const share = ending === "bought"
    ? 100
    : Math.round((yesterday?.share ?? 0) * 100);
  return (
    <Toolbar>
      <Image source="/img/duck.png" pixelScale={1} />
      <Box shrink={1} minWidth={0} padding={[0, 4]}>
        <Text typeStyle="ui-18-solid" ink="ink" lines={1} ellipsis>{name}</Text>
      </Box>
      <ToolbarSeparator />
      <Box shrink={0}>
        <Text typeStyle="ui-15-solid" ink="ink" nowrap>{`Day ${day}`}</Text>
      </Box>
      <ToolbarSeparator />
      <Text typeStyle="ui-18-figures-solid" ink={cash < 0 ? "ink-bad" : "ink"}>
        <AnimatedNumber
          value={Math.round(cash / 100)}
          format={{ money: true, decimals: 0 }}
          animateOnDecrease
        />
      </Text>
      {yesterday && <Profit cents={yesterday.profit} />}
      <ToolbarSeparator />
      <Box grow={1} align="center" justify="center" gap={6} minWidth={208}>
        <Text typeStyle="ui-15-solid" ink="ink" nowrap>
          {`You ${share}%`}
        </Text>
        <Box direction="column" grow={1} maxWidth={320}>
          <Meter
            mode="segmented"
            value={share}
            segments={[
              { weight: share, fill: "meter-ink" },
              { weight: 100 - share, fill: "db32-gray" },
            ]}
            hint="Who sold the town its ducks yesterday."
          />
        </Box>
        <Text typeStyle="ui-15-solid" ink="ink" nowrap>
          {`Goose ${100 - share}%`}
        </Text>
      </Box>
      <ToolbarSeparator />
      <Button
        mark="pause"
        pressed={speed === 0}
        hint="Stop the clock, or press Space."
        onPress={() => game.setSpeed(0)}
      />
      <Button
        mark="play"
        pressed={speed === 1}
        hint={`A day takes ${tables.daySeconds} seconds.`}
        onPress={() => game.setSpeed(1)}
      />
      <Button
        mark="next"
        pressed={speed === 3}
        hint="Three times as fast, for the confident."
        onPress={() => game.setSpeed(3)}
      />
    </Toolbar>
  );
}

/** What yesterday came to, in whole dollars. */
function Profit({ cents }: { cents: number }) {
  const isLoss = cents < 0;
  const sum = dollars(Math.round(cents / 100) * 100);
  return (
    // Room for three figures, so the bar beside it stays where it is from day to day.
    <Box minWidth={104} padding={[0, 0, 0, 6]}>
      <Text
        typeStyle="ui-15-solid"
        ink={isLoss ? "ink-bad" : "ink-good"}
        nowrap
      >
        {`${isLoss ? "" : "+"}${sum} yesterday`}
      </Text>
    </Box>
  );
}
