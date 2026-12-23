// The rules of the game: a rubber duck company, its canal, its town and its rival, a goose.
// There is no window, renderer or interface in here, so a test can play it.
#pragma once

#include <array>
#include <cstdint>
#include <optional>
#include <random>
#include <string>
#include <vector>

namespace liquid {

/** What a duck is made of. */
struct Rubber {
  const char* name;
  int cost;     // cents a duck
  int quality;  // 0 to 100
};

/** What the company spends to be talked about. */
struct Advert {
  const char* name;
  int cost;  // cents a day
  int fame;  // what the town's opinion of it drifts to, 0 to 100
};

/** The size of the works. */
struct Works {
  const char* name;
  int price;  // cents to build, once
  int ducks;  // made a day
  int upkeep; // cents a day
};

/** A letter that wants an answer. */
struct Letter {
  const char* id;
  const char* from;
  const char* text;
  const char* yes;
  const char* no;
};

// The whole game is in these tables (company.cpp): change a number and play again.
extern const std::array<Rubber, 3> kRubbers;
extern const std::array<Advert, 4> kAdverts;
extern const std::array<Works, 3> kWorks;
extern const std::array<Letter, 8> kLetters;

constexpr double kDaySeconds = 4;     // at speed 1
constexpr int kBasinHolds = 24;       // ducks waiting outside the shop
constexpr int kCanalHolds = 30;       // ducks nose to tail from the chute to the basin
constexpr int kGoosePrice = 500000;   // cents, for all of Goose & Daughters
constexpr int kOverdraft = -100000;   // cents: past it the bank closes the company
constexpr int kLeastPrice = 100;      // cents, for a duck
constexpr int kMostPrice = 2500;
constexpr int kGooseQuality = 50;     // of her ducks, as a rubber has it
constexpr int kNameHolds = 24;        // characters, in the company's name

enum class Ending { None, BoughtTheGoose, Liquidated };
enum class News;  // what the paper has lines for (company.cpp)

/** A line in the town's paper. */
struct Headline {
  int day;
  std::string text;
};

/** What one day came to, in cents. */
struct Day {
  int day = 0;
  int made = 0;
  int sold = 0;
  int gooseSold = 0;
  int takings = 0;
  int rubber = 0;
  int adverts = 0;
  int upkeep = 0;
  int profit() const { return takings - rubber - adverts - upkeep; }
  /** Of the day's ducks, those the town bought here: 0 to 1. */
  double share() const {
    return sold + gooseSold == 0 ? 0 : double(sold) / (sold + gooseSold);
  }
};

class Company {
 public:
  explicit Company(std::uint32_t seed = 1);

  // What the player may order. Each is held to what the rules allow.
  void name(std::string name);
  void setPrice(int cents);
  void setRubber(int index);
  void setAdvert(int index);
  void buildWorks();
  void answerLetter(bool yes);
  void buyTheGoose();
  /** 0 stops the clock, 1 plays, 3 hurries. */
  void setSpeed(int speed);
  void startAgain();

  /** Plays `seconds` of real time, at the player's speed. Time waits for a letter's answer. */
  void advance(double seconds);

  // What there is to see.
  const std::string& name() const { return name_; }
  int day() const { return day_; }
  int cash() const { return cash_; }
  int price() const { return price_; }
  int goosePrice() const { return goosePrice_; }
  int rubber() const { return rubber_; }
  int advert() const { return advert_; }
  int works() const { return works_; }
  int speed() const { return speed_; }
  double fame() const { return fame_; }
  /** The ducks afloat, each by how far it is from the chute (0) to the basin (1),
   * the furthest first. */
  const std::vector<float>& canal() const { return canal_; }
  int basin() const { return basin_; }
  /** The works stands still, because the canal is full. */
  bool isJammed() const { return isJammed_; }
  /** The last 30 days to have ended, the latest last. */
  const std::vector<Day>& days() const { return days_; }
  /** The last 12 lines of the paper, the latest last. */
  const std::vector<Headline>& news() const { return news_; }
  /** The letter on the desk, by its place in kLetters. */
  std::optional<int> letter() const { return letter_; }
  Ending ending() const { return ending_; }
  /** Goes up whenever something the interface shows has changed. */
  std::uint64_t version() const { return version_; }

 private:
  /** What the paper last had to say, so that it prints only what has changed. */
  struct Reported {
    int price;
    int goosePrice;
    int rubber;
    int advert;
    int mostSold = 10;  // in a day: fewer is no record
    bool hasSold = false;
    bool isHalfTheTown = false;
    bool isOverdrawn = false;
  };

  bool isOver() const { return ending_ != Ending::None; }
  void choose(int& order, int wish, int least, int most);
  void tick();
  void floatDucks();
  void makeDuck();
  void sellDuck();
  void endDay();
  void reportDay();
  void end(Ending ending, News news);
  void report(News news);
  void print(std::string text);
  /** A random number from 0 up to, but not including, `below`. */
  int draw(int below);

  std::mt19937 random_;
  std::string name_ = "Quack & Co.";
  bool isNamed_ = false;
  int day_ = 1;
  int cash_ = 100000;
  int price_ = 800;
  int goosePrice_ = 900;
  int gooseMovesOn_;  // the day the goose next looks at her price
  int rubber_ = 1;
  int advert_ = 0;
  int works_ = 0;
  int speed_ = 0;
  double fame_ = 10;
  double ticksDue_ = 0;  // time that has passed and is still to be played
  int tick_ = 0;         // of today
  int making_;           // towards the next duck: it is done at kTicks
  int wanting_ = 0;      // towards the next buyer, the same way
  std::vector<float> canal_;
  int basin_ = 0;
  bool isJammed_ = false;
  Day today_{day_};
  std::vector<Day> days_;
  std::vector<Headline> news_;
  Reported reported_{price_, goosePrice_, rubber_, advert_};
  std::vector<int> lettersToCome_;  // places in kLetters
  int letterComesOn_;  // the first day there may be another
  std::optional<int> letter_;
  Ending ending_ = Ending::None;
  std::uint64_t version_ = 1;
};

}  // namespace liquid
