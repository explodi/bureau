# Liquid Assets

An aunt has left you a rubber farm, a duck works and a bath shop in a small canal town. She
has left the town's other duck shop to a goose, who got there first.

It is a small company game, whole, and it is here to be read. The window and the town are C++
with [raylib](https://www.raylib.com), the interface is TSX in Bureau, and the same source is
for Windows, a Mac and Linux ([what is not tested](#what-is-not-tested)).

![The town: a red duck works, a canal full of ducks and a bath shop, with the shop's window open over it.](art/picture.jpg)

## How to play

Ducks leave the works, float down the canal and wait in the basin outside the shop, where the
town buys them. Ask too much and they jam the basin, then the canal, and then the works
stops. Your rival is Goose & Daughters, in the grey tower.

You set the price, the rubber the ducks are made of, and the adverts. You can build a bigger
works, and people write you letters, which stop the clock until you answer. The paper reports
all of it.

- **You win** when you have $5,000 and buy the goose out.
- **You lose** when a day ends more than $1,000 overdrawn. Your assets are then liquidated.

Better rubber and a better known company let you ask more for a duck. Build a bigger works
when the basin keeps running empty. A player that thinks a little wins in 45 to 90 days of
four seconds each; [the rules' test](src/company_test.cpp) is that player.

| Key        | What it does                                               |
| ---------- | ---------------------------------------------------------- |
| `1` to `4` | Open and close the farm, the works, the shop and the goose |
| `Space`    | Stops the clock, and starts it again at the speed it had   |
| `Tab`      | Goes to the next key, and with `Shift` to the one before   |
| `Escape`   | Closes a window or the paper; to a letter, it is a no      |
| `Enter`    | Presses the key that has the focus, or a dialog's main one |

So all of it can be played from the keyboard. With the mouse you can also click the buildings
in the town.

## Build it and run it

From Bureau's folder, on every system:

```sh
deno task example         # builds it for a developer, plays it, and follows your edits
deno task example:build   # what a player gets: examples/liquid_assets/build/player/game
```

The player's folder holds the program and all it reads, so it can be copied anywhere. On a Mac
it is a plain folder and not an `.app`, and nothing in it is signed:
[A build you ship](../../docs/integrating.md#a-build-you-ship) says how to do that.

The first build downloads raylib, Hermes and the libraries Bureau is made with. It needs Git,
[Deno](https://deno.com) and CMake 3.26 or later, a graphics driver with OpenGL 3.3, and:

- **On a Mac**, Xcode's command line tools (`xcode-select --install`).
- **On Linux**, x86-64 only, a C++20 compiler, Ninja, Python 3 and GNU Make, which build Hermes
  from source the first time, and what raylib's window is built with. On Ubuntu 24.04 that is:

  ```sh
  sudo apt install build-essential cmake ninja-build python3 git libgl-dev \
    libx11-dev libxrandr-dev libxinerama-dev libxcursor-dev libxi-dev
  ```

- **On Windows**, x86-64 only, Visual Studio with its "Desktop development with C++", and
  Ninja, Python 3 and GNU Make, which build Hermes there too. Make comes from
  [MSYS2](https://www.msys2.org): run `pacman -S --needed make` in its shell, and set
  `MSYS2_ROOT` if it is not in `C:\msys64`.

## Edit it while it runs

Start it with `deno task example`, open the shop, and save a change to `ui/Shop.tsx`. The
window changes, and the ducks do not notice. It works for every file in `ui/` and for
Bureau's own `kit/`. An edit to `ui/main.tsx` or `ui/looks.ts` starts the interface over, in
the same game on the same day.

The C++, the models and the pictures are part of the build. After a change to those, stop the
game and run `deno task example` again.
[Edit it while the game runs](../../docs/integrating.md#edit-it-while-the-game-runs) has the
details.

## The files, in the order to read them

1. [`src/main.cpp`](src/main.cpp): all that a game's loop does for Bureau. Its options, the
   display list it takes and draws over the game, and the clicks that miss the interface and
   go to the town. This is the file to copy from.
2. [`ui/game.ts`](ui/game.ts): what passes between the two languages, as types. The company,
   the orders, and `useCompany`, which renders a component again when the company changes.
3. [`src/bridge.h`](src/bridge.h) and [`bridge.cpp`](src/bridge.cpp): the other side of
   `game.ts`. Functions for the TSX to call, and a queue between the interface's thread and
   the game's.
4. [`ui/main.tsx`](ui/main.tsx) and [`App.tsx`](ui/App.tsx): where the interface starts, and
   how it lies over the town. Signs in the world, then the bars and a window, then dialogs.
5. [`ui/Shop.tsx`](ui/Shop.tsx): a window made of small parts, which are
   [`Price`](ui/Price.tsx), [`Basin`](ui/Basin.tsx) with its moving sprites,
   [`Adverts`](ui/Adverts.tsx), a row of [`Choices`](ui/Choices.tsx), and
   [`SalesChart`](ui/SalesChart.tsx).
6. [`ui/Farm.tsx`](ui/Farm.tsx), [`Works.tsx`](ui/Works.tsx) and
   [`Goose.tsx`](ui/Goose.tsx): the kit's table, its list of figures and its meter, and a key
   that waits until you can pay. All four windows stand in
   [`BuildingWindow.tsx`](ui/BuildingWindow.tsx), which scrolls when there is little room.
7. [`ui/Labels.tsx`](ui/Labels.tsx): signs that stay over places in a 3D world.
8. [`ui/TopBar.tsx`](ui/TopBar.tsx) and [`Headline.tsx`](ui/Headline.tsx): a toolbar, a sum
   that counts to its new value, and a status bar that shows the hint of what is pointed at.
9. [`ui/Start.tsx`](ui/Start.tsx), [`Letter.tsx`](ui/Letter.tsx),
   [`FrontPage.tsx`](ui/FrontPage.tsx) and [`Ending.tsx`](ui/Ending.tsx): a dialog with a text
   field, a question with two answers, a page that scrolls, and a window with one key.
10. [`ui/shortcuts.ts`](ui/shortcuts.ts): keys that work from anywhere, whatever has the
    focus.
11. [`ui/looks.ts`](ui/looks.ts): colours of the game's own, in a file that Bureau's updates
    leave alone.
12. [`src/input.h`](src/input.h) and [`input.cpp`](src/input.cpp): raylib's mouse, keyboard,
    cursor and clipboard, turned into what Bureau takes.
13. [`src/company.h`](src/company.h) and [`company.cpp`](src/company.cpp): the rules. They know
    of no window and no interface, so [a test](src/company_test.cpp) can play whole games.
14. [`src/town.h`](src/town.h) and [`town.cpp`](src/town.cpp): the town, in raylib alone, and
    the camera's matrix, which keeps the signs in their places.
15. [`CMakeLists.txt`](CMakeLists.txt), [`build.ts`](build.ts) and [`ui/dev.ts`](ui/dev.ts):
    the C++ build, the folder a player gets, and the script that follows your edits.

## From a key to the rules, and back

Bureau runs the interface on a thread of its own, and the company belongs to the game's loop.
This is what happens when you press the plus next to the price:

1. [`ui/Price.tsx`](ui/Price.tsx) calls `game.setPrice(price + 50)`. `game` is
   `globalThis.__native`, with the types that `ui/game.ts` gives it.
2. That is a C++ function, which `Bridge::install` registered under the name. It is still the
   interface's thread, so it only leaves the order in a queue.
3. On its next frame the loop in `src/main.cpp` calls `bridge.takeOrders()`, and with it
   `Company::setPrice`, which holds the price to what the rules allow and raises
   `company.version()`.
4. `bridge.tell(ui)` sees the new version. It writes the company as JSON and uses `ui.post` to
   have the interface's thread hand it to the function that `ui/game.ts` gave `watchCompany`.
5. `useCompany` renders the components that use it again. React finds what is different, and
   Bureau paints a new display list.
6. `ui.takeFrame()` gives the loop that list, and `backend.draw` puts it over the town.

So an order of your own is a function of `Company`, a line in `Bridge::install` and a line in
the `Native` interface of `ui/game.ts`.

## Change the rules

The rubber, the adverts, the works and the letters are tables at the top of
[`src/company.cpp`](src/company.cpp), in cents and ducks a day. The price of the goose, the
size of the basin and the length of a day are constants in `src/company.h`. The interface
asks for the tables when it starts, so a new name or number shows by itself.

- The canal carries 20 ducks a day, so no works may make more.
- Rubbers and adverts find their pictures by their place in the table (`PICTURES` in
  `ui/Farm.tsx` and `ui/Adverts.tsx`). A new one needs a picture there, a larger array in
  `src/company.h`, and a line of news under the tables.
- Two lines of the paper say a number themselves, in `src/company.cpp`: the $5,000 the goose
  sells for, and the $1,000 the bank stands for.

Then see whether the game can still be won:

```sh
deno task example:build --developer
ctest --test-dir examples/liquid_assets/build -C Release --output-on-failure
```

## Make the models again

[`art/town.py`](art/town.py) builds the town and all that moves in it from nothing, and bakes
the light in, so the game has no lights of its own. It is written for Blender 5.1, and takes
about two minutes with a GPU:

```sh
blender --background --factory-startup --python-exit-code 1 --python examples/liquid_assets/art/town.py
```

On a Mac `blender` is `/Applications/Blender.app/Contents/MacOS/Blender`. Add
`-- --look /tmp/town.png` for a quick picture of the town, which changes nothing. If you move
a building, the places at the top of `src/town.cpp` and those in `Town::labelOf` have to
follow. The sprites in `assets/img/` do not come from this script.

## Start a game of your own from it

Copy this folder, put Bureau in its `third_party/bureau`
([Getting started](../../docs/integrating.md#getting-started)), and change where three files
look for it:

- `CMakeLists.txt`: `BUREAU_DIR` is `${CMAKE_CURRENT_SOURCE_DIR}/third_party/bureau`.
- `build.ts`: `BUREAU` is `join(HERE, "third_party/bureau")`.
- `ui/dev.ts`: `BUREAU` is `"third_party/bureau/"`, and the two imports at the top come from
  `../third_party/bureau/tools/`.

Then, from your folder:

```sh
deno run -A --config third_party/bureau/deno.json build.ts --developer
deno run -A --config third_party/bureau/deno.json ui/dev.ts
```

Your editor needs the `deno.json` and `package.json` in
[Your editor and type checker](../../docs/integrating.md#your-editor-and-type-checker). Keep
`main.cpp`, `input.cpp`, the shape of `bridge.cpp` and `ui/main.tsx`; the rest is ducks.

## What is not tested

- **Windows**: it is written for Windows, but has not been built or run there yet. The checks
  on a pull request ([`package.yml`](../../.github/workflows/package.yml)) are to do both, on
  a software renderer.
- **Linux**: it was played on Ubuntu 24.04, by a script, on a software renderer. A real GPU,
  Wayland and other distributions were not tried.
- **By hand**: in every test a script presses the keys and moves the mouse
  ([`driver.cpp`](../../site/film/driver.cpp)), so nothing checks how a wheel or a trackpad
  feels, or what a second screen of another scale does.
- **Touch and controllers**: Bureau has both. This game sends it neither.
