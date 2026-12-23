import { useState } from "react";
import { Box, Text } from "bureau/primitives";
import { Button, Window } from "bureau/kit/Bureau.tsx";
import { Meter } from "bureau/kit/Meter.tsx";

export function Market() {
  const [crates, setCrates] = useState(1);
  return (
    <Window title="Orange market" width={300}>
      <Box direction="column" gap={14} padding={16}>
        <Box gap={8} align="center">
          <Button mark="minus" onPress={() => setCrates(crates - 1)} />
          <Button id="more" mark="plus" onPress={() => setCrates(crates + 1)} />
          <Text typeStyle="ui-18-solid">{`${crates} crates`}</Text>
        </Box>
        <Meter value={crates} max={12} label="Room in the hold" />
        <Button>{`Buy for ${crates * 120} coins`}</Button>
      </Box>
    </Window>
  );
}
