// Plays Liquid Assets from a script. The game's main.cpp and input.cpp are built with the
// raylib functions that look at the mouse, the keyboard, the clock and the window renamed
// to the Driven… ones here (CMakeLists.txt), and are otherwise as they stand.
//
// The window is hidden, and whoever is at the machine keeps their mouse, keys and
// clipboard. A command is a line on the standard input:
//
//   move X Y [SECONDS]   the pointer, in points; it glides there if that takes any time
//   press | release      the primary button; "press right" for the secondary
//   wheel DY             steps of the wheel, up being more than 0
//   type TEXT            a character to a frame
//   key NAME             Enter, Escape, ArrowLeft, a, … and with modifiers Shift+Tab
//   resize W H           the window, in points
//   pointer on | off     draws the pointer, which is otherwise in no picture
//   show                 the window itself
//   wait SECONDS
//   pace SHARE           the game's clock from here on: at 0.5 a day of it takes twice as long
//   shot PATH.png        the next frame, in pixels
//   film PATH.mp4        every frame from the next one on
//   film stop
//   mark NAME            nothing: its answer says which frame comes next
//   quit                 as does the end of the input, once all before it is done
//
// A PATH starts from the folder the game was started in: with ui/dev.ts, the example's.
//
// Each takes effect just before a frame is drawn, one to a frame, and answers then with a
// line: that frame's number in the film ("-" with none running), and the command. The first
// line of all is "ready W H SCALE", and a command that cannot be done answers "error …".
//
// A film has 60 frames a second, and so does the clock that the game is given: frame N
// shows the game N/60 seconds after "film", or its "pace" of that. The film's clock is held to the real one, which the
// interface's own timers go by. Where a frame came too late the one before it is shown
// again in its place, and "film stop" answers how many were.
#include "capture.h"

#define GLFW_INCLUDE_NONE
#include <GLFW/glfw3.h>
#include <raylib.h>
#include <rlgl.h>

#include <algorithm>
#include <cctype>
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <deque>
#include <filesystem>
#include <future>
#include <memory>
#include <mutex>
#include <optional>
#include <set>
#include <sstream>
#include <string>
#include <thread>
#include <utility>
#include <vector>

#ifdef _WIN32
#include <io.h>
#else
#include <unistd.h>
#endif

namespace {

/** Where the program was started, before the game goes to its own folder. */
const std::filesystem::path kStartedIn = std::filesystem::current_path();

void say(const std::string& line) {
  std::printf("%s\n", line.c_str());
  std::fflush(stdout);
}

/** The lines of the standard input, read as they come. */
class Script {
 public:
  // Nothing can wake a thread that waits for input, so it is left to end with the program.
  Script() { std::thread([this] { read(); }).detach(); }

  std::optional<std::string> next() {
    const std::lock_guard lock(mutex_);
    if (lines_.empty()) return std::nullopt;
    std::string line = std::move(lines_.front());
    lines_.pop_front();
    return line;
  }
  bool hasEnded() {
    const std::lock_guard lock(mutex_);
    return hasEnded_ && lines_.empty();
  }

 private:
  void read() {
    std::string line;
    char byte = 0;
    // Not by stdio, whose lock the program would wait for as it exits.
    while (::read(0, &byte, 1) == 1) {
      if (byte == '\n') add(std::exchange(line, {}));
      else if (byte != '\r') line += byte;
    }
    if (!line.empty()) add(line);
    const std::lock_guard lock(mutex_);
    hasEnded_ = true;
  }
  void add(std::string line) {
    const std::lock_guard lock(mutex_);
    lines_.push_back(std::move(line));
  }

  std::mutex mutex_;
  std::deque<std::string> lines_;
  bool hasEnded_ = false;
};

/** A pointer's picture, a point to a character, and the point of it that points. */
struct Pointer {
  std::vector<const char*> rows;
  int x, y;
};

const Pointer kArrow = {{
    "X", "XX", "XoX", "XooX", "XoooX", "XooooX", "XoooooX", "XooooooX", "XoooooooX",
    "XooooooooX", "XoooooooooX", "XooooooXXXXX", "XoooXooX", "XooXXooX", "XoX  XooX",
    "XX   XooX", "X     XooX", "      XooX", "       XX"}, 0, 0};
const Pointer kHand = {{
    "     XX", "    XooX", "    XooX", "    XooX", "    XooX", "    XooXXX",
    "    XooXooXXX", "    XooXooXooXX", "    XooXooXooXoX", "XXX XooXooXooXooX",
    "XooXXooooooooXooX", "XoooXoooooooooooX", " XooXoooooooooooX", "  XoXoooooooooooX",
    "  XoooooooooooooX", "   XooooooooooooX", "   XoooooooooooX", "    XooooooooooX",
    "    XooooooooooX", "     XooooooooX", "     XooooooooX", "     XXXXXXXXXX"}, 5, 0};
const Pointer kBeam = {{
    "XXXoXXX", "XooXooX", "XXXoXXX", "  XoX", "  XoX", "  XoX", "  XoX", "  XoX", "  XoX",
    "  XoX", "  XoX", "  XoX", "  XoX", "XXXoXXX", "XooXooX", "XXXoXXX"}, 3, 8};

/** The keys a script may name; the others are the characters they type. */
const std::pair<const char*, int> kNames[] = {
    {"Enter", KEY_ENTER}, {"Escape", KEY_ESCAPE}, {"Tab", KEY_TAB}, {"Space", KEY_SPACE},
    {"Backspace", KEY_BACKSPACE}, {"Delete", KEY_DELETE}, {"Home", KEY_HOME},
    {"End", KEY_END}, {"PageUp", KEY_PAGE_UP}, {"PageDown", KEY_PAGE_DOWN},
    {"ArrowLeft", KEY_LEFT}, {"ArrowRight", KEY_RIGHT}, {"ArrowUp", KEY_UP},
    {"ArrowDown", KEY_DOWN}, {"Shift", KEY_LEFT_SHIFT}, {"Control", KEY_LEFT_CONTROL},
    {"Alt", KEY_LEFT_ALT}, {"Meta", KEY_LEFT_SUPER}};

/** raylib's key by a script's name for it, or 0. */
int keyOf(const std::string& name) {
  for (const auto& [known, key] : kNames) {
    if (name == known) return key;
  }
  // raylib's keys that type are ASCII's characters, with capital letters.
  return name.size() == 1 && name[0] > ' ' && name[0] <= '~' ? std::toupper(name[0]) : 0;
}

/** What the script has done to the mouse and the keyboard, as the game's frame sees it. */
struct Hands {
  Vector2 mouse{-1, -1};
  bool isInWindow = false;
  /** The game's own, which GLFW would call for a button and for the wheel. */
  GLFWmousebuttonfun onButton = nullptr;
  GLFWscrollfun onScroll = nullptr;
  std::set<int> keysDown, keysPressed, keysReleased;
  std::deque<int> characters;
  std::string clipboard;
  int cursor = MOUSE_CURSOR_DEFAULT;
};

/** The pointer on its way. */
struct Glide {
  Vector2 from, to;
  double start, seconds;
};

struct Driver {
  Script script;
  Hands hands;
  Reader reader;
  std::unique_ptr<Film> film;
  double now = 0;
  /** The game's clock, and how much of a second it goes on in one. */
  double gameTime = 0;
  double pace = 1;
  double frameTime = 1.0 / kRate;
  double filmStart = 0;
  double waitsUntil = 0;
  std::optional<Glide> glide;
  std::deque<int> typing;
  /** Commands done, to be answered once their frame is drawn and so has its number. */
  std::vector<std::string> done;
  /** The picture asked for: its path until it is drawn, and its command. */
  std::string shot, shotCommand;
  std::future<bool> shotWritten;
  bool drawsPointer = false;
  bool isReady = false;
  bool hasQuit = false;

  /** Whether the script has run out, and all it asked for is done. */
  bool isOver() {
    const bool isBusy = glide || !typing.empty() || now < waitsUntil || !shot.empty() ||
                        shotWritten.valid();
    return hasQuit || (script.hasEnded() && !isBusy);
  }

  /** Before each frame but the first: lets go of what lasted a frame, goes on with what
   * takes longer, and otherwise does the next command. */
  void step() {
    hands.characters.clear();
    hands.keysReleased = std::exchange(hands.keysDown, {});
    hands.keysPressed.clear();
    if (glide) {
      const double done = std::min(1.0, (now - glide->start) / glide->seconds);
      const float eased = static_cast<float>(done * done * (3 - 2 * done));
      hands.mouse = {std::lerp(glide->from.x, glide->to.x, eased),
                     std::lerp(glide->from.y, glide->to.y, eased)};
      if (done == 1) glide.reset();
      return;
    }
    if (!typing.empty()) return type();
    if (shotWritten.valid()) {
      if (shotWritten.wait_for(std::chrono::seconds(0)) != std::future_status::ready) return;
      const bool isWritten = shotWritten.get();
      say(isWritten ? shotCommand : "error not written: " + shotCommand);
    }
    while (now >= waitsUntil && !hasQuit) {
      const auto command = script.next();
      if (!command) return;
      if (command->empty()) continue;
      const std::string fault = run(*command);
      if (!fault.empty()) say("error " + fault + ": " + *command);
      // A mark is of the frame to come, whatever comes before it.
      if (command->rfind("mark", 0) != 0) return;
    }
  }

  void type() {
    const int character = typing.front();
    typing.pop_front();
    hands.characters.push_back(character);
    if (character < 128 && std::isalnum(character)) press(std::toupper(character));
    if (character == ' ') press(KEY_SPACE);
  }

  void press(int key) {
    hands.keysDown.insert(key);
    hands.keysPressed.insert(key);
  }

  /** Does a command; answers what is wrong with it, if anything. */
  std::string run(const std::string& line) {
    std::istringstream words(line);
    std::string command;
    words >> command;
    std::string rest;
    std::getline(words >> std::ws, rest);
    std::istringstream given(rest);

    if (command == "move") {
      Vector2 to{};
      double seconds = 0;
      if (!(given >> to.x >> to.y)) return "where to?";
      given >> seconds;
      hands.isInWindow = true;
      if (seconds > 0) glide = Glide{hands.mouse, to, now, seconds};
      else hands.mouse = to;
    } else if (command == "press" || command == "release") {
      const int button = rest == "right" ? GLFW_MOUSE_BUTTON_RIGHT : GLFW_MOUSE_BUTTON_LEFT;
      hands.onButton(nullptr, button, command == "press" ? GLFW_PRESS : GLFW_RELEASE, 0);
    } else if (command == "wheel") {
      double steps = 0;
      if (!(given >> steps)) return "how far?";
      hands.onScroll(nullptr, 0, steps);
    } else if (command == "type") {
      int count = 0;
      int* characters = LoadCodepoints(rest.c_str(), &count);
      typing.assign(characters, characters + count);
      UnloadCodepoints(characters);
      if (!typing.empty()) type();
    } else if (command == "key") {
      std::vector<int> keys;
      std::istringstream names(rest);
      for (std::string name; std::getline(names, name, '+');) keys.push_back(keyOf(name));
      if (keys.empty() || std::count(keys.begin(), keys.end(), 0)) return "no such key";
      for (const int key : keys) press(key);
    } else if (command == "resize") {
      int width = 0, height = 0;
      if (!(given >> width >> height)) return "to what size?";
      if (film) return "a film keeps its size";
#ifndef __APPLE__
      // Elsewhere a window's size is in pixels.
      width = static_cast<int>(width * GetWindowScaleDPI().x);
      height = static_cast<int>(height * GetWindowScaleDPI().y);
#endif
      SetWindowSize(width, height);
    } else if (command == "pointer") {
      drawsPointer = rest == "on";
    } else if (command == "show") {
      ClearWindowState(FLAG_WINDOW_HIDDEN);
    } else if (command == "wait") {
      double seconds = 0;
      if (!(given >> seconds)) return "how long?";
      waitsUntil = now + seconds;
    } else if (command == "pace") {
      double share = 0;
      if (!(given >> share) || share <= 0) return "how fast?";
      pace = share;
    } else if (command == "shot") {
      shot = (kStartedIn / rest).string();
      shotCommand = line;
      return "";  // answered once it is there
    } else if (command == "film" && rest == "stop") {
      if (!film) return "no film";
      const std::string frames = std::to_string(film->next);
      const std::string repeated = std::to_string(film->repeated);
      if (!stopFilm()) return "ffmpeg failed";
      say(frames + " film stop, " + repeated + " repeated");
      return "";
    } else if (command == "film") {
      if (film) return "a film is running";
      film = std::make_unique<Film>((kStartedIn / rest).string(), GetRenderWidth(),
                                    GetRenderHeight());
      filmStart = now;
    } else if (command == "quit") {
      hasQuit = true;
      say("- quit");
      return "";
    } else if (command != "mark") {
      return "no such command";
    }
    done.push_back(line);
    return "";
  }

  /** Over the finished frame, before the window shows it. */
  void draw() {
    if (drawsPointer && hands.isInWindow) drawPointer();
    rlDrawRenderBatchActive();
    if (film) capture();
    const std::string number = film ? std::to_string(film->next++) + " " : "- ";
    for (const auto& command : std::exchange(done, {})) say(number + command);
    if (shot.empty()) return;
    shotCommand = number + shotCommand;
    // On a thread of its own: compressing it takes longer than a frame.
    shotWritten = std::async(std::launch::async, [image = LoadImageFromScreen(),
                                                  path = std::exchange(shot, "")] {
      const bool isWritten = ExportImage(image, path.c_str());
      UnloadImage(image);
      return isWritten;
    });
  }

  void capture() {
    // The frame's place in the film is the time it was ready.
    const int due = static_cast<int>((GetTime() - filmStart) * kRate);
    if (due > film->next && !film->times.empty()) {
      film->times.back() += due - film->next;
      film->repeated += due - film->next;
      film->next = due;
    }
    film->times.push_back(1);
    if (const auto frame = reader.ask(film->width, film->height)) addToFilm(frame);
  }

  void drawPointer() const {
    const Pointer& pointer = hands.cursor == MOUSE_CURSOR_POINTING_HAND ? kHand
                             : hands.cursor == MOUSE_CURSOR_IBEAM       ? kBeam
                                                                        : kArrow;
    for (std::size_t row = 0; row < pointer.rows.size(); ++row) {
      for (std::size_t column = 0; pointer.rows[row][column]; ++column) {
        const char dot = pointer.rows[row][column];
        if (dot == ' ') continue;
        DrawRectangleV({std::round(hands.mouse.x) - pointer.x + column,
                        std::round(hands.mouse.y) - pointer.y + row},
                       {1, 1}, dot == 'X' ? BLACK : WHITE);
      }
    }
  }

  void addToFilm(std::shared_ptr<const Bytes> frame) {
    film->add(std::move(frame), film->times.front());
    film->times.pop_front();
  }

  bool stopFilm() {
    for (auto& frame : reader.rest()) addToFilm(std::move(frame));
    const bool isWritten = film->finish();
    film.reset();
    return isWritten;
  }

  /** Waits for the next frame's time, and has the game's clock say it. */
  void wait() {
    const double last = now;
    now = film ? filmStart + double(film->next) / kRate
               : std::max(now + 1.0 / kRate, GetTime());
    frameTime = (now - last) * pace;
    gameTime += frameTime;
    if (const double early = now - GetTime(); early > 0) WaitTime(early);
  }
};

Driver& driver() {
  static Driver only;
  return only;
}

}  // namespace

// What the game calls in raylib's place.
extern "C" {

void DrivenInitWindow(int width, int height, const char* title) {
#ifndef _WIN32
  std::signal(SIGPIPE, SIG_IGN);  // an ffmpeg that fails is told of, not died of
#endif
  SetTraceLogLevel(LOG_WARNING);
  SetConfigFlags(FLAG_WINDOW_HIDDEN);
  InitWindow(width, height, title);
  ClearWindowState(FLAG_VSYNC_HINT);
  driver().now = driver().gameTime = GetTime();
}

void DrivenCloseWindow() {
  if (driver().film) driver().stopFilm();
  CloseWindow();
}

bool DrivenWindowShouldClose() { return driver().isOver() || WindowShouldClose(); }

void DrivenEndDrawing() {
  Driver& script = driver();
  script.draw();
  EndDrawing();
  if (!std::exchange(script.isReady, true)) {
    std::ostringstream ready;
    ready << "ready " << GetScreenWidth() << " " << GetScreenHeight() << " "
          << GetWindowScaleDPI().x;
    say(ready.str());
  }
  script.wait();
  script.step();
}

double DrivenGetTime() { return driver().gameTime; }
float DrivenGetFrameTime() { return static_cast<float>(driver().frameTime); }
/** The same game each time. */
int DrivenGetRandomValue(int least, int) { return least; }

Vector2 DrivenGetMousePosition() { return driver().hands.mouse; }
bool DrivenIsCursorOnScreen() { return driver().hands.isInWindow; }
GLFWmousebuttonfun DrivenglfwSetMouseButtonCallback(GLFWwindow*, GLFWmousebuttonfun callback) {
  driver().hands.onButton = callback;
  return [](GLFWwindow*, int, int, int) {};  // raylib's, which has no part in this
}
GLFWscrollfun DrivenglfwSetScrollCallback(GLFWwindow*, GLFWscrollfun callback) {
  driver().hands.onScroll = callback;
  return [](GLFWwindow*, double, double) {};
}
void DrivenSetMouseCursor(int cursor) { driver().hands.cursor = cursor; }

bool DrivenIsKeyDown(int key) { return driver().hands.keysDown.count(key) > 0; }
bool DrivenIsKeyPressed(int key) { return driver().hands.keysPressed.count(key) > 0; }
bool DrivenIsKeyPressedRepeat(int) { return false; }
bool DrivenIsKeyReleased(int key) { return driver().hands.keysReleased.count(key) > 0; }
int DrivenGetCharPressed() {
  auto& characters = driver().hands.characters;
  if (characters.empty()) return 0;
  const int character = characters.front();
  characters.pop_front();
  return character;
}
/** A keyboard with the letters where a US one has them, whoever's this is. */
const char* DrivenGetKeyName(int) { return nullptr; }

const char* DrivenGetClipboardText() { return driver().hands.clipboard.c_str(); }
void DrivenSetClipboardText(const char* text) { driver().hands.clipboard = text; }

}
