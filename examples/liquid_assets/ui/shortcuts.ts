/** The keys that work from anywhere in the game. */
import { useEffect, useRef } from "react";
import { host } from "bureau/host";
import { game, type Place, useCompany } from "./game.ts";

/** The keys 1 to 4 open these, in this order. */
export const PLACES: Place[] = ["farm", "works", "shop", "goose"];

/** Whether a building stands in the left half of the town. */
export function isOnTheLeft(place: Place): boolean {
  return place === "farm" || place === "works";
}

export function useShortcuts(enabled: boolean) {
  const { letter, open, speed } = useCompany();
  // The speed that Space goes back to.
  const pace = useRef<typeof speed>(1);
  useEffect(() => {
    if (speed > 0) pace.current = speed;
    if (!enabled) return;
    // These are heard before the control that has the focus: Space stops the clock even
    // when a key was just clicked, or a letter just came. Enter is what presses a key.
    return host.captureKeys((key) => {
      if (key.phase === "up" || key.repeat) return false;
      // By where the key lies: without Shift a French keyboard writes & for 1.
      const place = PLACES[Number(key.code.replace("Digit", "")) - 1];
      if (key.key === " ") game.setSpeed(speed === 0 ? pace.current : 0);
      else if (letter) return false;
      else if (place) game.open(place === open ? null : place);
      else if (key.key === "Escape" && open) game.open(null);
      else return false;
      return true;
    });
  }, [enabled, letter, open, speed]);
}
