// What the view's files share and nothing outside them needs: each node's
// place after layout, its live state, and readers for its props.
#pragma once

#include <optional>
#include <string>
#include <string_view>

#include "input_glyph.h"
#include "plot.h"
#include "view.h"
#include "streets.h"

namespace bureau {

using Json = nlohmann::json;

inline constexpr std::string_view kBox = "bureau-box";
inline constexpr std::string_view kText = "bureau-text";
inline constexpr std::string_view kImage = "bureau-image";
inline constexpr std::string_view kScroll = "bureau-scroll";
inline constexpr std::string_view kField = "bureau-field";
inline constexpr std::string_view kPlot = "bureau-plot";
inline constexpr std::string_view kGlyph = "bureau-glyph";
inline constexpr std::string_view kLayer = "bureau-layer";
inline constexpr std::string_view kTextLeaf = "#text";

struct View::GlyphRow {
  struct Item {
    GlyphControl control;
    text::Paragraph label;
    /** Its own inks by role, over the row's; null for none. */
    const Json* inks = nullptr;
    /** From the row's left, in device pixels. */
    int x = 0;
    int width = 0;
  };
  GlyphMetrics metrics;
  std::vector<Item> items;
  std::vector<int> plusses;
  int width = 0;
};

struct View::Place {
  /** The border box, in UI pixels from the viewport's corner. */
  UiRect rect;
  /** What the node is drawn and hit inside: its ancestors' overflow. */
  UiRect clip;
  bool clipped = false;
  /** Where layout put the border box in its parent's, in UI pixels: what
   * a glide follows, which no scroll and no move of the parent changes. */
  float inParentX = 0;
  float inParentY = 0;
  /** UI pixels on the screen per pixel the node lays out in: below 1 inside
   * a box that scales what it holds down (`scaleBelow`). */
  float scale = 1;
  /** A box's content, from its padding box's corner, unscrolled, in its
   * own pixels: what a Scroll scrolls through, and what overflows a box. */
  float contentWidth = 0;
  float contentHeight = 0;
  bool barVertical = false;
  bool barHorizontal = false;
  /** A Text's lines, or a Box's loose text's. */
  text::Paragraph paragraph;
  std::vector<int> spanNodes;
  /** The paragraph's inline boxes, in span order. */
  std::vector<int> atomNodes;
  /** One laid-out street name can repeat along several visible stretches. */
  std::vector<labels::StreetPlacement> streetPlacements;
  /** Cached glyph controls at `glyphRowScale`, reused across repaints. */
  mutable std::optional<GlyphRow> glyphRow;
  mutable float glyphRowScale = 0;
  /** Cached plot hash and overlays, invalidated whenever layout rebuilds places. */
  struct PlotCache {
    size_t commandsHash = 0;
    PlotOverlays overlays;
  };
  mutable std::optional<PlotCache> plotCache;
};

struct View::LayoutBox {
  int id = 0;
  float left = 0;
  float top = 0;
  float width = 0;
  float height = 0;
  float marginLeft = 0;
  float marginTop = 0;
  float marginRight = 0;
  float marginBottom = 0;
  float paddingLeft = 0;
  float paddingTop = 0;
  float paddingRight = 0;
  float paddingBottom = 0;
  bool isScroll = false;
  bool scrollsX = false;
  bool overflowHidden = false;
  bool scrollHeader = false;
  bool isTextLeaf = false;
  bool sticky = false;
  std::optional<float> stickyLeft;
  std::optional<float> stickyRight;
  std::optional<float> stickyTop;
  std::optional<float> stickyBottom;
  bool hasScaleBelow = false;
  float scaleFactor = 1;
  std::vector<int> textRun;
  struct AtomChild {
    int boxIndex = 0;
    float x = 0;
    float y = 0;
  };
  std::vector<AtomChild> atoms;
  std::vector<int> children;
};

struct View::LayoutLayer {
  int boxIndex = 0;
  int target = 0;
  bool pinned = false;
  bool absolute = false;
  bool cover = false;
  float offsetX = 0;
  float offsetY = 0;
};

struct View::PlacementSpace {
  UiRect clip;
  bool clipped = false;
  UiRect scrollport;
  UiRect containing;
  /** UI pixels on the screen per pixel what it holds lays out in. */
  float scale = 1;
};

struct View::LayoutSnapshot {
  UiRect screen;
  UiRect window;
  std::vector<LayoutBox> boxes;
  std::vector<int> pageRoots;
  std::vector<LayoutLayer> layers;
  void clear() {
    boxes.clear();
    pageRoots.clear();
    layers.clear();
  }
};

struct View::Live {
  float scrollX = 0;
  float scrollY = 0;
  /** The pointer, Enter or Space holds it down. */
  bool held = false;
  /** A Scroll's bar shown at the last layout, for `auto`. */
  bool wantsBarVertical = false;
  bool wantsBarHorizontal = false;
  /** The last offset React set, so a new one is applied once. */
  std::string offsetSet;
  std::string animation;
  double animationStartMs = -1;
  /** Stopped or paused under the pointer or focus (whileHovered): paused,
   * how far it had run. */
  bool animationHeld = false;
  std::optional<double> animationPausedMs;
  /** A gliding box (`glideMs`): its place in its parent at the last paint,
   * and the offset it set off from when that place last changed, which
   * eases out to nothing. */
  bool glidePlaced = false;
  float glideRestX = 0;
  float glideRestY = 0;
  float glideFromX = 0;
  float glideFromY = 0;
  double glideStartMs = 0;
  std::string count;
  double countStartMs = -1;
  /** A field's caret, in bytes of its value. */
  size_t caret = std::string::npos;
  size_t selectionStart = std::string::npos;
  std::uint64_t editSequence = 0;
  std::uint64_t acknowledgedEdit = 0;
  std::string editedValue;
  /** The committed value when the latest edit arrived, and the edit before
   * it: a commit that is neither answers the latest edit with other text. */
  std::string valueAtEdit;
  std::string previousEditedValue;
  /** The value the field's last edit produced, by any input path. */
  std::string typedValue;
};

inline const Json* prop(const Node& node, const char* key) {
  const auto found = node.props.find(key);
  return found == node.props.end() || found->is_null() ? nullptr : &*found;
}

inline bool flag(const Node& node, const char* key) {
  const Json* value = prop(node, key);
  return value != nullptr && value->is_boolean() && value->get<bool>();
}

inline float number(const Node& node, const char* key, float otherwise) {
  const Json* value = prop(node, key);
  return value != nullptr && value->is_number() ? value->get<float>()
                                                : otherwise;
}

inline std::string textProp(const Node& node, const char* key) {
  const Json* value = prop(node, key);
  return value != nullptr && value->is_string() ? value->get<std::string>()
                                                : std::string();
}

inline bool isSticky(const Node& node) {
  return textProp(node, "position") == "sticky";
}

inline bool isStackingContext(const Node& node) {
  return isSticky(node) || number(node, "opacity", 1) < 1;
}

inline bool has(const Node& node, const char* key) {
  return prop(node, key) != nullptr;
}

UiRect intersect(const UiRect& a, const UiRect& b);

/** A rectangle on the screen in the pixels of a node drawn at `scale`: what
 * its scroll offsets, content and painting are measured in. */
inline UiRect inOwnPixels(const UiRect& rect, float scale) {
  return {rect.x / scale, rect.y / scale, rect.width / scale,
          rect.height / scale};
}

}  // namespace bureau
