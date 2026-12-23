#include "company.h"

#include <algorithm>
#include <cstdlib>
#include <numeric>
#include <string_view>
#include <utility>

namespace liquid {

// One bad number in a table like this can sink a whole trade. One here is meant to: the
// shed makes too few ducks to pay for the duck man at any price near the goose's.
const std::array<Rubber, 3> kRubbers = {{
    {"Former Tyre", 90, 15},
    {"Chewing Gum", 220, 50},
    {"Estate Latex", 400, 90},
}};

const std::array<Advert, 4> kAdverts = {{
    {"Gossip", 0, 10},
    {"Poster", 1000, 40},
    {"Band", 2500, 70},
    {"Duck Man", 5000, 100},
}};

// The canal carries 20 ducks a day at the most: kCanalHolds in a day and a half.
const std::array<Works, 3> kWorks = {{
    {"The Shed", 0, 7, 3200},
    {"The Works", 60000, 12, 3800},
    {"The Big Works", 120000, 19, 4400},
}};

const std::array<Letter, 8> kLetters = {{
    {"pact", "Goose & Daughters",
     "Two prices in one town is untidy. I propose ten dollars each, and that we never "
     "speak of it. Dictated, as I cannot hold a pen.",
     "Ten dollars", "Decline"},
    {"band", "The Town Band",
     "Our hall has been condemned, by a critic. The bathtub on your roof has the finest "
     "acoustics in the county. There are eleven of us. We would need $50 of towels.",
     "Lend the bath", "Suggest a field"},
    {"baths", "The Swimming Baths",
     "We require four hundred ducks, at cost. The deep end has been low since the otter "
     "left. If you have not got four hundred, we will take what is in the basin.",
     "Empty the basin", "Keep the ducks"},
    {"inspector", "The Office of Floating Things",
     "Our records do not show that your ducks float. The form for this is $60. Without "
     "it, a man will come and look at the canal until he is satisfied.",
     "Buy the form", "Let him look"},
    {"daughter", "The goose’s youngest daughter",
     "Mother does not know I am writing. I would like to work in your shop. I can count "
     "to nine and am frightened only of bread vans. I would need $40 for a hat.",
     "Hire her", "Tell her mother"},
    {"savings", "Goose & Daughters",
     "I hear that you are saving up. How sweet. For $80 I will stop laughing. I can keep "
     "it up for weeks, and it carries over water.",
     "Pay her", "Let her laugh"},
    {"museum", "The Town Museum",
     "We would like your first duck, for the room with the other duck. We cannot pay. We "
     "can dim the lights as people go past it.",
     "Give it to them", "Sell it instead"},
    {"groove", "The Canal Board",
     "Your ducks have worn a groove in the water. We have measured it. The groove is $70, "
     "and we should like it back as it was.",
     "Pay for the groove", "Dispute the groove"},
}};

enum class News {
  Opening, FirstSale, Jam, Record, HalfTheTown, Dearer, Cheaper, GooseDearer,
  GooseCheaper, Building, Overdrawn, Bought, Liquidated, Quiet
};

namespace {

/** What an answer does. answerLetter adds to it for two of the letters. */
struct Outcome {
  int cash;
  int fame;
  int goosePrice;
  const char* news;
};

// For each letter, no and then yes.
const Outcome kOutcomes[kLetters.size()][2] = {
    {{0, 0, -50, "Goose makes offer, is refused, walks in a small circle."},
     {0, -5, 0, "Both duck shops now ask ten dollars. Pure chance, says goose."}},
    {{0, -5, 0, "Band turned away from bath. Plays outside it instead."},
     {-5000, 15, 0, "Band rehearses in bathtub. Tuba to be drained by Friday."}},
    {{0, -5, 0, "Baths refused ducks. Swimmers told to picture them."},
     {0, 10, 0, "Baths take delivery of ducks. Deep end said to be brighter."}},
    {{0, -10, 0, "Inspector watches canal all day. Canal behaves."},
     {-6000, 10, 0, "Form is stamped twice. Ducks now float officially."}},
    {{0, 0, -100, "Goose told of daughter’s letter. Cuts prices, and supper."},
     {-4000, 5, 100, "Goose’s youngest takes job at rival shop. Supper silent."}},
    {{0, 0, -50, "Goose laughs until Thursday. Prices suffer."},
     {-8000, 0, 100, "Goose paid to stop laughing. Now hums."}},
    {{4000, 0, 0, "First duck sold to man, 54. Nephew mentioned again."},
     {0, 8, 0, "Museum shows first duck. Queue reaches second duck."}},
    {{0, -5, 0, "Groove goes to court. Canal declines to give evidence."},
     {-7000, 5, 0, "Groove paid for. Board pours in some water, stands back."}},
};

const char* const kRubberNews[kRubbers.size()] = {
    "New ducks smell of road. Shop says this is the country air.",
    "Ducks now made of chewing gum. Some still taste of mint.",
    "New ducks so fine that some owners will not get them wet.",
};
const char* const kAdvertNews[kAdverts.size()] = {
    "Duck adverts stop. Town must now think of ducks unaided.",
    "Duck poster goes up. By noon somebody has given it a hat.",
    "Band hired to play about ducks. Knows one song, slowly.",
    "Man dressed as duck seen in town. Says he is at work.",
};

struct Line {
  News news;
  const char* text;  // % is the company's name
};
const Line kLines[] = {
    {News::Opening, "Duck works opens beside canal. Canal was not consulted."},
    {News::FirstSale, "First duck sold. Buyer “fairly pleased”, may now bathe."},
    {News::FirstSale, "Town buys its first duck. Water had been ready since noon."},
    {News::Jam, "Canal full of ducks. Swans ask to see the manager."},
    {News::Jam, "Ferry stuck in ducks. Passengers get out and walk."},
    {News::Jam, "Duck queue reaches the works. Ducks very good about it."},
    {News::Record, "Record day for ducks. Hot water runs out by six."},
    {News::Record, "% has its best day yet. Plumber in tears."},
    {News::Record, "More ducks sold than ever. Nobody will say why."},
    {News::HalfTheTown, "Goose loses half the town. Checks behind the sofa."},
    {News::Dearer, "Ducks dearer. Local man bathes alone."},
    {News::Dearer, "% raises prices. Children look at boats."},
    {News::Dearer, "Price of ducks up. Town looks fondly at its old duck."},
    {News::Cheaper, "Ducks cheaper. Some households now have two."},
    {News::Cheaper, "Price of ducks falls. Ducks themselves stay afloat."},
    {News::GooseDearer, "Goose raises prices. Cites bread."},
    {News::GooseCheaper, "Goose cuts prices. Daughters told at breakfast."},
    {News::GooseCheaper, "Goose cuts prices, then stares at rival shop for an hour."},
    {News::Building, "Bigger duck works opens. Mayor cuts ribbon, keeps it."},
    {News::Building, "Works enlarged. New chimney described as “sufficient”."},
    {News::Overdrawn, "% hears from the bank. Envelope is thin."},
    {News::Overdrawn, "% overdrawn. Bank will stand for $1,000."},
    {News::Bought, "Goose sells up for $5,000. Keeps the hat."},
    {News::Liquidated, "% liquidated. Ducks return to the wild."},
    {News::Quiet, "Correction: yesterday’s goose was a cushion."},
    {News::Quiet, "Nothing happened yesterday. Full report inside."},
    {News::Quiet, "Page two was left in the bath. We regret page two."},
    {News::Quiet, "Bridge still there, says bridge committee."},
    {News::Quiet, "Weather: wet in places, chiefly the canal."},
    {News::Quiet, "Man, 54, says duck is for his nephew. Has no nephew."},
    {News::Quiet, "Chess final abandoned. One bishop had been a duck."},
    {News::Quiet, "Bubble lasts nine minutes. Its family has been told."},
    {News::Quiet, "Lost: one sponge. Sentimental value."},
    {News::Quiet, "Otter denies everything."},
    {News::Quiet, "Rain expected. Ducks informed."},
    {News::Quiet, "Town clock correct again. It is the second time today."},
};

// The rules count in whole ticks, cents and people, so that a game comes out the same on
// every computer and at every frame rate.
constexpr int kTicks = 960;                           // in a day
constexpr float kDriftPerTick = 1 / (1.5f * kTicks);  // a day and a half to the basin
constexpr float kDuckLength = 1.0f / kCanalHolds;
constexpr float kClearOfTheWorks = 0.25f;  // a jam moves on this far before the works starts
constexpr int kTownWants = 40;             // ducks a day
constexpr int kNoDuck = 450;               // what going without is worth, as worthOf counts
constexpr int kGooseFame = 50;
constexpr double kFameADay = 2.5;

/** What a duck is worth to the town, in cents, once it has seen the price. */
int worthOf(int quality, int fame, int price) {
  return std::max(0, 800 + 10 * quality + 8 * fame - price);
}

}  // namespace

Company::Company(std::uint32_t seed) : random_(seed) {
  making_ = kTicks - 1;  // the first duck leaves the works as the clock starts
  gooseMovesOn_ = 4 + draw(3);
  letterComesOn_ = 5 + draw(4);
  lettersToCome_.resize(kLetters.size());
  std::iota(lettersToCome_.begin(), lettersToCome_.end(), 0);
  report(News::Opening);
}

void Company::name(std::string name) {
  name.erase(0, name.find_first_not_of(' '));
  std::size_t end = 0;
  for (int characters = 0; end < name.size(); ++end) {
    // In UTF-8 every byte of a character but its first begins with the bits 10.
    if ((name[end] & 0xC0) != 0x80 && ++characters > kNameHolds) break;
  }
  if (end > 0) name_ = name.substr(0, end);
  isNamed_ = true;
  ++version_;
}

void Company::setPrice(int cents) { choose(price_, cents, kLeastPrice, kMostPrice); }

void Company::setRubber(int index) {
  choose(rubber_, index, 0, static_cast<int>(kRubbers.size()) - 1);
}

void Company::setAdvert(int index) {
  choose(advert_, index, 0, static_cast<int>(kAdverts.size()) - 1);
}

void Company::choose(int& order, int wish, int least, int most) {
  if (isOver()) return;
  order = std::clamp(wish, least, most);
  ++version_;
}

void Company::buildWorks() {
  const int next = works_ + 1;
  if (isOver() || next == static_cast<int>(kWorks.size())) return;
  if (cash_ < kWorks[next].price) return;
  works_ = next;
  cash_ -= kWorks[next].price;
  report(News::Building);
  ++version_;
}

void Company::answerLetter(bool yes) {
  if (isOver() || !letter_) return;
  const std::string_view id = kLetters[*letter_].id;
  if (yes && id == "pact") {
    price_ = goosePrice_ = 1000;
    gooseMovesOn_ = day_ + 10;  // as long as she can stand it
  }
  if (yes && id == "baths") cash_ += std::exchange(basin_, 0) * kRubbers[rubber_].cost;
  const Outcome& outcome = kOutcomes[*letter_][yes];
  cash_ += outcome.cash;
  fame_ = std::clamp(fame_ + outcome.fame, 0.0, 100.0);
  goosePrice_ += outcome.goosePrice;
  print(outcome.news);
  reported_.price = price_;  // the paper has just said so
  reported_.goosePrice = goosePrice_;
  letter_.reset();
  letterComesOn_ = day_ + 6 + draw(5);
  ++version_;
}

void Company::buyTheGoose() {
  if (isOver() || cash_ < kGoosePrice) return;
  cash_ -= kGoosePrice;
  end(Ending::BoughtTheGoose, News::Bought);
}

void Company::setSpeed(int speed) {
  if (isOver() || !isNamed_) return;
  speed_ = speed <= 0 ? 0 : speed < 3 ? 1 : 3;
  ++version_;
}

void Company::startAgain() {
  Company fresh(draw(1 << 30));
  fresh.name_ = name_;
  fresh.isNamed_ = isNamed_;
  fresh.version_ = version_ + 1;
  *this = std::move(fresh);
}

void Company::advance(double seconds) {
  if (letter_) return;
  ticksDue_ += seconds * speed_ * kTicks / kDaySeconds;
  for (; ticksDue_ >= 1 && !isOver() && !letter_; --ticksDue_) tick();
}

void Company::tick() {
  floatDucks();
  if (!isJammed_ && (making_ += kWorks[works_].ducks) >= kTicks) makeDuck();
  if ((wanting_ += kTownWants) >= kTicks) sellDuck();
  if (++tick_ == kTicks) endDay();
}

void Company::floatDucks() {
  float room = 1;  // as far as the next duck may go
  for (float& duck : canal_) {
    duck = std::min(duck + kDriftPerTick, room);
    room = duck - kDuckLength;
  }
  if (!canal_.empty() && canal_.front() >= 1 && basin_ < kBasinHolds) {
    canal_.erase(canal_.begin());
    ++basin_;
    ++version_;
  }
  if (isJammed_ && canal_.back() > kClearOfTheWorks) {
    isJammed_ = false;
    ++version_;
  }
}

void Company::makeDuck() {
  ++version_;
  if (canal_.size() == kCanalHolds || (!canal_.empty() && canal_.back() < kDuckLength)) {
    isJammed_ = true;
    report(News::Jam);
    return;
  }
  making_ -= kTicks;
  canal_.push_back(0.0f);
  ++today_.made;
  today_.rubber += kRubbers[rubber_].cost;
  cash_ -= kRubbers[rubber_].cost;
}

void Company::sellDuck() {
  wanting_ -= kTicks;
  // Each choice is as likely as its worth squared, so that a slightly better duck wins
  // slightly more of the town.
  const int ours = worthOf(kRubbers[rubber_].quality, static_cast<int>(fame_), price_);
  const int hers = worthOf(kGooseQuality, kGooseFame, goosePrice_);
  const int choice = draw(ours * ours + hers * hers + kNoDuck * kNoDuck);
  if (choice >= ours * ours + hers * hers) return;
  if (choice >= ours * ours || basin_ == 0) {
    ++today_.gooseSold;
    return;
  }
  --basin_;
  ++today_.sold;
  today_.takings += price_;
  cash_ += price_;
  if (!std::exchange(reported_.hasSold, true)) report(News::FirstSale);
  ++version_;
}

void Company::endDay() {
  today_.adverts = kAdverts[advert_].cost;
  today_.upkeep = kWorks[works_].upkeep;
  cash_ -= today_.adverts + today_.upkeep;
  fame_ += std::clamp(kAdverts[advert_].fame - fame_, -kFameADay, kFameADay);
  if (day_ >= gooseMovesOn_) {
    // She would like to be a little cheaper, but she has daughters to feed.
    const int wish = std::clamp(price_ - 50, 700, 1100);
    goosePrice_ += std::clamp(wish - goosePrice_, -50, 50);
    gooseMovesOn_ = day_ + 3 + draw(3);
  }
  reportDay();
  days_.push_back(today_);
  if (days_.size() > 30) days_.erase(days_.begin());
  tick_ = 0;
  today_ = Day{++day_};
  if (!letter_ && !lettersToCome_.empty() && day_ >= letterComesOn_) {
    const auto next = lettersToCome_.begin() + draw(static_cast<int>(lettersToCome_.size()));
    letter_ = *next;
    lettersToCome_.erase(next);
  }
  ++version_;
  if (cash_ < kOverdraft) end(Ending::Liquidated, News::Liquidated);
}

// One piece of news a day. What has to wait is still news the day after.
void Company::reportDay() {
  if (cash_ < 0 && !reported_.isOverdrawn) {
    report(News::Overdrawn);
  } else if (today_.share() > 0.5 && !reported_.isHalfTheTown) {
    reported_.isHalfTheTown = true;
    report(News::HalfTheTown);
  } else if (today_.sold > reported_.mostSold) {
    reported_.mostSold = today_.sold;
    report(News::Record);
  } else if (advert_ != reported_.advert) {
    reported_.advert = advert_;
    print(kAdvertNews[advert_]);
  } else if (rubber_ != reported_.rubber) {
    reported_.rubber = rubber_;
    print(kRubberNews[rubber_]);
  } else if (std::abs(price_ - reported_.price) >= 50) {
    report(price_ > reported_.price ? News::Dearer : News::Cheaper);
    reported_.price = price_;
  } else if (std::abs(goosePrice_ - reported_.goosePrice) >= 50) {
    report(goosePrice_ > reported_.goosePrice ? News::GooseDearer : News::GooseCheaper);
    reported_.goosePrice = goosePrice_;
  } else if (draw(3) == 0) {
    report(News::Quiet);
  }
  reported_.isOverdrawn = cash_ < 0;
}

void Company::end(Ending ending, News news) {
  ending_ = ending;
  speed_ = 0;
  letter_.reset();
  report(news);
  ++version_;
}

// Prints one of the lines there are for it, passing over those still in the paper.
void Company::report(News news) {
  std::vector<std::string> fresh;
  for (const Line& line : kLines) {
    if (line.news != news) continue;
    std::string text = line.text;
    if (const auto at = text.find('%'); at != text.npos) text.replace(at, 1, name_);
    const auto isThis = [&](const Headline& old) { return old.text == text; };
    if (std::none_of(news_.begin(), news_.end(), isThis)) fresh.push_back(std::move(text));
  }
  if (!fresh.empty()) print(fresh[draw(static_cast<int>(fresh.size()))]);
}

void Company::print(std::string text) {
  news_.push_back({day_, std::move(text)});
  if (news_.size() > 12) news_.erase(news_.begin());
}

int Company::draw(int below) {
  return static_cast<int>(random_() % static_cast<std::uint32_t>(below));
}

}  // namespace liquid
