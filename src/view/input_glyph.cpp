#include "input_glyph.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <numbers>

#include "plot.h"

namespace bureau {
namespace {

using Path = std::vector<PlotPoint>;
using Paths = std::vector<Path>;

constexpr float kPi = std::numbers::pi_v<float>;

int rounded(float value) { return static_cast<int>(std::lround(value)); }

/** The whole number nearest `value` that is odd or even as `like` is, so what
 * it measures centres on whole pixels inside `like`. */
int inStep(float value, int like) {
  const int down = static_cast<int>(std::floor(value));
  const int low = (down - like) % 2 == 0 ? down : down - 1;
  return value - low <= 1 ? low : low + 2;
}

struct Box {
  float x = 0;
  float y = 0;
  float width = 0;
  float height = 0;
  float midX() const { return x + width / 2; }
  float midY() const { return y + height / 2; }
  Box inset(float by) const {
    return {x + by, y + by, width - 2 * by, height - 2 * by};
  }
};

/** Corner radii, clockwise from the top left. */
using Radii = std::array<float, 4>;

Path roundedBox(const Box& box, Radii radii) {
  const float most = std::min(box.width, box.height) / 2;
  Path path;
  const std::array<PlotPoint, 4> corners{
      PlotPoint{box.x, box.y}, PlotPoint{box.x + box.width, box.y},
      PlotPoint{box.x + box.width, box.y + box.height},
      PlotPoint{box.x, box.y + box.height}};
  const std::array<PlotPoint, 4> inward{PlotPoint{1, 1}, PlotPoint{-1, 1},
                                        PlotPoint{-1, -1}, PlotPoint{1, -1}};
  for (size_t corner = 0; corner < 4; ++corner) {
    // A lone wide corner, a trigger's, may pass the half.
    const float limit = radii[corner] > most ? most * 2 : most;
    const float radius = std::clamp(radii[corner], 0.0f, limit);
    const float cx = corners[corner].x + inward[corner].x * radius;
    const float cy = corners[corner].y + inward[corner].y * radius;
    if (radius < 0.5f) {
      path.push_back(corners[corner]);
      continue;
    }
    const float start = kPi + static_cast<float>(corner) * kPi / 2;
    const int steps = std::max(3, static_cast<int>(std::ceil(radius)));
    for (int step = 0; step <= steps; ++step) {
      const float angle =
          start + kPi / 2 * static_cast<float>(step) / static_cast<float>(steps);
      path.push_back(
          {cx + std::cos(angle) * radius, cy + std::sin(angle) * radius});
    }
  }
  return path;
}

Path disc(float cx, float cy, float radius) {
  return roundedBox({cx - radius, cy - radius, radius * 2, radius * 2},
                    {radius, radius, radius, radius});
}

Path rectangle(float x, float y, float width, float height) {
  return {{x, y}, {x + width, y}, {x + width, y + height}, {x, y + height}};
}

/** A plus sign's outline with arms `arm` wide: a D-pad. */
Path cross(const Box& box, float arm) {
  const float left = box.midX() - arm / 2;
  const float right = box.midX() + arm / 2;
  const float top = box.midY() - arm / 2;
  const float bottom = box.midY() + arm / 2;
  const float x1 = box.x + box.width;
  const float y1 = box.y + box.height;
  return {{left, box.y}, {right, box.y},  {right, top},   {x1, top},
          {x1, bottom},  {right, bottom}, {right, y1},    {left, y1},
          {left, bottom}, {box.x, bottom}, {box.x, top},  {left, top}};
}

/** A bar of `width` between two points. */
Path bar(PlotPoint a, PlotPoint b, float width) {
  const float length = std::hypot(b.x - a.x, b.y - a.y);
  const float nx = -(b.y - a.y) / length * width / 2;
  const float ny = (b.x - a.x) / length * width / 2;
  // Wound as a rectangle is, so pieces that overlap join.
  return {{a.x - nx, a.y - ny},
          {b.x - nx, b.y - ny},
          {b.x + nx, b.y + ny},
          {a.x + nx, a.y + ny}};
}

/** A solid arrowhead `size` across its base, centred on a point. */
Path arrow(const std::string& direction, float cx, float cy, float size) {
  const float half = size / 2;
  const float reach = size * 0.32f;
  if (direction == "up") {
    return {{cx, cy - reach}, {cx + half, cy + reach}, {cx - half, cy + reach}};
  }
  if (direction == "down") {
    return {{cx - half, cy - reach}, {cx + half, cy - reach}, {cx, cy + reach}};
  }
  if (direction == "left") {
    return {{cx - reach, cy}, {cx + reach, cy - half}, {cx + reach, cy + half}};
  }
  return {{cx - reach, cy - half}, {cx + reach, cy}, {cx - reach, cy + half}};
}

/** Whether `direction` holds this one: "horizontal" is left and right. */
bool points(const std::string& direction, const char* way) {
  const std::string wanted = way;
  if (direction == wanted) return true;
  if (direction == "horizontal") return wanted == "left" || wanted == "right";
  if (direction == "vertical") return wanted == "up" || wanted == "down";
  return false;
}

constexpr std::array<const char*, 4> kWays{"up", "right", "down", "left"};

struct Canvas {
  Bitmap& bitmap;
  void fill(const Path& path, style::Color color) const {
    fillSmooth(bitmap, {path}, false, color);
  }
  /** Overlapping pieces as one drawing. */
  void fill(const Paths& paths, style::Color color) const {
    fillSmooth(bitmap, paths, false, color);
  }
  /** `outer` with `inner` cut out of it. */
  void ring(const Path& outer, const Path& inner, style::Color color) const {
    fillSmooth(bitmap, {outer, inner}, true, color);
  }
};

/** The pictures a cap can carry in place of a label, as tall as its capitals
 * and as heavy as their stems. */
void drawArt(const Canvas& canvas, const std::string& art, float cx, float cy,
             int capital, style::Color ink) {
  const float size = static_cast<float>(capital);
  const float stem = std::max(1.0f, size * 0.21f);
  const float half = size / 2;
  // A horizontal bar on whole pixels, or it greys at small sizes.
  const int bars = std::max(1, rounded(size * 0.19f));
  const auto level = [&](float top, float width) {
    canvas.fill(rectangle(std::round(cx - width / 2), std::round(top),
                          std::round(width), static_cast<float>(bars)),
                ink);
  };
  if (art == "up" || art == "down" || art == "left" || art == "right") {
    canvas.fill(arrow(art, cx, cy, size * 1.1f), ink);
  } else if (art == "cross") {
    const float reach = half - stem * 0.3f;
    canvas.fill(Paths{bar({cx - reach, cy - reach}, {cx + reach, cy + reach}, stem),
                      bar({cx + reach, cy - reach}, {cx - reach, cy + reach}, stem)},
                ink);
  } else if (art == "circle") {
    const float radius = half * 1.08f;
    canvas.ring(disc(cx, cy, radius), disc(cx, cy, radius - stem), ink);
  } else if (art == "square") {
    const Box box{cx - half, cy - half, size, size};
    const float wall = static_cast<float>(std::max(1, rounded(stem)));
    const Box hole = box.inset(wall);
    canvas.ring(rectangle(box.x, box.y, box.width, box.height),
                rectangle(hole.x, hole.y, hole.width, hole.height), ink);
  } else if (art == "triangle") {
    const float base = size * 1.16f;
    const float top = cy - half * 1.08f;
    const float bottom = cy + half * 0.88f;
    // The hole's sides stand one stem inside each of the triangle's.
    const float height = bottom - top;
    const float slope = std::hypot(base / 2, height) / (base / 2);
    const float holeTop = top + stem * slope;
    const float holeBottom = bottom - stem;
    const float holeHalf = (holeBottom - holeTop) * (base / 2) / height;
    canvas.ring({{cx, top}, {cx + base / 2, bottom}, {cx - base / 2, bottom}},
                {{cx, holeTop},
                 {cx + holeHalf, holeBottom},
                 {cx - holeHalf, holeBottom}},
                ink);
  } else if (art == "plus" || art == "minus") {
    const int thick = inStep(std::max(1.0f, size * 0.24f), capital);
    const float bold = static_cast<float>(std::max(1, thick));
    Paths pieces{rectangle(cx - half, cy - bold / 2, size, bold)};
    if (art == "plus") pieces.push_back(rectangle(cx - bold / 2, cy - half, bold, size));
    canvas.fill(pieces, ink);
  } else if (art == "menu") {
    const int step = std::max(bars + 1, rounded(size * 0.36f));
    const float top = cy - static_cast<float>(step) - static_cast<float>(bars) / 2;
    for (int row = 0; row < 3; ++row) {
      level(top + static_cast<float>(row * step), size * 1.15f);
    }
  } else if (art == "view") {
    // Two windows, the front one's corner cut out of the back one.
    const float wall = std::max(1.0f, std::floor(size * 0.18f));
    const float side = std::round(size * 0.7f);
    const float left = std::round(cx - size * 0.56f);
    const float top = std::round(cy - half);
    const float frontX = std::round(cx + size * 0.56f - side);
    const float frontY = std::round(cy + half - side);
    const Paths back{rectangle(left, top, side, wall),
                     rectangle(left, top, wall, side),
                     rectangle(left, top + side - wall, frontX - left - 1, wall),
                     rectangle(left + side - wall, top, wall, frontY - top - 1)};
    canvas.fill(back, ink);
    canvas.ring(rectangle(frontX, frontY, side, side),
                rectangle(frontX + wall, frontY + wall, side - 2 * wall,
                          side - 2 * wall),
                ink);
  } else if (art == "create") {
    // Three rays off a rounded pad, as the DualSense prints it.
    const float base = cy + half * 0.1f;
    canvas.fill(Paths{bar({cx, base}, {cx, cy - half}, stem),
                      bar({cx - half * 0.55f, base},
                          {cx - half * 1.05f, cy - half * 0.7f}, stem),
                      bar({cx + half * 0.55f, base},
                          {cx + half * 1.05f, cy - half * 0.7f}, stem),
                      rectangle(cx - half * 0.7f, cy + half - stem, half * 1.4f,
                                stem)},
                ink);
  } else if (art == "dots") {
    const float dot = static_cast<float>(std::max(1, rounded(size * 0.2f)));
    const float gap = std::round(size * 0.62f);
    for (int column = -1; column <= 1; ++column) {
      canvas.fill(rectangle(std::round(cx + static_cast<float>(column) * gap - dot / 2),
                            std::round(cy - dot / 2), dot, dot),
                  ink);
    }
  }
}

/** The silhouette's corner radii on a face `size` tall. */
Radii radiiOf(const GlyphControl& control, float size) {
  const float corner = std::max(1.5f, size * 0.17f);
  Radii radii{corner, corner, corner, corner};
  if (control.shape == "round" || control.shape == "pill" ||
      control.shape == "dish") {
    radii.fill(size / 2);
  } else if (control.shape == "bumper") {
    // A slab, its outer end turned round the pad's shoulder.
    radii = {size * 0.5f, corner, corner, size * 0.5f};
  } else if (control.shape == "trigger") {
    // A fin: one sweep from the foot to the top.
    radii = {size * 0.78f, corner, corner, corner * 0.5f};
  } else if (control.shape == "paddle") {
    // A grip's button, tapering down into the palm.
    radii = {corner, corner, size * 0.5f, corner};
  } else if (control.shape == "trackpad" || control.shape == "touchpad") {
    radii.fill(size * 0.27f);
  }
  if (control.right) {
    std::swap(radii[0], radii[1]);
    std::swap(radii[2], radii[3]);
  }
  return radii;
}

Radii shrunk(Radii radii, float by) {
  for (float& radius : radii) radius = std::max(0.0f, radius - by);
  return radii;
}

bool isStick(const GlyphControl& control) { return control.shape == "stick"; }
bool isDpad(const GlyphControl& control) { return control.shape == "dpad"; }
bool isPad(const GlyphControl& control) {
  return control.shape == "trackpad" || control.shape == "dish" ||
         control.shape == "touchpad";
}
bool isMouse(const GlyphControl& control) { return control.shape == "mouse"; }

/** The arrowhead beside a stick: its base, and the room it takes. */
int arrowSize(const GlyphMetrics& metrics) {
  return inStep(static_cast<float>(metrics.height) * 0.42f, metrics.height);
}
int arrowRoom(const GlyphMetrics& metrics, const std::string& direction) {
  const bool upright =
      direction == "up" || direction == "down" || direction == "vertical";
  return rounded(static_cast<float>(arrowSize(metrics)) * (upright ? 0.86f : 0.64f)) +
         std::max(1, metrics.line);
}

/** A stick from above: its cap standing in a dark well, leaned the way it is
 * pushed, with an arrowhead beside it that says so at any size. */
void drawStick(const Canvas& canvas, const GlyphControl& control,
               const GlyphMetrics& metrics, int left, const GlyphInks& inks,
               GlyphDrawing& drawing, bool pixels) {
  const float size = static_cast<float>(metrics.height);
  const float line = static_cast<float>(metrics.line);
  float cx = static_cast<float>(left) + size / 2;
  float cy = size / 2;
  const int across = inStep(size * 0.72f, metrics.height);
  const float radius = static_cast<float>(across) / 2;
  if (pixels) canvas.fill(disc(cx, cy, size / 2), inks.edge);
  if (control.pressed) {
    // Pushed in: the well's ring lights and the cap goes dark.
    if (pixels) {
      canvas.fill(disc(cx, cy, size / 2 - line), inks.face);
      canvas.fill(disc(cx, cy, size / 2 - 2 * line), inks.edge);
    }
    drawing.labelInk = inks.face;
  } else {
    const float lean = std::max(0.0f, size / 2 - radius - line);
    if (control.direction == "left") cx -= lean;
    if (control.direction == "right") cx += lean;
    if (control.direction == "up") cy -= lean;
    if (control.direction == "down") cy += lean;
    if (pixels) {
      // From here the well has room for a lit rim and the cap for its shade.
      if (metrics.height >= 28) {
        const float wellX = static_cast<float>(left) + size / 2;
        const float outer = size / 2 - line;
        const float rim = std::max(1.0f, line / 2);
        canvas.ring(disc(wellX, size / 2, outer),
                    disc(wellX, size / 2, outer - rim), inks.lip);
      }
      if (metrics.line >= 2) {
        canvas.fill(disc(cx, cy, radius), inks.lip);
        const float shade = line / 2;
        canvas.fill(disc(cx, cy - shade / 2, radius - shade / 2), inks.face);
      } else {
        canvas.fill(disc(cx, cy, radius), inks.face);
      }
    }
    drawing.labelInk = inks.ink;
  }
  drawing.labelX = cx;
  drawing.baseline = rounded(cy + static_cast<float>(glyphCapital(control, metrics)) / 2);
}

void drawDpad(const Canvas& canvas, const GlyphControl& control,
              const GlyphMetrics& metrics, const GlyphInks& inks) {
  const float line = static_cast<float>(metrics.line);
  const int lip = metrics.line >= 2 ? metrics.lip : 0;
  const int size = metrics.height - lip;
  const float arm = static_cast<float>(inStep(static_cast<float>(size) * 0.4f, size));
  const Box box{static_cast<float>(lip / 2), 0, static_cast<float>(size),
                static_cast<float>(size)};
  Box sunk = box;
  sunk.y += static_cast<float>(lip);
  // The arms' sides join the cross to its own drop.
  canvas.fill(Paths{cross(box, arm), cross(sunk, arm)}, inks.edge);
  if (lip > 0) canvas.fill(cross(sunk.inset(line), arm - 2 * line), inks.lip);
  const Box face = box.inset(line);
  const float inner = arm - 2 * line;
  // One arm asked for is the only lit one, which shows on any ground.
  const bool aimed = !control.direction.empty();
  canvas.fill(cross(face, inner), aimed ? inks.lip : inks.face);
  const float reach = (face.width - inner) / 2;
  for (const char* way : kWays) {
    const std::string name = way;
    const bool chosen = points(control.direction, way);
    const float dx = name == "left" ? -1 : name == "right" ? 1 : 0;
    const float dy = name == "up" ? -1 : name == "down" ? 1 : 0;
    const float cx = box.midX() + dx * (inner + reach) / 2;
    const float cy = box.midY() + dy * (inner + reach) / 2;
    if (chosen) {
      const float width = dx != 0 ? reach : inner;
      const float height = dx != 0 ? inner : reach;
      canvas.fill(rectangle(cx - width / 2, cy - height / 2, width, height),
                  inks.face);
    }
    // Arrowheads only where they are more than a speck.
    if (inner >= 6) {
      const float head = inner * (chosen ? 0.7f : 0.55f);
      if (chosen || !aimed) canvas.fill(arrow(name, cx, cy, head), inks.ink);
    }
  }
}

void drawMouse(const Canvas& canvas, const GlyphControl& control,
               const GlyphMetrics& metrics, int width, const GlyphInks& inks) {
  const float line = static_cast<float>(metrics.line);
  const Box box{0, 0, static_cast<float>(width), static_cast<float>(metrics.height)};
  const float radius = static_cast<float>(width) / 2;
  const Radii round{radius, radius, radius, radius};
  canvas.fill(roundedBox(box, round), inks.edge);
  const Box face = box.inset(line);
  const Radii inner = shrunk(round, line);
  canvas.fill(roundedBox(face, inner), inks.face);
  const float split = std::round(static_cast<float>(metrics.height) * 0.46f);
  const float middle = box.midX() - line / 2;
  if (control.art == "left" || control.art == "right") {
    // The button is the whole quarter, edge and all, so no seam shows.
    const bool right = control.art == "right";
    Box button = box;
    button.height = split;
    button.width = box.width / 2;
    if (right) button.x += button.width;
    const Radii quarter{right ? 0 : radius, right ? radius : 0, 0, 0};
    canvas.fill(roundedBox(button, quarter), inks.edge);
  }
  canvas.fill(rectangle(face.x, split - line, face.width, line), inks.edge);
  if (control.art == "middle") {
    const float wheel = line * 3;
    canvas.fill(roundedBox({box.midX() - wheel / 2, std::round(split * 0.3f), wheel,
                            split - std::round(split * 0.3f) - line * 2},
                           {line, line, line, line}),
                inks.edge);
  } else {
    canvas.fill(rectangle(middle, face.y, line, split - face.y), inks.edge);
  }
}

}  // namespace

GlyphMetrics glyphMetrics(int height, float points) {
  GlyphMetrics metrics;
  metrics.height = std::max(8, height);
  const float size = static_cast<float>(metrics.height);
  metrics.line = std::max(1, rounded(size / 18));
  metrics.lip = std::max(1, rounded(size / 11));
  const int room = metrics.height - metrics.lip - 2 * metrics.line;
  const float share = std::clamp(0.62f - (points - 20) * 0.011f, 0.47f, 0.62f);
  metrics.capital = std::max(4, inStep(static_cast<float>(room) * share, room));
  return metrics;
}

int glyphCapital(const GlyphControl& control, const GlyphMetrics& metrics) {
  const float size = static_cast<float>(metrics.height);
  if (isStick(control)) {
    return std::min(metrics.capital, inStep(size * 0.42f, metrics.height));
  }
  if (control.pressed || isPad(control)) {
    const int room = metrics.height - metrics.lip - 4 * metrics.line;
    return std::min(metrics.capital, inStep(static_cast<float>(room) * 0.62f, room));
  }
  return metrics.capital;
}

int glyphWidth(const GlyphControl& control, const GlyphMetrics& metrics,
               float labelWidth) {
  const int face = metrics.height - metrics.lip;
  const float size = static_cast<float>(face);
  const auto wide = [&](float least, float room) {
    return std::max(rounded(size * least),
                    static_cast<int>(std::ceil(labelWidth + size * room)));
  };
  if (isStick(control)) {
    const bool both = control.direction == "horizontal";
    const int arrows = control.direction.empty() ? 0 : both ? 2 : 1;
    return metrics.height + arrows * arrowRoom(metrics, control.direction);
  }
  if (isDpad(control)) return metrics.height;
  if (isMouse(control)) {
    return inStep(static_cast<float>(metrics.height) * 0.7f, metrics.line);
  }
  if (control.shape == "round" || control.shape == "dish") {
    return std::max(face, static_cast<int>(std::ceil(labelWidth + size * 0.4f)));
  }
  if (control.shape == "pill") return wide(1.3f, 0.85f);
  if (control.shape == "bumper") return wide(1.5f, 0.75f);
  if (control.shape == "trigger") return wide(1.2f, 0.55f);
  if (control.shape == "paddle") return wide(1.2f, 0.6f);
  if (control.shape == "touchpad") return wide(1.7f, 0.8f);
  if (control.shape == "space") return wide(2.4f, 1.0f);
  return wide(1.0f, 0.62f);
}

GlyphDrawing drawGlyph(const GlyphControl& control, const GlyphMetrics& metrics,
                       int width, const GlyphInks& inks, bool pixels) {
  GlyphDrawing drawing;
  Bitmap& bitmap = drawing.bitmap;
  if (pixels) {
    bitmap.width = width;
    bitmap.height = metrics.height;
    bitmap.rgba.assign(static_cast<size_t>(width) * bitmap.height * 4, 0);
  }
  drawing.labelInk = inks.ink;
  const Canvas canvas{bitmap};
  const float line = static_cast<float>(metrics.line);

  if (isStick(control)) {
    // Its arrowheads stand beside it, in the space the width allowed them.
    const bool before =
        control.direction == "left" || control.direction == "horizontal";
    const int left = before ? arrowRoom(metrics, control.direction) : 0;
    drawStick(canvas, control, metrics, left, inks, drawing, pixels);
    return drawing;
  }
  if (isDpad(control)) {
    if (pixels) drawDpad(canvas, control, metrics, inks);
    return drawing;
  }
  if (isMouse(control)) {
    if (pixels) drawMouse(canvas, control, metrics, width, inks);
    return drawing;
  }

  const int down = control.pressed ? metrics.lip : 0;
  const Box face{0, static_cast<float>(down), static_cast<float>(width),
                 static_cast<float>(metrics.height - metrics.lip)};
  style::Color ink = control.pressed ? inks.face : inks.ink;
  if (pixels) {
    const Radii radii = radiiOf(control, face.height);
    // The cap and its drop, as one silhouette: the drop slid down in steps, so
    // a curved side has no notch where the two meet.
    const auto extruded = [&](const Box& top, const Radii& corners, int by) {
      Paths paths;
      for (int step = 0; step <= by; ++step) {
        Box moved = top;
        moved.y += static_cast<float>(step);
        paths.push_back(roundedBox(moved, corners));
      }
      return paths;
    };
    canvas.fill(extruded(face, radii, control.pressed ? 0 : metrics.lip),
                inks.edge);
    const Box inner = face.inset(line);
    const Radii innerRadii = shrunk(radii, line);
    if (control.pressed) {
      canvas.fill(roundedBox(inner, innerRadii), inks.face);
      canvas.fill(roundedBox(inner.inset(line), shrunk(innerRadii, line)),
                  inks.edge);
    } else {
      // A lip of one pixel is the edge alone, a heavier line under the cap.
      if (metrics.lip >= 2) {
        canvas.fill(extruded(inner, innerRadii, metrics.lip), inks.lip);
      }
      canvas.fill(roundedBox(inner, innerRadii), inks.face);
      if (isPad(control)) {
        // A pad is a surface, not a key: a groove runs round inside its edge.
        const Box surface = inner.inset(line);
        const Radii corners = shrunk(innerRadii, line);
        canvas.ring(roundedBox(surface, corners),
                    roundedBox(surface.inset(line), shrunk(corners, line)),
                    inks.lip);
      }
    }
  }

  float cx = face.midX();
  // A silhouette heavier on one side carries its label toward that side.
  const float toward = control.right ? -1.0f : 1.0f;
  if (control.shape == "bumper") cx += toward * face.height * 0.06f;
  if (control.shape == "trigger") cx += toward * face.height * 0.07f;
  const int capital = glyphCapital(control, metrics);
  float cy = face.midY();
  if (control.shape == "trigger" && face.height >= 12) {
    cy += std::max(0.0f, std::round(face.height * 0.05f));
  }
  if (pixels && !control.art.empty()) {
    drawArt(canvas, control.art, cx, cy, capital, ink);
  }
  drawing.labelInk = ink;
  drawing.labelX = cx;
  drawing.baseline = rounded(cy + static_cast<float>(capital) / 2);
  return drawing;
}

Bitmap drawGlyphArrows(const GlyphControl& control, const GlyphMetrics& metrics,
                       int width, style::Color ink) {
  Bitmap bitmap;
  bitmap.width = width;
  bitmap.height = metrics.height;
  bitmap.rgba.assign(static_cast<size_t>(width) * bitmap.height * 4, 0);
  const Canvas canvas{bitmap};
  const float size = static_cast<float>(arrowSize(metrics));
  const float reach = size * 0.32f;
  const float middle = static_cast<float>(metrics.height) / 2;
  const float after = static_cast<float>(width) - reach;
  const std::string& direction = control.direction;
  if (points(direction, "left")) canvas.fill(arrow("left", reach, middle, size), ink);
  if (points(direction, "right")) {
    canvas.fill(arrow("right", after, middle, size), ink);
  }
  // Up and down stand after the stick too, so no prompt is taller than a key.
  const float narrow = size * 0.86f;
  const float x = static_cast<float>(width) - narrow / 2;
  if (direction == "vertical") {
    const float apart = narrow * 0.52f;
    canvas.fill(arrow("up", x, middle - apart, narrow), ink);
    canvas.fill(arrow("down", x, middle + apart, narrow), ink);
  } else if (direction == "up" || direction == "down") {
    canvas.fill(arrow(direction, x, middle, narrow), ink);
  }
  return bitmap;
}

int glyphPlusSize(const GlyphMetrics& metrics) {
  return inStep(static_cast<float>(metrics.height) * 0.4f, metrics.line);
}

Bitmap drawGlyphPlus(const GlyphMetrics& metrics, style::Color ink) {
  const int size = glyphPlusSize(metrics);
  Bitmap bitmap;
  bitmap.width = size;
  bitmap.height = size;
  bitmap.rgba.assign(static_cast<size_t>(size) * size * 4, 0);
  const float extent = static_cast<float>(size);
  const float line = static_cast<float>(metrics.line);
  const float from = (extent - line) / 2;
  fillSmooth(bitmap,
             {rectangle(0, from, extent, line), rectangle(from, 0, line, extent)},
             false, ink);
  return bitmap;
}

}  // namespace bureau
