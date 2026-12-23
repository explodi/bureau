/** What a duck costs, next to what the goose asks for hers. */
import { Box, Text } from "bureau/primitives";
import { Button } from "bureau/kit/Bureau.tsx";
import { dollars, game, useCompany } from "./game.ts";

export function Price() {
  const { goosePrice, price } = useCompany();
  return (
    <Box align="center" gap={10}>
      <Button mark="minus" onPress={() => game.setPrice(price - 50)} />
      <Box width={72} justify="center">
        <Text typeStyle="ui-24-solid">{dollars(price)}</Text>
      </Box>
      <Button mark="plus" onPress={() => game.setPrice(price + 50)} />
      <Text typeStyle="ui-15-solid">
        {`The goose asks ${dollars(goosePrice)}`}
      </Text>
    </Box>
  );
}
