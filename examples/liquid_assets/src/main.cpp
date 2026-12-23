// Liquid Assets, a small company game with its interface in TSX: the window, the loop, and
// Bureau. This is the file to copy from; docs/integrating.md in Bureau says why each part
// is there.
#include <raylib.h>
#include <rlgl.h>

#include <algorithm>
#include <cstdint>
#include <fstream>
#include <iterator>
#include <memory>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "bridge.h"
#include "bureau/backends/opengl.h"
#include "bureau/bridge.h"
#include "bureau/ui.h"
#include "company.h"
#include "input.h"
#include "town.h"

namespace {

namespace jsi = facebook::jsi;
using liquid::Place;

/** The window. What draws in it is made after it, and so is gone before it closes. */
struct Window {
  Window() {
    SetConfigFlags(FLAG_WINDOW_RESIZABLE | FLAG_WINDOW_HIGHDPI | FLAG_MSAA_4X_HINT |
                   FLAG_VSYNC_HINT);
    // At its smallest, then as large as the screen has room for. raylib centres a window by
    // unsigned sums, which put one larger than the screen so far off it that macOS stops
    // the game.
    InitWindow(kLeastWidth, kLeastHeight, "Liquid Assets");
    if (!IsWindowReady()) return;
    SetExitKey(KEY_NULL);  // Escape closes a window of the interface, not the game
    // The smallest it may be, in points on a Mac and in pixels elsewhere.
#ifdef __APPLE__
    const float unit = 1;
#else
    const float unit = GetWindowScaleDPI().x;
#endif
    SetWindowMinSize(static_cast<int>(kLeastWidth * unit),
                     static_cast<int>(kLeastHeight * unit));
    fitScreen(unit);
  }
  ~Window() {
    if (IsWindowReady()) CloseWindow();
  }

 private:
  static constexpr int kWidth = 1280;
  static constexpr int kHeight = 720;
  static constexpr int kLeastWidth = 720;
  static constexpr int kLeastHeight = 450;

  /** Sizes the window and centres it. A laptop's screen at 150% has no room for all of it
   * and its title bar, and gets a smaller one. */
  static void fitScreen(float unit) {
    const int monitor = GetCurrentMonitor();
    const auto across = static_cast<float>(GetMonitorWidth(monitor));
    const auto down = static_cast<float>(GetMonitorHeight(monitor));
    const float room = 0.88f * std::min(across / (kWidth * unit), down / (kHeight * unit));
    if (room <= 0) return;
    const float share = std::min(room, 1.0f);
    const float width = kWidth * unit * share;
    const float height = kHeight * unit * share;
    SetWindowSize(static_cast<int>(width), static_cast<int>(height));
    const Vector2 corner = GetMonitorPosition(monitor);
    SetWindowPosition(static_cast<int>(corner.x + (across - width) / 2),
                      static_cast<int>(corner.y + (down - height) / 2));
  }
};

std::optional<std::string> readFile(const std::string& path) {
  std::ifstream file(path, std::ios::binary);
  if (!file) return std::nullopt;
  return std::string{std::istreambuf_iterator<char>{file}, {}};
}

/** The interface's bytecode and its looks, which ui/dev.ts or build.ts wrote. */
std::vector<std::uint8_t> readBundle() {
  const std::string bytes = readFile("ui/bundle.hbc").value_or("");
  return {bytes.begin(), bytes.end()};
}
std::string readLooks() { return readFile("tokens.json").value_or(""); }

}  // namespace

int main() {
  SetTraceLogLevel(LOG_WARNING);
  // The game's files lie beside its program, so it can be copied anywhere whole.
  ChangeDirectory(GetApplicationDirectory());

  const Window window;
  if (!IsWindowReady()) return 1;  // raylib has said why, where there is a console
  liquid::Company company(static_cast<std::uint32_t>(GetRandomValue(1, 1'000'000)));
  liquid::Town town("assets");
  liquid::Bridge bridge(company);
  liquid::Input input;
  Place lit = Place::None;  // the building under the pointer

  bureau::Ui* liveUi = nullptr;
  bureau::Ui::Options options;
  options.bytecode = readBundle();
  options.tokens = readLooks();
  options.readAsset = [](const std::string& path) { return readFile("assets" + path); };
  options.debugBundle = "ui/bundle.hbc";
  options.width = static_cast<float>(GetScreenWidth());
  options.height = static_cast<float>(GetScreenHeight());
  options.scale = GetWindowScaleDPI().x;

  // These run on the interface's thread, so what they have to say to the game waits for
  // its loop (src/bridge.h).
  options.install = [&](jsi::Runtime& js, jsi::Object& native) {
    bridge.install(js, native);
    // For the edits that need the whole interface to start over (ui/dev.ts).
    bureau::bridge::define(js, native, "reloadUi",
                           [&](jsi::Runtime&, const jsi::Value&, const jsi::Value*, size_t) {
                             liveUi->reload(readBundle(), readLooks());
                             return jsi::Value::undefined();
                           });
  };
  options.uninstall = [&](jsi::Runtime&) { bridge.uninstall(); };
  // What the mouse does where it misses the interface (setSurface in ui/main.tsx).
  options.surfacePointer = [&](const std::string& kind, const bureau::PointerEvent& event) {
    const Vector2 point{event.x, event.y};
    if (kind == "move") bridge.order([&, point] { lit = town.at(point); });
    if (kind == "leave") bridge.order([&] { lit = Place::None; });
    if (kind == "up" && event.button == 0) {
      bridge.order([&, point] {
        if (const Place place = town.at(point); place != Place::None) bridge.open(place);
      });
    }
  };
  // A player's game on Windows has no console for it.
  options.onError = [](const std::string& message) {
    std::ofstream("errors.txt", std::ios::app) << message << '\n';
  };
  options.readClipboard = [&] { return input.pasted(); };
  options.writeClipboard = [&](const std::string& text) {
    bridge.order([text] { SetClipboardText(text.c_str()); });
  };

  bureau::Ui ui(std::move(options));
  liveUi = &ui;
  ui.start();
  bureau::OpenGlBackend backend(rlGetProcAddress);
  std::shared_ptr<const bureau::DisplayList> list;

  while (!WindowShouldClose()) {
    if (IsWindowResized()) {
      ui.resize(static_cast<float>(GetScreenWidth()), static_cast<float>(GetScreenHeight()),
                GetWindowScaleDPI().x);
    }
    input.send(ui);
    bridge.takeOrders();
    // A loop that stood still, as while the window is dragged, plays no more than this.
    company.advance(std::min(GetFrameTime(), 0.1f));
    bridge.tell(ui);
    ui.setProjection(town.projection());  // for the labels that stand in the town

    bureau::Ui::Frame frame = ui.takeFrame();
    backend.upload(frame.uploads);
    if (frame.list) list = std::move(frame.list);
    input.showCursor(frame, lit != Place::None);

    BeginDrawing();
    town.draw(company, lit, GetTime());
    rlDrawRenderBatchActive();  // what raylib still holds back goes under the interface
    if (list) backend.draw(*list, GetRenderWidth(), GetRenderHeight());
    EndDrawing();
    ui.refresh(GetTime() * 1000);
  }
}
