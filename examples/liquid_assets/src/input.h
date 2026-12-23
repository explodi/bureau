// The mouse and the keyboard, from raylib to Bureau, and the cursor on the way back.
#pragma once

#include <raylib.h>

#include <mutex>
#include <string>

#include "bureau/ui.h"

namespace liquid {

class Input {
 public:
  /** The window must be open. */
  Input();
  /** Sends the interface what happened since the last frame. */
  void send(bureau::Ui& ui);
  /** The cursor the interface asks for, or a hand over a building. */
  void showCursor(const bureau::Ui::Frame& frame, bool isOverBuilding);
  /** What a paste puts in, from any thread. */
  std::string pasted();

 private:
  void sendMouse(bureau::Ui& ui);
  void sendKeys(bureau::Ui& ui);

  Vector2 mouse_ = {-1, -1};
  bool wasInWindow_ = false;
  MouseCursor cursor_ = MOUSE_CURSOR_DEFAULT;
  std::mutex mutex_;  // guards pasted_
  std::string pasted_;
};

}  // namespace liquid
