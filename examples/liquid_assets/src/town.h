// The town: its models (art/town.py makes them in Blender), the canal's water, and which
// building the pointer is on. Everything here is raylib; nothing here knows of Bureau.
#pragma once

#include <raylib.h>

#include <array>
#include <string>
#include <vector>

#include "company.h"

namespace liquid {

/** The buildings, in the order of their meshes in town.glb. None is the land. */
enum class Place { None, Farm, Works, Shop, Goose };

class Town {
 public:
  /** Loads the models from `assets`, once the window is open. */
  explicit Town(const std::string& assets);
  ~Town();
  Town(const Town&) = delete;
  Town& operator=(const Town&) = delete;

  /** Draws the town as the company has it `seconds` into the game, with `lit` picked out:
   * the building under the pointer. Call it between BeginDrawing and EndDrawing. */
  void draw(const Company& company, Place lit, double seconds);

  /** The building at a point of the window, in points. */
  Place at(Vector2 point) const;
  /** Where a building's name stands, above its roof. */
  static Vector3 labelOf(Place place);
  /** The camera's view and projection as one column-major matrix, for bureau::Ui. */
  std::array<double, 16> projection() const;

 private:
  /** A duck in the basin: where it floats and which way it looks, in degrees. */
  struct Duck {
    Vector3 at;
    float turn;
  };

  void moveBasin(int count, float seconds);
  void drawDuck(Vector3 at, float turn, float clock) const;
  void drawCanal(const Company& company, float clock) const;
  void drawSmoke(float clock) const;
  /** Where a building's mesh stands: as it was modelled, but for a works that has grown. */
  Matrix placeOf(Place place) const;

  Model town_;
  Model water_;
  Model duck_;
  Model puff_;
  Model gooseStatue_;
  Model duckStatue_;
  Shader ripples_;
  std::vector<Vector3> course_;  // the ducks' way, from the chute to the basin
  std::vector<Duck> basin_;      // the first to come first
  float smoke_ = 0;              // how much the chimney gives, 0 to 1
  float grown_ = 1;              // how tall the works is, against the shed it began as
  double seconds_ = 0;           // at the last frame
};

}  // namespace liquid
