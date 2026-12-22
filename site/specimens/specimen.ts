/**
 * What the website shows of the kit: each specimen is a picture Bureau draws
 * of a component (site/specimens/render.mm), with the words and the code the
 * library page sets beside it. The code shown is the source of `render`, read
 * out of its file by its function's name, so the page shows the code that drew
 * the picture.
 */
import type { ReactNode } from "react";
import type { LookName } from "./looks.ts";

export interface Specimen {
  /** Its picture's name (`<id>.png`) and its anchor on the page. */
  id: string;
  /** What the library calls it: a component's name, or a family's. */
  title: string;
  /** What it is for, in a sentence or three. */
  about: string;
  /** The kit file a game imports it from, such as `kit/Bureau.tsx`. */
  source: string;
  /** The names a game imports from `source` for it. */
  names: string[];
  /**
   * Draws the picture: a function declared at the top level of its file as
   * `function NameSpecimen() {`, ending with a `}` alone on a line, since the
   * page shows its source.
   */
  render: () => ReactNode;
  /** The window it lays out in, in UI pixels; 1200 by 900 if left out. */
  window?: { width: number; height: number };
  /** Device pixels a UI pixel is drawn in; 2 if left out. */
  scale?: 1 | 2 | 4;
  /** A BCP 47 tag, for the faces and the line breaking; English if left out. */
  language?: string;
  /** The token document it wears (looks.ts); Bureau's own if left out. */
  look?: LookName;
  /** The id of a node the pointer rests over before the picture is taken. */
  hover?: string;
  /**
   * Where the frozen clock stands, in ms, when the first picture is taken:
   * past an entrance's animation, such as a message box's. 0 if left out.
   */
  at?: number;
  /**
   * Frames of an animation, `frameMs` apart: `<id>.0.png`, `<id>.1.png`…,
   * and all of them as one animated PNG, `<id>.png`.
   */
  frames?: number;
  frameMs?: number;
  /** A file of a game's own looks to draw it in, from the repository's root;
   * the kit's if left out. */
  looks?: string;
  /** Also draw the frame's quads as outlines, `<id>-quads.png`. */
  xray?: boolean;
}

export interface SpecimenGroup {
  /** Its anchor on the page. */
  id: string;
  title: string;
  /** A paragraph the page sets under the group's heading. */
  about: string;
  specimens: Specimen[];
}

/** What the renderer reads for each picture (site/specimens/render.mm). */
export function manifestOf(specimen: Specimen) {
  return {
    id: specimen.id,
    width: specimen.window?.width ?? 1200,
    height: specimen.window?.height ?? 900,
    language: specimen.language ?? "en",
    scale: specimen.scale ?? 2,
    ...(specimen.hover ? { hover: specimen.hover } : {}),
    ...(specimen.at ? { at: specimen.at } : {}),
    ...(specimen.xray ? { xray: true } : {}),
    ...(specimen.frames ? { frames: specimen.frames } : {}),
    ...(specimen.frameMs ? { frameMs: specimen.frameMs } : {}),
  };
}
