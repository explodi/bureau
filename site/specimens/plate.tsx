/**
 * What specimens stand on. The website's pictures have no ground of their
 * own: what a specimen draws outside a plate is the page's.
 */
import type { ReactNode } from "react";
import { Box } from "bureau/primitives";

/**
 * A window's face, ringed like a window, so a part is seen at the metrics and
 * on the ground it ships with. `chrome="dark"` makes it an instrument's.
 */
export function Plate(
  { children, chrome, direction = "column", gap = 14, padding = 20, width }: {
    children: ReactNode;
    chrome?: "dark";
    direction?: "row" | "column";
    gap?: number;
    padding?: number;
    width?: number;
  },
) {
  return (
    <Box
      direction={direction}
      gap={gap}
      padding={padding}
      width={width}
      surface="frame"
      fill="face"
      ink="ink"
      chrome={chrome}
      align="start"
    >
      {children}
    </Box>
  );
}

/** A row of parts on a plate, side by side and aligned on their middles. */
export function Row(
  { children, gap = 8 }: { children: ReactNode; gap?: number },
) {
  return <Box gap={gap} align="center">{children}</Box>;
}
