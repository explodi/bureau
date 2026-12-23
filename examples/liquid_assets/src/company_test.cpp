// Plays the company with no window and no interface: the rules, and whether the numbers in
// company.cpp's tables still make a game.
#define DOCTEST_CONFIG_IMPLEMENT_WITH_MAIN
#include "company.h"

#include <doctest/doctest.h>

#include <algorithm>
#include <set>
#include <string>

using namespace liquid;

namespace {

/** A company that has its name, and its clock running. */
Company opened(std::uint32_t seed = 1) {
  Company company(seed);
  company.name("Test Ducks");
  company.setSpeed(1);
  return company;
}

/** Plays them through, with a no to every letter: time waits for an answer. */
void playDays(Company& company, int days) {
  for (int i = 0; i < days; ++i) {
    if (company.letter()) company.answerLetter(false);
    company.advance(kDaySeconds);
  }
}

/** A morning's orders from a player who reads the windows and thinks a little. */
void orderSensibly(Company& company) {
  company.setRubber(2);
  company.setAdvert(company.works() + 1);
  const int next = company.works() + 1;
  if (next < static_cast<int>(kWorks.size()) &&
      company.cash() >= kWorks[next].price + 30000) {
    company.buildWorks();
  }
  if (company.day() == 1) company.setPrice(1100);
  if (company.day() % 3 == 0 && company.basin() > 12) company.setPrice(company.price() - 50);
  if (company.day() % 3 == 0 && company.basin() < 4) company.setPrice(company.price() + 50);
  company.buyTheGoose();
}

/** The characters in a UTF-8 text. */
int lengthOf(const std::string& text) {
  return static_cast<int>(std::count_if(text.begin(), text.end(),
                                        [](char byte) { return (byte & 0xC0) != 0x80; }));
}

bool isSameGame(const Company& a, const Company& b) {
  return a.day() == b.day() && a.cash() == b.cash() && a.goosePrice() == b.goosePrice() &&
         a.basin() == b.basin() && a.canal() == b.canal() && a.letter() == b.letter() &&
         a.news().back().text == b.news().back().text;
}

}  // namespace

TEST_CASE("the clock waits for the company's name") {
  Company company;
  company.setSpeed(1);
  playDays(company, 1);
  CHECK(company.day() == 1);
  CHECK(company.canal().empty());

  company.name("");
  CHECK(company.name() == "Quack & Co.");
  company.setSpeed(1);
  company.advance(kDaySeconds / 4);
  CHECK(company.canal().size() == 2);
  company.setSpeed(3);
  company.advance(kDaySeconds);
  CHECK(company.day() == 4);
}

TEST_CASE("time waits while a letter is read") {
  Company company = opened();
  while (!company.letter()) company.advance(kDaySeconds / 60);
  const Company before = company;
  company.advance(kDaySeconds * 3);
  CHECK(isSameGame(before, company));

  company.answerLetter(false);
  company.advance(kDaySeconds);
  CHECK(company.day() == before.day() + 1);
}

TEST_CASE("every cent and every duck is accounted for") {
  for (std::uint32_t seed = 1; seed <= 20; ++seed) {
    Company company = opened(seed);
    int made = 0;
    int gone = 0;  // sold, or taken by the swimming baths
    while (company.day() < 100) {
      const int works = company.works();
      int cash = company.cash();
      orderSensibly(company);
      if (company.works() > works) cash -= kWorks[company.works()].price;
      if (company.ending() == Ending::BoughtTheGoose) cash -= kGoosePrice;
      REQUIRE(company.cash() == cash);
      if (company.ending() != Ending::None) break;

      if (company.letter()) {
        gone += company.basin();
        company.answerLetter(company.day() % 2 == 0);
        gone -= company.basin();
      }
      cash = company.cash();
      playDays(company, 1);
      const Day& day = company.days().back();
      REQUIRE(day.day == company.day() - 1);
      REQUIRE(company.cash() == cash + day.profit());
      made += day.made;
      gone += day.sold;
      REQUIRE(made - gone == company.basin() + static_cast<int>(company.canal().size()));
    }
  }
}

TEST_CASE("ducks too dear to sell jam the canal, and cheaper ones clear it") {
  Company company = opened();
  company.setPrice(kMostPrice);
  playDays(company, 14);
  CHECK(company.isJammed());
  CHECK(company.basin() == kBasinHolds);
  REQUIRE(company.canal().size() == kCanalHolds);
  for (std::size_t i = 1; i < company.canal().size(); ++i) {
    CHECK(company.canal()[i - 1] - company.canal()[i] == doctest::Approx(1.0 / kCanalHolds));
  }
  CHECK(company.days().back().made == 0);
  CHECK(company.days().back().rubber == 0);

  company.setPrice(500);
  playDays(company, 4);
  CHECK_FALSE(company.isJammed());
  CHECK(company.days().back().made > 0);
}

TEST_CASE("the same orders make the same game, whatever the frame rate") {
  Company one = opened(7);
  Company same = opened(7);
  Company other = opened(8);
  for (int day = 0; day < 40; ++day) {
    for (Company* company : {&one, &same, &other}) {
      if (company->letter()) company->answerLetter(day % 2 == 0);
      orderSensibly(*company);
    }
    for (int frame = 0; frame < 16; ++frame) one.advance(kDaySeconds / 16);
    for (int frame = 0; frame < 256; ++frame) same.advance(kDaySeconds / 256);
    playDays(other, 1);
    REQUIRE(isSameGame(one, same));
    REQUIRE(one.day() == day + 2);
  }
  CHECK_FALSE(isSameGame(one, other));
}

TEST_CASE("orders are held to what the rules allow") {
  Company company = opened();
  company.setPrice(-5);
  CHECK(company.price() == kLeastPrice);
  company.setPrice(1000000);
  CHECK(company.price() == kMostPrice);
  company.setRubber(99);
  CHECK(company.rubber() == 2);
  company.setAdvert(-1);
  CHECK(company.advert() == 0);
  company.setSpeed(2);
  CHECK(company.speed() == 1);
  company.setSpeed(99);
  CHECK(company.speed() == 3);

  company.buyTheGoose();
  CHECK(company.ending() == Ending::None);
  company.answerLetter(true);
  company.buildWorks();
  CHECK(company.cash() == 100000 - kWorks[1].price);
  company.buildWorks();  // there is not the money
  CHECK(company.works() == 1);

  company.name("  Ente gut, alles gut, Söhne & Töchter");
  CHECK(company.name() == "Ente gut, alles gut, Söh");
}

TEST_CASE("the version changes with what there is to see, and only then") {
  Company company = opened();
  company.advance(kDaySeconds / 64);  // the first duck is in the canal
  const auto version = company.version();
  company.advance(kDaySeconds / 64);
  CHECK(company.version() == version);
  company.setPrice(900);
  CHECK(company.version() > version);
}

TEST_CASE("the bank closes a company that is too far overdrawn") {
  Company company = opened();
  company.setPrice(kMostPrice);
  while (company.ending() == Ending::None) playDays(company, 1);
  CHECK(company.ending() == Ending::Liquidated);
  CHECK(company.cash() < kOverdraft);
  CHECK(company.speed() == 0);

  const int day = company.day();
  company.setSpeed(1);
  company.setPrice(500);
  playDays(company, 1);
  CHECK(company.day() == day);
  CHECK(company.price() == kMostPrice);

  const auto version = company.version();
  company.startAgain();
  CHECK(company.ending() == Ending::None);
  CHECK(company.day() == 1);
  CHECK(company.cash() == 100000);
  CHECK(company.name() == "Test Ducks");
  CHECK(company.speed() == 0);
  CHECK(company.version() > version);
}

TEST_CASE("a player who thinks a little buys the goose out in 45 to 90 days") {
  for (std::uint32_t seed = 1; seed <= 20; ++seed) {
    Company company = opened(seed);
    while (company.ending() == Ending::None && company.day() <= 90) {
      orderSensibly(company);
      if (company.letter()) company.answerLetter(false);
      playDays(company, 1);
    }
    CHECK(company.ending() == Ending::BoughtTheGoose);
    CHECK(company.day() >= 45);
    CHECK(company.cash() >= 0);
  }
}

TEST_CASE("a player who does nothing is still in business after 60 days") {
  Company company = opened();
  playDays(company, 60);
  CHECK(company.ending() == Ending::None);
  CHECK(company.cash() > 0);
  CHECK(company.cash() < kGoosePrice / 2);
}

TEST_CASE("the shed cannot pay for the duck man at the goose's price") {
  for (int rubber = 0; rubber < 3; ++rubber) {
    Company company = opened();
    company.setRubber(rubber);
    company.setAdvert(3);
    for (int day = 0; day < 60; ++day) {
      company.setPrice(company.goosePrice());
      playDays(company, 1);
    }
    CHECK(company.cash() < 0);
  }
}

TEST_CASE("the paper fits its column and does not repeat itself") {
  std::set<std::string> lines;
  for (std::uint32_t seed = 1; seed <= 40; ++seed) {
    Company company(seed);
    company.name("Twenty-four letters long");
    company.setSpeed(1);
    while (company.ending() == Ending::None && company.day() < 100) {
      if (seed % 4 != 0) orderSensibly(company);
      if (seed % 4 == 0 && company.day() == 20) company.setPrice(2000);
      if (company.letter()) {
        CHECK(company.day() >= 5);
        company.answerLetter(seed % 2 == 0);
      }
      playDays(company, 1);
      std::set<std::string> page;
      for (const Headline& headline : company.news()) page.insert(headline.text);
      CHECK(page.size() == company.news().size());
      lines.merge(page);
    }
  }
  CHECK(lines.size() >= 50);
  for (const std::string& line : lines) {
    CAPTURE(line);
    CHECK(lengthOf(line) <= 64);
  }
}
