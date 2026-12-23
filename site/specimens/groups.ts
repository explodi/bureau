/** The library's sections, in the order the page shows them. */
import type { SpecimenGroup } from "./specimen.ts";
import { WINDOWS } from "./windows.tsx";
import { CONTROLS } from "./controls.tsx";
import { DATA } from "./data.tsx";
import { METERS } from "./meters.tsx";
import { INSTRUMENTS } from "./instruments.tsx";
import { INPUT } from "./input.tsx";
import { PRIMITIVES } from "./primitives.tsx";
import { SHOWCASE } from "./showcase.tsx";
import { PLAY_SPECIMENS } from "./play.tsx";
import { GARAGE_SPECIMENS } from "./garage.tsx";
import { LIVE_SPECIMENS } from "./live.tsx";

export { PRIMITIVES, SHOWCASE };

export const GROUPS: SpecimenGroup[] = [
  WINDOWS,
  CONTROLS,
  DATA,
  METERS,
  INSTRUMENTS,
  INPUT,
];

/** Every picture the website shows: the library's, then the other pages'. */
export const EVERY_SPECIMEN = [
  ...GROUPS.flatMap((group) => group.specimens),
  ...PRIMITIVES.specimens,
  ...SHOWCASE.specimens,
  ...GARAGE_SPECIMENS,
  ...LIVE_SPECIMENS,
  ...PLAY_SPECIMENS,
];
