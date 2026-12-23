#include "town.h"

#include <raymath.h>
#include <rlgl.h>

#include <algorithm>
#include <cmath>
#include <fstream>
#include <stdexcept>

namespace liquid {
namespace {

// One unit is about the length of a duck, y is up, and the camera sees x and z at 45 degrees.
// The places are where art/town.py builds things.
constexpr float kWaterLevel = -0.34f;
constexpr Vector3 kShopSide = {7.9f, kWaterLevel, -1.4f};  // where the basin's ducks wait
constexpr Vector3 kBasin = {10.18f, kWaterLevel, 1.41f};
constexpr float kBasinRadius = 2.45f;  // for the middle of a duck
constexpr float kDuckRoom = 0.9f;      // from the middle of one duck to the next
constexpr float kDuckSpeed = 6;        // the most that a duck in the basin moves in a second
constexpr Vector3 kChimney = {-5.2f, 5.1f, -4.0f};
constexpr float kChuteFoot = 0.31f;  // the height the works grows up from
constexpr Vector3 kStatue = {3.18f, 7.3f, -7.28f};  // on the tower's roof
constexpr Color kBackdrop = {238, 229, 210, 255};

// What the camera must show, in units across its view and up it from the middle of the town.
constexpr float kTownWidth = 36;
constexpr float kTownTop = 11.5f;  // with room for the name above the goose
constexpr float kTownBottom = -9.9f;
constexpr float kBarHeight = 64;  // points kept clear along the top, for the interface

/** The camera stands still. It shows more or less, so that the window holds the whole town. */
Camera3D camera() {
  const float width = static_cast<float>(GetScreenWidth());
  const float height = static_cast<float>(GetScreenHeight());
  const float clear = 1 - kBarHeight / height;
  const float view = std::max(kTownWidth * height / width, (kTownTop - kTownBottom) / clear);
  const float middle = (kTownTop + kTownBottom) / 2 + view * (1 - clear) / 2;

  constexpr float kPitch = 35 * DEG2RAD;
  const Vector3 toCamera = {std::cos(kPitch) * std::sqrt(0.5f), std::sin(kPitch),
                            std::cos(kPitch) * std::sqrt(0.5f)};
  const Vector3 target = {0, middle / std::cos(kPitch), 0};
  return {target + toCamera * 60, target, {0, 1, 0}, view, CAMERA_ORTHOGRAPHIC};
}

/** A height on the works, once it has `grown`. */
float raised(float height, float grown) { return kChuteFoot + (height - kChuteFoot) * grown; }

Model readModel(const std::string& path) {
  const Model model = LoadModel(path.c_str());
  if (model.meshCount == 0) throw std::runtime_error("The town has no model: " + path);
  return model;
}

/** The course of the ducks: canal.txt, which town.py writes, has a point on each line. */
std::vector<Vector3> readCourse(const std::string& path) {
  std::ifstream file(path);
  std::vector<Vector3> course;
  for (Vector3 point; file >> point.x >> point.y >> point.z;) course.push_back(point);
  if (course.size() < 2) throw std::runtime_error("The town has no canal: " + path);
  return course;
}

/** A place on the course, by how far along it is, from 0 to 1. */
Vector3 along(const std::vector<Vector3>& course, float way) {
  const float at = Clamp(way, 0, 1) * (course.size() - 1);
  const std::size_t i = std::min(static_cast<std::size_t>(at), course.size() - 2);
  return Vector3Lerp(course[i], course[i + 1], at - i);
}

/** The turn, in degrees, of something that looks from one place to another. */
float turnOf(Vector3 from, Vector3 to) {
  return std::atan2(from.z - to.z, to.x - from.x) * RAD2DEG;
}

}  // namespace

Town::Town(const std::string& assets)
    : town_(readModel(assets + "/town.glb")),
      water_(readModel(assets + "/water.glb")),
      duck_(readModel(assets + "/duck.glb")),
      puff_(readModel(assets + "/puff.glb")),
      gooseStatue_(readModel(assets + "/goose_statue.glb")),
      duckStatue_(readModel(assets + "/duck_statue.glb")),
      ripples_(LoadShader((assets + "/water.vs").c_str(), (assets + "/water.fs").c_str())),
      course_(readCourse(assets + "/canal.txt")) {
  // The town's light is in its texture. Smaller copies of it keep a small window calm.
  Texture2D& light = town_.materials[town_.meshMaterial[0]].maps[MATERIAL_MAP_DIFFUSE].texture;
  GenTextureMipmaps(&light);
  SetTextureFilter(light, TEXTURE_FILTER_TRILINEAR);
  Material& surface = water_.materials[water_.meshMaterial[0]];
  surface.shader = ripples_;
  surface.maps[MATERIAL_MAP_DIFFUSE].texture = light;
}

Town::~Town() {
  UnloadTexture(town_.materials[town_.meshMaterial[0]].maps[MATERIAL_MAP_DIFFUSE].texture);
  for (Model* model : {&town_, &water_, &duck_, &puff_, &gooseStatue_, &duckStatue_}) {
    UnloadModel(*model);
  }
  UnloadShader(ripples_);
}

void Town::draw(const Company& company, Place lit, double seconds) {
  const float clock = static_cast<float>(seconds);
  const float passed = Clamp(static_cast<float>(seconds - seconds_), 0, 0.1f);
  seconds_ = seconds;
  const bool isWorking = company.speed() > 0 && !company.isJammed() &&
                         company.ending() != Ending::Liquidated;
  smoke_ = Clamp(smoke_ + (isWorking ? passed : -passed), 0, 1);
  // A bigger works goes up in the second after it is paid for.
  grown_ = Lerp(grown_, 1 + 0.2f * company.works(), std::min(1.0f, 5 * passed));
  moveBasin(company.basin(), passed);

  ClearBackground(kBackdrop);
  BeginMode3D(camera());
  const Material material = town_.materials[town_.meshMaterial[0]];
  for (int i = 0; i < town_.meshCount; ++i) {
    DrawMesh(town_.meshes[i], material, placeOf(static_cast<Place>(i)));
  }
  if (lit != Place::None) {
    // Drawn once more over itself in one plain colour, which adds the same light to all of it.
    MaterialMap& paint = material.maps[MATERIAL_MAP_DIFFUSE];
    const MaterialMap before = paint;
    paint.texture.id = rlGetTextureIdDefault();
    paint.color = {255, 236, 190, 50};
    BeginBlendMode(BLEND_ADDITIVE);
    DrawMesh(town_.meshes[static_cast<int>(lit)], material, placeOf(lit));
    EndBlendMode();
    paint = before;
  }
  SetShaderValue(ripples_, GetShaderLocation(ripples_, "seconds"), &clock, SHADER_UNIFORM_FLOAT);
  DrawModel(water_, {}, 1, WHITE);
  drawCanal(company, clock);
  const bool isOurs = company.ending() == Ending::BoughtTheGoose;
  DrawModel(isOurs ? duckStatue_ : gooseStatue_, kStatue, 1, WHITE);
  drawSmoke(clock);
  EndMode3D();
}

/** Lets ducks in and out, and has those that wait drift to the shop without touching. */
void Town::moveBasin(int count, float seconds) {
  while (static_cast<int>(basin_.size()) > count) basin_.erase(basin_.begin());
  for (int more = count - static_cast<int>(basin_.size()); more > 0; --more) {
    const Vector3 at = along(course_, 1 - 0.02f * (more - 1));  // one behind the other
    basin_.push_back({at, turnOf(along(course_, 0.95f), at)});
  }
  std::vector<Vector3> wanted;
  for (const Duck& duck : basin_) wanted.push_back(Vector3Lerp(duck.at, kShopSide, seconds));
  for (int pass = 0; pass < 12; ++pass) {
    for (std::size_t i = 0; i < wanted.size(); ++i) {
      for (std::size_t j = 0; j < i; ++j) {
        const Vector3 apart = wanted[i] - wanted[j];
        const float overlap = std::max(0.0f, kDuckRoom - Vector3Length(apart));
        const Vector3 push = Vector3Normalize(apart) * (overlap / 2);
        wanted[i] += push;
        wanted[j] -= push;
      }
      wanted[i] = kBasin + Vector3ClampValue(wanted[i] - kBasin, 0, kBasinRadius);
    }
  }
  for (std::size_t i = 0; i < basin_.size(); ++i) {
    Duck& duck = basin_[i];
    duck.at = Vector3MoveTowards(duck.at, wanted[i], kDuckSpeed * seconds);
    duck.turn += 25 * seconds * std::sin(static_cast<float>(seconds_) * 0.5f + duck.at.x * 4);
  }
}

void Town::drawCanal(const Company& company, float clock) const {
  for (const float way : company.canal()) {
    Vector3 at = along(course_, way);
    if (at.y > kChuteFoot) at.y = raised(at.y, grown_);
    drawDuck(at, turnOf(along(course_, way - 0.015f), along(course_, way + 0.015f)), clock);
  }
  for (const Duck& duck : basin_) drawDuck(duck.at, duck.turn, clock);
}

/** A duck; once it is afloat it bobs and turns a little, over its shadow and some foam. */
void Town::drawDuck(Vector3 at, float turn, float clock) const {
  if (at.y < kWaterLevel + 0.02f) {
    const Vector3 flat = {1.18f, 0.02f, 0.92f};
    const Vector3 up = {0, 0.05f, 0};
    DrawModelEx(puff_, at + up + Vector3{0.3f, 0, -0.06f}, {0, 1, 0}, turn, flat, {20, 40, 90, 70});
    DrawModelEx(puff_, at + up, {0, 1, 0}, turn, flat, {255, 255, 255, 170});
    const float own = (at.x + at.z) * 0.6f;  // so that they do not bob as one
    at.y += 0.04f * std::sin(clock * 2.6f + own);
    turn += 7 * std::sin(clock * 1.7f + own * 2);
  }
  DrawModelEx(duck_, at, {0, 1, 0}, turn, {1, 1, 1}, WHITE);
}

/** Puffs that rise from the chimney, swell and shrink away; none while nothing is made. */
void Town::drawSmoke(float clock) const {
  constexpr int kPuffs = 4;
  for (int i = 0; i < kPuffs; ++i) {
    const float age = std::fmod(clock * 0.2f + static_cast<float>(i) / kPuffs, 1.0f);
    const float size = smoke_ * (0.55f + 1.2f * age) * std::min(1.0f, 4 * (1 - age));
    Vector3 at = kChimney + Vector3{1.8f * age * age, 3.2f * age, -1.2f * age * age};
    at.y += raised(kChimney.y, grown_) - kChimney.y;
    DrawModelEx(puff_, at, {0, 1, 0}, 80.0f * i + 40 * age, Vector3{1, 0.9f, 1} * size, WHITE);
  }
}

Matrix Town::placeOf(Place place) const {
  if (place != Place::Works) return town_.transform;
  const Matrix taller = MatrixMultiply(MatrixScale(1, grown_, 1),
                                       MatrixTranslate(0, raised(0, grown_), 0));
  return MatrixMultiply(town_.transform, taller);
}

Place Town::at(Vector2 point) const {
  const Ray ray = GetScreenToWorldRay(point, camera());
  Place nearest = Place::None;
  float distance = INFINITY;
  for (const Place place : {Place::Farm, Place::Works, Place::Shop, Place::Goose}) {
    const RayCollision hit =
        GetRayCollisionMesh(ray, town_.meshes[static_cast<int>(place)], placeOf(place));
    if (hit.hit && hit.distance < distance) {
      nearest = place;
      distance = hit.distance;
    }
  }
  return nearest;
}

Vector3 Town::labelOf(Place place) {
  switch (place) {
    case Place::Farm: return {-10.6f, 7.2f, 7.2f};
    case Place::Works: return {-8.2f, 6.4f, -3.0f};
    case Place::Shop: return {9.97f, 7.1f, -5.02f};
    case Place::Goose: return {3.18f, 11.0f, -7.28f};
    default: return {};
  }
}

std::array<double, 16> Town::projection() const {
  const Camera3D now = camera();
  const double up = now.fovy / 2;
  const double across = up * GetScreenWidth() / GetScreenHeight();
  const Matrix view = GetCameraMatrix(now);
  const Matrix lens =
      MatrixOrtho(-across, across, -up, up, rlGetCullDistanceNear(), rlGetCullDistanceFar());
  // OpenGL's depth goes from -1 to 1, and Bureau's from 0 to 1.
  const Matrix depth = MatrixMultiply(MatrixScale(1, 1, 0.5f), MatrixTranslate(0, 0, 0.5f));
  const float16 columns = MatrixToFloatV(MatrixMultiply(MatrixMultiply(view, lens), depth));
  std::array<double, 16> matrix;
  std::copy(std::begin(columns.v), std::end(columns.v), matrix.begin());
  return matrix;
}

}  // namespace liquid
