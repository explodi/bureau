// The game live_reload.test.ts edits as it runs: the guide's (docs/integrating.md,
// "Edit it while the game runs") with no window and no renderer. It presses the
// button once, prints what the label says whenever that changes, and ends when its
// input does, so that no test, however it ends, leaves a game behind.
#include <jsi/jsi.h>

#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <iterator>
#include <string>
#include <thread>
#include <vector>

#include "bureau/bridge.h"
#include "bureau/ui.h"
#include "view/view.h"

namespace {

namespace jsi = facebook::jsi;
using Clock = std::chrono::steady_clock;

std::string readText(const std::string& path) {
  std::ifstream file(path, std::ios::binary);
  return {std::istreambuf_iterator<char>{file}, {}};
}

std::vector<std::uint8_t> readBytes(const std::string& path) {
  const std::string text = readText(path);
  return {text.begin(), text.end()};
}

/** What the label on screen says; empty before there is one. */
std::string readLabel(bureau::Ui& ui) {
  std::string said;
  ui.invoke([&](jsi::Runtime&) {
    const auto rect = ui.view().measure(ui.view().find("label"));
    if (!rect) return;
    const auto hit = ui.view().probe(rect->x + rect->width / 2,
                                     rect->y + rect->height / 2);
    if (!hit.empty()) said = hit[0].value("text", "");
  });
  return said;
}

void press(bureau::Ui& ui) {
  ui.invoke([&](jsi::Runtime&) { ui.view().press(ui.view().find("press")); });
}

}  // namespace

int main() {
  bureau::Ui* liveUi = nullptr;
  bureau::Ui::Options options;
  options.bytecode = readBytes("build/ui/bundle.hbc");
  options.tokens = readText("ui/tokens.json");
  options.readAsset = [](const std::string& path) {
    return readText(BUREAU_ASSETS_DIR + path);
  };
  options.width = 640;
  options.height = 400;
  options.debugBundle = "build/ui/bundle.hbc";
  options.install = [&](jsi::Runtime& js, jsi::Object& native) {
    bureau::bridge::define(js, native, "reloadUi",
                           [&](jsi::Runtime&, const jsi::Value&, const jsi::Value*,
                               size_t) {
                             liveUi->reload(readBytes("build/ui/bundle.hbc"),
                                            readText("ui/tokens.json"));
                             return jsi::Value::undefined();
                           });
  };
  bureau::Ui ui(std::move(options));
  liveUi = &ui;
  ui.start();

  std::atomic<bool> playing{true};
  std::thread input([&] {
    while (std::getchar() != EOF) {
    }
    playing = false;
  });
  std::string label;
  bool hasPressed = false;
  const auto started = Clock::now();
  while (playing) {
    ui.takeFrame();
    const std::chrono::duration<double, std::milli> now = Clock::now() - started;
    ui.refresh(now.count());
    const std::string said = readLabel(ui);
    if (!said.empty() && said != label) {
      label = said;
      std::printf("on screen: %s\n", label.c_str());
      std::fflush(stdout);
    }
    if (!label.empty() && !hasPressed) {
      press(ui);
      hasPressed = true;
    }
    std::this_thread::sleep_for(std::chrono::milliseconds(8));
  }
  input.join();
  ui.stop();
}
