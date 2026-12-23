/** What every building opens: a window that scrolls if it must, and its named parts. */
import type { ReactNode } from "react";
import { Box, Scroll, Text } from "bureau/primitives";
import { CloseButton, Window } from "bureau/kit/Bureau.tsx";
import { game } from "./game.ts";

export function BuildingWindow(
  { title, children }: { title: string; children: ReactNode },
) {
  return (
    <Window
      title={title}
      titleBarExtras={
        <CloseButton
          label="Close"
          onPress={() => game.open(null)}
        />
      }
      width={340}
      layout={{ maxHeight: "100%" }}
    >
      <Scroll direction="column" gap={8} padding={8}>
        {children}
      </Scroll>
    </Window>
  );
}

export function Part(
  { name, children }: { name: string; children: ReactNode },
) {
  return (
    <Box direction="column" gap={4}>
      <Text typeStyle="ui-14-solid" ink="ink-neutral">{name}</Text>
      {children}
    </Box>
  );
}
