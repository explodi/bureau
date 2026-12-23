// What the interface may call, and what it is told: the other side of ui/game.ts.
//
// The interface runs on a thread of its own, and the company belongs to the game's
// loop. So an order waits in a queue until the loop takes it, and the interface reads a
// copy of the company that the loop made.
#pragma once

#include <jsi/jsi.h>

#include <cstdint>
#include <functional>
#include <mutex>
#include <optional>
#include <string>
#include <vector>

#include "bureau/ui.h"
#include "company.h"
#include "town.h"

namespace liquid {

class Bridge {
 public:
  explicit Bridge(Company& company);

  // For the interface's thread.
  /** Adds the functions in ui/game.ts to `__native`: Options::install. */
  void install(facebook::jsi::Runtime& js, facebook::jsi::Object& native);
  /** Lets go of the function that a runtime about to end gave: Options::uninstall. */
  void uninstall() { changed_.reset(); }
  /** Leaves something for the loop to do. */
  void order(std::function<void()> order);

  // For the game's loop.
  /** Does what was ordered since the last frame. */
  void takeOrders();
  /** Opens a building's window, or with Place::None closes the one that is open. */
  void open(Place place) { open_ = place; }
  /** Tells the interface what has changed since it was last told, if anything has. */
  void tell(bureau::Ui& ui);

 private:
  std::string describe() const;
  facebook::jsi::Value told(facebook::jsi::Runtime& js);

  Company& company_;
  Place open_ = Place::None;
  std::uint64_t toldVersion_;
  Place toldOpen_ = Place::None;

  std::mutex mutex_;  // guards the two that both threads use
  std::vector<std::function<void()>> orders_;
  std::string told_;  // the company, as JSON

  std::optional<facebook::jsi::Function> changed_;  // the interface's thread's alone
};

}  // namespace liquid
