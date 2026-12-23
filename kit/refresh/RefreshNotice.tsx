/** Why the last edit is not on screen, over what is: the program plays on
 * with the code from before it (components.ts). */
import { useSyncExternalStore } from "react";
import { Box, Layer, Text } from "bureau/primitives";
import type { RefreshRuntime } from "./runtime.ts";

const WIDTH = 640;
/** A compiler's message quotes the line at fault within its first few. */
const LINES = 12;

export function RefreshNotice({ runtime }: { runtime: RefreshRuntime }) {
  const failure = useSyncExternalStore(
    runtime.subscribeFailure,
    runtime.failure,
  );
  if (!failure) return null;
  const { component, message, stack } = failure;
  const lines = `${message}\n${stack}`.split("\n").slice(0, LINES);
  return (
    <Layer
      stacking="curtain"
      pinned
      anchor={{ kind: "screen", left: 8, bottom: 8 }}
      passThrough
    >
      <Box
        id="refresh-notice"
        direction="column"
        chrome="dark"
        surface="plate"
        fill="face"
        padding={8}
        gap={2}
        width={WIDTH}
        passThrough
      >
        <Text typeStyle="mono-12-bold-solid">
          {component ? `${component} threw` : "The last edit does not run"}
        </Text>
        {lines.map((line, at) => (
          <Text key={at} typeStyle="mono-12-solid">{line || " "}</Text>
        ))}
      </Box>
    </Layer>
  );
}
