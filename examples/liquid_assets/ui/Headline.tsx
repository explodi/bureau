/** The latest line of the town's paper, along the bottom edge. */
import { Box, Image } from "bureau/primitives";
import { Button, StatusBar } from "bureau/kit/Bureau.tsx";
import { useCompany } from "./game.ts";

export function Headline({ onPress }: { onPress: () => void }) {
  const { news } = useCompany();
  return (
    <Box fill="face" align="center">
      <Button
        hint="Read the last twelve."
        layout={{ gap: 6 }}
        onPress={onPress}
      >
        <Image source="/img/paper.png" pixelScale={1} />
        The paper
      </Button>
      <Box direction="column" grow={1} minWidth={0}>
        {/* A control that is pointed at shows its hint here, over the news. */}
        <StatusBar>{news.at(-1)?.text}</StatusBar>
      </Box>
    </Box>
  );
}
