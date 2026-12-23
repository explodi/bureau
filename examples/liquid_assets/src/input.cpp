#include "input.h"

#define GLFW_INCLUDE_NONE
#include <GLFW/glfw3.h>  // raylib's own, which its window is made with

#include <algorithm>
#include <array>
#include <cctype>
#include <utility>
#include <vector>

namespace liquid {
namespace {

/** raylib's mouse buttons, in the order Bureau numbers them (bureau/input.h). */
constexpr std::array kButtons = {MOUSE_BUTTON_LEFT, MOUSE_BUTTON_MIDDLE, MOUSE_BUTTON_RIGHT,
                                 MOUSE_BUTTON_SIDE, MOUSE_BUTTON_EXTRA};

/** What the mouse's buttons did since the last frame, in order. raylib tells only how each
 * stands as a frame begins, and so misses a click that was over sooner, as a tap on a
 * trackpad can be. */
struct Click {
  int button;
  bool isDown;
};
std::vector<Click> clicks;
GLFWmousebuttonfun raylibsButtonCallback;

/** How far the wheel went since the last frame. raylib keeps the last of a frame's events,
 * and a trackpad sends several. */
Vector2 wheeled{};
GLFWscrollfun raylibsScrollCallback;

/** The points in one step of raylib's wheel: on a Mac it is ten of a trackpad's, and
 * elsewhere one notch of a mouse. */
#ifdef __APPLE__
constexpr float kWheelStep = 10;
#else
constexpr float kWheelStep = 60;
#endif

/** A key as Bureau knows it: where it sits, and what it does. */
struct Key {
  int key;
  const char* code;
  /** Null for a key that types, which the keyboard's layout names. */
  const char* name;
};

/** The keys that codeOf cannot name by a rule. */
constexpr Key kKeys[] = {
    {KEY_SPACE, "Space", " "},
    {KEY_ENTER, "Enter", "Enter"},
    {KEY_ESCAPE, "Escape", "Escape"},
    {KEY_TAB, "Tab", "Tab"},
    {KEY_BACKSPACE, "Backspace", "Backspace"},
    {KEY_INSERT, "Insert", "Insert"},
    {KEY_DELETE, "Delete", "Delete"},
    {KEY_LEFT, "ArrowLeft", "ArrowLeft"},
    {KEY_RIGHT, "ArrowRight", "ArrowRight"},
    {KEY_UP, "ArrowUp", "ArrowUp"},
    {KEY_DOWN, "ArrowDown", "ArrowDown"},
    {KEY_PAGE_UP, "PageUp", "PageUp"},
    {KEY_PAGE_DOWN, "PageDown", "PageDown"},
    {KEY_HOME, "Home", "Home"},
    {KEY_END, "End", "End"},
    {KEY_LEFT_SHIFT, "ShiftLeft", "Shift"},
    {KEY_RIGHT_SHIFT, "ShiftRight", "Shift"},
    {KEY_LEFT_CONTROL, "ControlLeft", "Control"},
    {KEY_RIGHT_CONTROL, "ControlRight", "Control"},
    {KEY_LEFT_ALT, "AltLeft", "Alt"},
    {KEY_RIGHT_ALT, "AltRight", "Alt"},
    {KEY_LEFT_SUPER, "MetaLeft", "Meta"},
    {KEY_RIGHT_SUPER, "MetaRight", "Meta"},
    {KEY_GRAVE, "Backquote", nullptr},
    {KEY_MINUS, "Minus", nullptr},
    {KEY_EQUAL, "Equal", nullptr},
    {KEY_LEFT_BRACKET, "BracketLeft", nullptr},
    {KEY_RIGHT_BRACKET, "BracketRight", nullptr},
    {KEY_BACKSLASH, "Backslash", nullptr},
    {KEY_SEMICOLON, "Semicolon", nullptr},
    {KEY_APOSTROPHE, "Quote", nullptr},
    {KEY_COMMA, "Comma", nullptr},
    {KEY_PERIOD, "Period", nullptr},
    {KEY_SLASH, "Slash", nullptr},
    {KEY_KP_DECIMAL, "NumpadDecimal", "."},
    {KEY_KP_DIVIDE, "NumpadDivide", "/"},
    {KEY_KP_MULTIPLY, "NumpadMultiply", "*"},
    {KEY_KP_SUBTRACT, "NumpadSubtract", "-"},
    {KEY_KP_ADD, "NumpadAdd", "+"},
    {KEY_KP_ENTER, "NumpadEnter", "Enter"},
    {KEY_KP_EQUAL, "NumpadEqual", "="},
};

const Key* find(int key) {
  for (const Key& known : kKeys) {
    if (known.key == key) return &known;
  }
  return nullptr;
}

/** Where a key sits on the keyboard; empty for one that Bureau has no use for. */
std::string codeOf(int key) {
  const char letter = static_cast<char>(key);  // raylib's are ASCII's
  if (key >= KEY_A && key <= KEY_Z) return std::string("Key") + letter;
  if (key >= KEY_ZERO && key <= KEY_NINE) return std::string("Digit") + letter;
  if (key >= KEY_F1 && key <= KEY_F12) return "F" + std::to_string(key - KEY_F1 + 1);
  if (key >= KEY_KP_0 && key <= KEY_KP_9) return "Numpad" + std::to_string(key - KEY_KP_0);
  const Key* known = find(key);
  return known ? known->code : "";
}

/**
 * What a key does, or the character it types. raylib tells the character by the
 * keyboard's layout, so Q is "a" on a French one, but without Shift: the characters a
 * text field takes come whole, from GetCharPressed. A key whose character is not ASCII
 * goes by its place, or Ctrl C would copy nothing on a Greek keyboard.
 */
std::string nameOf(int key, const std::string& code) {
  if (key >= KEY_F1 && key <= KEY_F12) return code;
  if (key >= KEY_KP_0 && key <= KEY_KP_9) return code.substr(code.size() - 1);
  if (const Key* known = find(key); known && known->name) return known->name;
  const char* typed = GetKeyName(key);
  if (typed && std::isprint(static_cast<unsigned char>(typed[0]))) return typed;
  return std::string(1, static_cast<char>(std::tolower(key)));
}

/** An event of Bureau's, with the modifiers that both kinds carry. */
template <typename Event>
Event eventNow() {
  const auto isHeld = [](int left, int right) { return IsKeyDown(left) || IsKeyDown(right); };
  Event event;
  event.shift = isHeld(KEY_LEFT_SHIFT, KEY_RIGHT_SHIFT);
  event.control = isHeld(KEY_LEFT_CONTROL, KEY_RIGHT_CONTROL);
  event.alt = isHeld(KEY_LEFT_ALT, KEY_RIGHT_ALT);
  event.meta = isHeld(KEY_LEFT_SUPER, KEY_RIGHT_SUPER);
  return event;
}

MouseCursor cursorOf(const bureau::Ui::Frame& frame, bool isOverBuilding) {
  if (frame.cursor == "text") return MOUSE_CURSOR_IBEAM;
  if (frame.cursor == "crosshair") return MOUSE_CURSOR_CROSSHAIR;
  if (frame.cursor == "move" || frame.cursor == "grab") return MOUSE_CURSOR_RESIZE_ALL;
  if (frame.cursor == "ew-resize") return MOUSE_CURSOR_RESIZE_EW;
  if (frame.cursor == "ns-resize") return MOUSE_CURSOR_RESIZE_NS;
  if (frame.cursor == "not-allowed") return MOUSE_CURSOR_NOT_ALLOWED;
  if (frame.pressable || isOverBuilding) return MOUSE_CURSOR_POINTING_HAND;
  return MOUSE_CURSOR_DEFAULT;
}

}  // namespace

Input::Input() {
  GLFWwindow* const window = glfwGetCurrentContext();
  raylibsButtonCallback = glfwSetMouseButtonCallback(
      window, [](GLFWwindow* window, int button, int action, int mods) {
        clicks.push_back({button, action == GLFW_PRESS});
        raylibsButtonCallback(window, button, action, mods);
      });
  raylibsScrollCallback =
      glfwSetScrollCallback(window, [](GLFWwindow* window, double x, double y) {
        wheeled.x += static_cast<float>(x);
        wheeled.y += static_cast<float>(y);
        raylibsScrollCallback(window, x, y);
      });
}

void Input::send(bureau::Ui& ui) {
  sendMouse(ui);
  sendKeys(ui);
  std::string typed;
  while (const int character = GetCharPressed()) {
    int size = 0;
    const char* bytes = CodepointToUTF8(character, &size);
    typed.append(bytes, size);
  }
  if (!typed.empty()) ui.typed(typed);
}

void Input::sendMouse(bureau::Ui& ui) {
  using Kind = bureau::PointerEvent::Kind;
  auto event = eventNow<bureau::PointerEvent>();
  const auto send = [&](Kind kind) {
    event.kind = kind;
    ui.pointer(event);
  };

  const Vector2 mouse = GetMousePosition();
  event.x = mouse.x;
  event.y = mouse.y;
  if (mouse.x != mouse_.x || mouse.y != mouse_.y) send(Kind::Move);
  if (wasInWindow_ && !IsCursorOnScreen()) send(Kind::Leave);
  mouse_ = mouse;
  wasInWindow_ = IsCursorOnScreen();

  const Vector2 wheel = std::exchange(wheeled, {});
  event.deltaX = -wheel.x * kWheelStep;
  event.deltaY = -wheel.y * kWheelStep;
  if (wheel.x != 0 || wheel.y != 0) send(Kind::Wheel);

  for (const Click& click : std::exchange(clicks, {})) {
    const auto button = std::find(kButtons.begin(), kButtons.end(), click.button);
    if (button == kButtons.end()) continue;
    event.button = static_cast<int>(button - kButtons.begin());
    send(click.isDown ? Kind::Down : Kind::Up);
  }
}

void Input::sendKeys(bureau::Ui& ui) {
  auto event = eventNow<bureau::KeyEvent>();
  for (int key = KEY_SPACE; key <= KEY_KB_MENU; ++key) {
    event.repeat = IsKeyPressedRepeat(key);
    event.down = IsKeyPressed(key) || event.repeat;
    if (!event.down && !IsKeyReleased(key)) continue;
    event.code = codeOf(key);
    if (event.code.empty()) continue;
    event.key = nameOf(key, event.code);
    if (event.down && event.key == "v" && (event.control || event.meta)) {
      // raylib reads the clipboard on this thread only, and Bureau asks on its own.
      const char* text = GetClipboardText();
      const std::lock_guard lock(mutex_);
      pasted_ = text ? text : "";
    }
    ui.key(event);
  }
}

std::string Input::pasted() {
  const std::lock_guard lock(mutex_);
  return pasted_;
}

void Input::showCursor(const bureau::Ui::Frame& frame, bool isOverBuilding) {
  const MouseCursor cursor = cursorOf(frame, isOverBuilding);
  // raylib makes a new cursor each time it is asked.
  if (cursor != cursor_) SetMouseCursor(cursor);
  cursor_ = cursor;
}

}  // namespace liquid
