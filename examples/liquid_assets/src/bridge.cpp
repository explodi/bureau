#include "bridge.h"

#include <algorithm>
#include <array>
#include <utility>

#include "bureau/bridge.h"

namespace liquid {

// As JSON, with the names that ui/game.ts has for the members too.
NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_ONLY_SERIALIZE(Rubber, name, cost, quality)
NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_ONLY_SERIALIZE(Advert, name, cost, fame)
NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_ONLY_SERIALIZE(Works, name, price, ducks, upkeep)
NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_ONLY_SERIALIZE(Letter, id, from, text, yes, no)
NLOHMANN_DEFINE_TYPE_NON_INTRUSIVE_ONLY_SERIALIZE(Headline, day, text)

static void to_json(nlohmann::json& json, const Day& day) {
  json = {{"day", day.day},         {"made", day.made},       {"sold", day.sold},
          {"takings", day.takings}, {"rubber", day.rubber},   {"adverts", day.adverts},
          {"upkeep", day.upkeep},   {"profit", day.profit()}, {"share", day.share()}};
}

namespace {

namespace jsi = facebook::jsi;
using nlohmann::json;

/** ui/game.ts's names for the buildings, in the order of Place. */
constexpr std::array kPlaces = {"", "farm", "works", "shop", "goose"};

Place placeOf(const std::string& name) {
  const auto found = std::find(kPlaces.begin(), kPlaces.end(), name);
  return found == kPlaces.end() ? Place::None : static_cast<Place>(found - kPlaces.begin());
}

/** The rules' tables, which any thread may read: nothing changes them. */
json tables() {
  json labels;
  for (const Place place : {Place::Farm, Place::Works, Place::Shop, Place::Goose}) {
    const Vector3 at = Town::labelOf(place);
    labels[kPlaces[static_cast<int>(place)]] = {{"x", at.x}, {"y", at.y}, {"z", at.z}};
  }
  return {{"rubbers", kRubbers},         {"adverts", kAdverts},
          {"works", kWorks},             {"daySeconds", kDaySeconds},
          {"basinHolds", kBasinHolds},   {"nameHolds", kNameHolds},
          {"goosePrice", kGoosePrice},   {"gooseQuality", kGooseQuality},
          {"overdraft", kOverdraft},     {"labels", labels}};
}

jsi::Value parse(jsi::Runtime& js, const std::string& text) {
  return jsi::Value::createFromJsonUtf8(js, reinterpret_cast<const std::uint8_t*>(text.data()),
                                        text.size());
}

/** What an order was given, read as each kind of thing it may be. */
struct Given {
  int number;
  bool yes;
  std::string text;
};

}  // namespace

Bridge::Bridge(Company& company)
    : company_(company), toldVersion_(company.version()), told_(describe()) {}

void Bridge::install(jsi::Runtime& js, jsi::Object& native) {
  using bureau::bridge::define;
  using Args = const jsi::Value*;

  define(js, native, "tables", [](jsi::Runtime& js, const jsi::Value&, Args, size_t) {
    return parse(js, tables().dump());
  });
  define(js, native, "company", [this](jsi::Runtime& js, const jsi::Value&, Args, size_t) {
    return told(js);
  });
  define(js, native, "watchCompany",
         [this](jsi::Runtime& js, const jsi::Value&, Args args, size_t) {
           changed_ = args[0].asObject(js).asFunction(js);
           return jsi::Value::undefined();
         });

  const auto takes = [&](const char* name, auto act) {
    define(js, native, name,
           [this, act](jsi::Runtime& js, const jsi::Value&, Args args, size_t count) {
             const Given given{static_cast<int>(bureau::bridge::numberArg(args, count, 0)),
                               bureau::bridge::boolArg(args, count, 0),
                               bureau::bridge::stringArg(js, args, count, 0)};
             order([act, given] { act(given); });
             return jsi::Value::undefined();
           });
  };
  takes("nameCompany", [this](const Given& given) { company_.name(given.text); });
  takes("setPrice", [this](const Given& given) { company_.setPrice(given.number); });
  takes("setRubber", [this](const Given& given) { company_.setRubber(given.number); });
  takes("setAdvert", [this](const Given& given) { company_.setAdvert(given.number); });
  takes("setSpeed", [this](const Given& given) { company_.setSpeed(given.number); });
  takes("answerLetter", [this](const Given& given) { company_.answerLetter(given.yes); });
  takes("buildWorks", [this](const Given&) { company_.buildWorks(); });
  takes("buyTheGoose", [this](const Given&) { company_.buyTheGoose(); });
  takes("startAgain", [this](const Given&) {
    company_.startAgain();
    open(Place::None);
  });
  takes("open", [this](const Given& given) { open(placeOf(given.text)); });
}

void Bridge::order(std::function<void()> order) {
  const std::lock_guard lock(mutex_);
  orders_.push_back(std::move(order));
}

void Bridge::takeOrders() {
  std::vector<std::function<void()>> orders;
  {
    const std::lock_guard lock(mutex_);
    orders.swap(orders_);
  }
  for (const auto& order : orders) order();
}

void Bridge::tell(bureau::Ui& ui) {
  if (company_.version() == toldVersion_ && open_ == toldOpen_) return;
  toldVersion_ = company_.version();
  toldOpen_ = open_;
  {
    const std::lock_guard lock(mutex_);
    told_ = describe();
  }
  // An interface that is still starting watches nothing, and asks for the company itself.
  ui.post([this](jsi::Runtime& js) { if (changed_) changed_->call(js, told(js)); }, "company");
}

jsi::Value Bridge::told(jsi::Runtime& js) {
  const std::lock_guard lock(mutex_);
  return parse(js, told_);
}

std::string Bridge::describe() const {
  const auto letter = company_.letter();
  const Ending ending = company_.ending();
  const json company = {
      {"name", company_.name()},
      {"day", company_.day()},
      {"cash", company_.cash()},
      {"price", company_.price()},
      {"goosePrice", company_.goosePrice()},
      {"rubber", company_.rubber()},
      {"advert", company_.advert()},
      {"works", company_.works()},
      {"speed", company_.speed()},
      {"fame", company_.fame()},
      {"afloat", company_.canal().size()},
      {"basin", company_.basin()},
      {"isJammed", company_.isJammed()},
      {"days", company_.days()},
      {"news", company_.news()},
      {"letter", letter ? json(kLetters[*letter]) : json()},
      {"ending", ending == Ending::None ? json()
                 : ending == Ending::Liquidated ? json("liquidated") : json("bought")},
      {"open", open_ == Place::None ? json() : json(kPlaces[static_cast<int>(open_)])},
  };
  // Not json's own dump(), which throws at a byte that is not UTF-8.
  return bureau::bridge::jsonText(company);
}

}  // namespace liquid
