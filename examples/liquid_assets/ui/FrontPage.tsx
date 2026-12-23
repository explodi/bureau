/** The town's paper, open: the last twelve lines, the latest one largest. */
import { Box, Scroll, Text } from "bureau/primitives";
import { Dialog } from "bureau/kit/Dialog.tsx";
import { useCompany } from "./game.ts";

export function FrontPage({ onClose }: { onClose: () => void }) {
  const { day: today, news } = useCompany();
  const [latest, ...older] = news.toReversed();
  return (
    <Dialog title="The paper" width={540} body="flush" onClose={onClose}>
      <Scroll
        direction="column"
        gap={10}
        padding={[14, 20]}
        surface="well"
        fill="db32-white"
      >
        <Text typeStyle="masthead-44" align="center">The Towpath Times</Text>
        <Box look="news-masthead" justify="between" padding={[5, 0, 7, 0]}>
          <Text typeStyle="serif-12-solid">{`Day ${today}`}</Text>
          <Text typeStyle="serif-12-solid">Damp in places</Text>
          <Text typeStyle="serif-12-solid">One bun</Text>
        </Box>
        <Text typeStyle="serif-25-bold-tight">{latest?.text}</Text>
        {older.map(({ day, text }, index) => (
          <Box key={index} gap={12}>
            <Box width={48}>
              <Text typeStyle="serif-14-prose" ink="ink-neutral">
                {`Day ${day}`}
              </Text>
            </Box>
            <Text typeStyle="serif-14-prose">{text}</Text>
          </Box>
        ))}
      </Scroll>
    </Dialog>
  );
}
