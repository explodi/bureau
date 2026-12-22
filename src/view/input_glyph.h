// The controls a prompt names, drawn as one family: a key, a face button, a
// bumper, a trigger, a stick. Each is the same cap, an edge, a face and a lip
// under it, cut to its control's silhouette. The geometry is worked out in
// whole device pixels for the height it is asked for, as a hinted font's is:
// a small one drops the detail a large one shows, and none is ever scaled.
#pragma once

#include <string>
#include <vector>

#include "images.h"
#include "tokens.h"

namespace bureau {

/** One control. The names are InputControl's (kit/primitives/types.ts). */
struct GlyphControl {
  std::string shape = "key";
  std::string label;
  std::string art;
  std::string direction;
  bool right = false;
  bool pressed = false;
};

struct GlyphInks {
  style::Color edge;
  style::Color face;
  style::Color lip;
  style::Color ink;
};

/** What a height in device pixels gives every control of that height. */
struct GlyphMetrics {
  int height = 0;
  /** The edge's thickness. */
  int line = 1;
  /** How far the cap stands off the board. */
  int lip = 1;
  /** A label's capitals, whole pixels tall with even room above and below. */
  int capital = 7;
};

/** `points` is the same height in UI pixels: a large cap gives its label more
 * room, on every screen. */
GlyphMetrics glyphMetrics(int height, float points);

/** The capitals of a label inside `control`, which a stick's smaller cap and a
 * pressed one's extra ring cut down. */
int glyphCapital(const GlyphControl& control, const GlyphMetrics& metrics);

/** The control's width for a label `labelWidth` device pixels wide. */
int glyphWidth(const GlyphControl& control, const GlyphMetrics& metrics,
               float labelWidth);

struct GlyphDrawing {
  Bitmap bitmap;
  /** Where the label is centred, and its baseline. */
  float labelX = 0;
  int baseline = 0;
  style::Color labelInk;
};

/** Without `pixels`, only where the label goes: what a drawing already in the
 * atlas still owes. */
GlyphDrawing drawGlyph(const GlyphControl& control, const GlyphMetrics& metrics,
                       int width, const GlyphInks& inks, bool pixels = true);

/** The arrowheads beside a stick that is pushed one way, over its drawing, in
 * the ink of the words around it. */
Bitmap drawGlyphArrows(const GlyphControl& control, const GlyphMetrics& metrics,
                       int width, style::Color ink);

/** The plus between two controls of a chord. */
int glyphPlusSize(const GlyphMetrics& metrics);
Bitmap drawGlyphPlus(const GlyphMetrics& metrics, style::Color ink);

}  // namespace bureau
