/** A row of keys of which one is down: a picture, a name, what it costs and what it does. */
import { Box, Image, type PixelSource, Text } from "bureau/primitives";
import { Button, KeyRow } from "bureau/kit/Bureau.tsx";

export interface Choice {
  picture: PixelSource;
  name: string;
  cost: string;
  /** What the money buys, in a word and a figure. */
  gain: string;
  /** Shown at the foot of the screen while the key is pointed at. */
  hint: string;
}

export function Choices(
  { of: choices, chosen, onChoose }: {
    of: Choice[];
    chosen: number;
    onChoose: (index: number) => void;
  },
) {
  return (
    <KeyRow share>
      {choices.map(({ picture, name, cost, gain, hint }, index) => (
        <Button
          key={name}
          stacked
          pressed={index === chosen}
          hint={hint}
          layout={{ height: 96, padding: 2 }}
          onPress={() => onChoose(index)}
        >
          {/* A picture taller than the rest, the Duck Man's, shows its top half. */}
          <Box height={30} align="start" overflow="hidden">
            <Image source={picture} pixelScale={1} />
          </Box>
          <Text typeStyle="ui-12-snug" align="center">{name}</Text>
          <Text typeStyle="ui-12-solid" ink="ink-neutral">{cost}</Text>
          <Text typeStyle="ui-12-solid" ink="ink-good">{gain}</Text>
        </Button>
      ))}
    </KeyRow>
  );
}
