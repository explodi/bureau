#include "input_glyph.h"

#include <doctest/doctest.h>

#include <cstdlib>
#include <string>
#include <vector>

namespace {

using bureau::GlyphControl;
using bureau::GlyphInks;
using bureau::style::Color;

const GlyphInks kInks{Color{0, 0, 0, 255}, Color{255, 255, 255, 255},
                      Color{128, 128, 128, 255}, Color{0, 0, 0, 255}};

/** The heights InputGlyph's sizes ask for, on ordinary and HiDPI screens. */
const std::vector<int> kHeights{14, 15, 16, 18, 20, 28, 30, 32, 36, 40, 64};

Color pixelAt(const bureau::Bitmap& bitmap, int x, int y) {
  const auto* pixel = &bitmap.rgba[(static_cast<size_t>(y) * bitmap.width + x) * 4];
  return Color{pixel[0], pixel[1], pixel[2], pixel[3]};
}

GlyphControl shaped(const std::string& shape) {
  GlyphControl control;
  control.shape = shape;
  return control;
}

bureau::GlyphDrawing draw(const GlyphControl& control, int height) {
  const auto metrics = bureau::glyphMetrics(height, static_cast<float>(height));
  return bureau::drawGlyph(control, metrics, bureau::glyphWidth(control, metrics, 0),
                           kInks);
}

}  // namespace

TEST_CASE("a cap's label has even room above and below at every size") {
  for (const int height : kHeights) {
    CAPTURE(height);
    const auto metrics = bureau::glyphMetrics(height, static_cast<float>(height));
    const int room = height - metrics.lip - 2 * metrics.line;
    CHECK((room - metrics.capital) % 2 == 0);
    CHECK(metrics.capital >= 7);
    CHECK(metrics.capital < room);
  }
}

TEST_CASE("every shape fills its height and draws inside its own box") {
  for (const char* shape :
       {"key", "space", "round", "pill", "bumper", "trigger", "paddle", "stick",
        "dpad", "trackpad", "dish", "touchpad", "mouse"}) {
    for (const int height : kHeights) {
      CAPTURE(shape);
      CAPTURE(height);
      const auto drawing = draw(shaped(shape), height);
      REQUIRE(drawing.bitmap.height == height);
      bool top = false;
      bool bottom = false;
      for (int x = 0; x < drawing.bitmap.width; ++x) {
        top = top || pixelAt(drawing.bitmap, x, 0).a > 0;
        bottom = bottom || pixelAt(drawing.bitmap, x, height - 1).a > 0;
      }
      CHECK(top);
      CHECK(bottom);
    }
  }
}

TEST_CASE("a right-hand bumper, trigger and paddle mirror the left-hand one") {
  for (const char* shape : {"bumper", "trigger", "paddle"}) {
    CAPTURE(shape);
    GlyphControl right = shaped(shape);
    right.right = true;
    const auto a = draw(shaped(shape), 32).bitmap;
    const auto b = draw(right, 32).bitmap;
    REQUIRE(a.width == b.width);
    int apart = 0;
    for (int y = 0; y < a.height; ++y) {
      for (int x = 0; x < a.width; ++x) {
        const int left = pixelAt(a, x, y).a;
        const int other = pixelAt(b, a.width - 1 - x, y).a;
        if (std::abs(left - other) > 2) ++apart;
      }
    }
    CHECK(apart == 0);
  }
}

TEST_CASE("a round button is as wide as it is tall, its lip aside") {
  for (const int height : kHeights) {
    const auto metrics = bureau::glyphMetrics(height, static_cast<float>(height));
    CHECK(bureau::glyphWidth(shaped("round"), metrics, 0) == height - metrics.lip);
  }
}

TEST_CASE("a D-pad lights the arm it is asked for alone") {
  GlyphControl control = shaped("dpad");
  control.direction = "right";
  const auto bitmap = draw(control, 14).bitmap;
  CHECK(pixelAt(bitmap, 11, 6) == kInks.face);
  CHECK(pixelAt(bitmap, 2, 6) == kInks.lip);
}

TEST_CASE("a stick leans the way it is pushed and goes dark when clicked") {
  GlyphControl control = shaped("stick");
  const auto metrics = bureau::glyphMetrics(32, 32);
  const float rest = draw(control, 32).labelX;
  CHECK(rest == doctest::Approx(16));
  control.direction = "right";
  CHECK(draw(control, 32).labelX > rest);
  // The arrowhead beside it takes room of its own.
  CHECK(bureau::glyphWidth(control, metrics, 0) > 32);
  control.direction.clear();
  control.pressed = true;
  CHECK(draw(control, 32).labelInk == kInks.face);
}

TEST_CASE("asking only for the label's place draws no pixels and agrees") {
  const auto metrics = bureau::glyphMetrics(20, 20);
  const GlyphControl control = shaped("trigger");
  const auto drawn = bureau::drawGlyph(control, metrics, 24, kInks);
  const auto placed = bureau::drawGlyph(control, metrics, 24, kInks, false);
  CHECK(placed.bitmap.rgba.empty());
  CHECK(placed.labelX == drawn.labelX);
  CHECK(placed.baseline == drawn.baseline);
}
