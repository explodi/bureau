/**
 * The input glyph: a key, a button, a stick or a chord of them, as one node
 * the view draws itself (src/view/input_glyph.cpp) at the device's own pixels.
 */
import { createElement } from "react";
import { INPUT_GLYPH_METRICS, TYPE_METRICS } from "../tokens.ts";
import type {
  InputControl,
  InputGlyphPart,
  InputGlyphProps,
  PixelSource,
  TypeStyle,
} from "./types.ts";

type Control = Exclude<InputGlyphPart, { kind: "image" }>;

/** A part as the view reads it: only what is set, and no discriminant. */
function controlOf(part: Control): Omit<InputControl, "kind"> {
  if (part.kind === "keycap") {
    return { shape: "key", label: part.label, name: part.name };
  }
  const { kind: _kind, ...control } = part;
  return control;
}

/** The chord's stretches the view draws as one, between a platform's pictures. */
function stretches(
  parts: readonly InputGlyphPart[],
): (Control[] | Extract<InputGlyphPart, { kind: "image" }>)[] {
  const groups: (Control[] | Extract<InputGlyphPart, { kind: "image" }>)[] = [];
  for (const part of parts) {
    const last = groups.at(-1);
    if (part.kind === "image") groups.push(part);
    else if (Array.isArray(last)) last.push(part);
    else groups.push([part]);
  }
  return groups;
}

export function inputGlyph(
  { glyph, size, waiting, unbound, inks }: InputGlyphProps,
  inherited: TypeStyle | null,
) {
  const metrics = INPUT_GLYPH_METRICS;
  const height = size ? metrics.sizes[size].height : Math.round(
    TYPE_METRICS[inherited ?? "text-small"].size * metrics.heightRatio,
  );
  const parts: readonly InputGlyphPart[] = Array.isArray(glyph)
    ? glyph
    : [glyph as InputGlyphPart];
  const inline = inherited === null ? undefined : { align: "middle" as const };
  const label = parts.map((part) => part.name).join(" + ");
  const groups = stretches(parts);
  const drawn = (controls: readonly Control[]) => ({
    height,
    controls: controls.map(controlOf),
    waiting: waiting || undefined,
    unbound: unbound || undefined,
    inks,
  });
  const first = groups[0];
  if (groups.length === 1 && Array.isArray(first)) {
    return createElement("bureau-glyph", { ...drawn(first), inline, label });
  }
  // A chord with a picture of the platform's in it stands in a row, each
  // control or picture after the first behind its plus.
  return createElement(
    "bureau-box",
    {
      inline,
      align: "center",
      gap: Math.round(height * metrics.gapRatio),
      shrink: 0,
      role: "none",
      label,
    },
    ...groups.flatMap((group, index) => {
      const element = Array.isArray(group)
        ? createElement("bureau-glyph", { key: index, ...drawn(group) })
        : createElement("bureau-image", {
          key: index,
          source: group.source as PixelSource,
          height,
          smooth: true,
          label: group.name,
        });
      if (index === 0) return [element];
      const plus = createElement("bureau-text", { key: `plus ${index}` }, "+");
      return [plus, element];
    }),
  );
}
