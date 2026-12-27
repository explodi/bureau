/** Where a pop-up's flyout stands: the arithmetic, with no host in it. */

/** The room kept between a flyout and the screen's edge. */
export const FLYOUT_MARGIN = 8;

/** A plate's border, which a flyout's first row lines up past. */
const PLATE = 2;

/**
 * From the safe area's corner: beside its row, with its first option level
 * with it, on the right, or on the left when only that has the room. With
 * neither, as on a phone, it drops below the row, which stays in reach.
 */
export function placeFlyout(
  row: { left: number; right: number; top: number; bottom: number },
  flyout: { width: number; height: number },
  view: { left: number; top: number; width: number; height: number },
): { left: number; top: number } {
  const onTheRight = row.right - view.left + PLATE;
  const onTheLeft = row.left - view.left - PLATE - flyout.width;
  const furthestRight = view.width - FLYOUT_MARGIN - flyout.width;
  const lowest = view.height - FLYOUT_MARGIN - flyout.height;
  const onScreen = (top: number) => Math.max(0, Math.min(top, lowest));
  const level = onScreen(row.top - view.top - PLATE);
  if (onTheRight <= furthestRight) return { left: onTheRight, top: level };
  if (onTheLeft >= FLYOUT_MARGIN) return { left: onTheLeft, top: level };
  return {
    left: Math.max(0, furthestRight),
    top: onScreen(row.bottom - view.top),
  };
}
