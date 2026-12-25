# Integrating Bureau

How to put Bureau in a C++ game: get the package, compile your TSX, draw the interface with
your renderer, change it while the game runs, and give it looks of your own.

## A small game

This is a whole small game's side of it, first in TypeScript and then in C++. The steps
that build it follow. [Liquid Assets](../examples/liquid_assets/README.md) is a game you can
play with those steps taken, for Windows, a Mac and Linux. It says in which order to read its
files, and how to start your own from them.

```tsx
// ui/main.tsx
import { useState } from "react";
import { Box, Text } from "bureau/primitives";
import { Button } from "bureau/kit/Bureau.tsx";
import { render } from "bureau/kit/render.ts";

const native = globalThis.__native as unknown as { startGame(): void };

function Menu() {
  const [presses, setPresses] = useState(0);
  return (
    <Box direction="column">
      <Text>{`Pressed ${presses} times`}</Text>
      <Button onPress={() => setPresses(presses + 1)}>Press</Button>
      <Button onPress={() => native.startGame()}>Start</Button>
    </Box>
  );
}

render(<Menu />);
```

```cpp
// game.mm: Objective-C++, for Metal, built with -fobjc-arc. With another backend
// this is plain C++. Paths are from the repository's root, so run it from there.
#import <Metal/Metal.h>

#include <atomic>

#include "bureau/backends/metal.h"
#include "bureau/bridge.h"
#include "bureau/ui.h"

std::atomic<bool> startPressed = false;

bureau::Ui::Options options;
options.bytecode = readBytes("build/ui/bundle.hbc");
options.tokens = readText("ui/tokens.json");
options.readAsset = [](const std::string& path) { return readText("assets" + path); };
options.width = 1280;             // the window, in points
options.height = 720;
options.scale = pixelsPerPoint;   // 2 on a Retina display
options.install = [&](facebook::jsi::Runtime& js, facebook::jsi::Object& native) {
  bureau::bridge::define(js, native, "startGame",
                         [&](facebook::jsi::Runtime&, const facebook::jsi::Value&,
                             const facebook::jsi::Value*, size_t) {
                           startPressed = true;  // on the UI's thread
                           return facebook::jsi::Value::undefined();
                         });
};
bureau::Ui ui(std::move(options));
ui.start();

bureau::MetalBackend backend((__bridge void*)device, MTLPixelFormatBGRA8Unorm);
std::shared_ptr<const bureau::DisplayList> list;

while (running) {
  if (startPressed.exchange(false)) game.start();

  // Your window's events, in points from its top left (bureau/input.h):
  ui.pointer(pointerEvent);
  ui.key(keyEvent);
  if (!text.empty()) ui.typed(text);  // the characters those keys typed
  if (resized) ui.resize(windowWidth, windowHeight, pixelsPerPoint);

  auto frame = ui.takeFrame();
  backend.upload(frame.uploads);
  if (frame.list) list = std::move(frame.list);

  // ...draw your game, then in the same pass, with the target's size in pixels:
  if (list) backend.draw(*list, (__bridge void*)encoder, pixelWidth, pixelHeight);

  ui.refresh(nowMs);
}
```

`readBytes` and `readText` are yours: a file as a `std::vector<std::uint8_t>` and as a
`std::string`. `readAsset` answers `std::nullopt` for a file you do not have.

The UI runs on a thread of its own, and calls the functions you register from there. Have
them leave word for your loop, as `startGame` does, rather than change the game. In the
other direction, `ui.post` runs a task of yours on the UI's thread.
[`bureau/ui.h`](../include/bureau/ui.h) describes the rest.

## Getting started

You need CMake 3.24 or later, Ninja, a C++20 compiler, Git and [Deno](https://deno.com),
which runs the TypeScript toolchain.

On a Mac, Hermes arrives built. On Linux and Windows, x86-64 only, the task below builds it
from source the first time, and that needs Python 3 and GNU Make as well. On Windows, use Visual Studio's
C++ compiler and get Make from [MSYS2](https://www.msys2.org): run `pacman -S --needed make`
in its shell, and set `MSYS2_ROOT` if it is not in `C:\msys64`.

Each commit of `main` that passes its tests on Linux and Windows is published as a package. Copy the
newest into your repository:

```sh
mkdir -p third_party
curl -L https://github.com/explodi/bureau/releases/latest/download/bureau.tar.gz |
  tar -xz -C third_party
```

That makes `third_party/bureau`, and replacing the folder updates it. `bureau.json`,
beside the archive, names its version, commit and SHA-256. A version's package stays
at `releases/download/<version>/bureau.tar.gz`, and its bytes never change. The last
number of a version is how many commits `main` had, so a later package has a higher one.

From Bureau's folder, fetch Hermes, then write out the looks and compile your TSX:

```sh
cd third_party/bureau
deno task hermes                                    # the pinned Hermes, once
deno task tokens ../../ui/tokens.json               # the looks, as JSON
deno task bundle ../../ui/main.tsx ../../build/ui   # your TSX, as bytecode
```

That writes `ui/tokens.json` and `build/ui/bundle.hbc`. The bundler empties its output
folder first, so keep nothing else there.

Then, in your CMake project:

```cmake
project(game LANGUAGES C CXX)
if(APPLE)
  enable_language(OBJC)     # for a window library such as GLFW or raylib
  enable_language(OBJCXX)   # for a game that draws with Metal
endif()
add_executable(game game.mm)
target_compile_features(game PRIVATE cxx_std_20)
target_compile_options(game PRIVATE $<$<COMPILE_LANGUAGE:OBJCXX>:-fobjc-arc>)

add_subdirectory(third_party/bureau)
target_link_libraries(game PRIVATE bureau_js bureau_metal)
# On Apple, Hermes is a framework. This runs the game from its build tree.
set_target_properties(game PROPERTIES BUILD_RPATH "${BUREAU_HERMES_FRAMEWORKS}")
```

On a Mac, leave both languages on in a game that draws with OpenGL too. Bureau turns on
Objective-C++ in its own folder, and a window library brings Objective-C of its own: with
neither named at the top, CMake stops at a `CMAKE_OBJCXX_` variable that is missing, and with
`OBJCXX` alone it compiles the library's files as Objective-C++, which fails.

Bureau's own fonts and icons are asked for through `Options::readAsset` too, by paths such
as `/fonts/Rathaus-Regular.ttf`. Copy what is inside its `assets/` into your game's:

```sh
mkdir -p assets
cp -R third_party/bureau/assets/. assets/
```

Buttons with no words on them mean that the fonts were not found.

Hermes is built for Windows' release runtime, `/MD`, so your game must use it too, in Debug as
well: set `CMAKE_MSVC_RUNTIME_LIBRARY` to `MultiThreadedDLL`.

A game that reads its pictures and typefaces into memory ahead of time says which it
holds with `Options::holdsAsset`. A file it does not hold yet is then read on a thread
of the UI's own and drawn once it arrives, so a slow disk does not hold the interface.
Until then the view lays the picture out at no size and sets no text in the face: give
a picture whose place matters its `width` and `height`.

### Your editor and type checker

The bundler knows Bureau's import names by itself. Your editor and `deno check` need them
written down, with React and the JSX settings. In your repository's root, `deno.json`:

```json
{
  "nodeModulesDir": "auto",
  "imports": {
    "platform": "./third_party/bureau/kit/native_platform.ts",
    "bureau/host": "./third_party/bureau/kit/primitives/host.ts",
    "bureau/jsx-runtime": "./third_party/bureau/kit/primitives/jsx-runtime.ts",
    "bureau/primitives": "./third_party/bureau/kit/primitives/primitives.ts",
    "bureau/looks": "./third_party/bureau/kit/looks.ts",
    "bureau/pad_actions": "./third_party/bureau/kit/input/pad_actions.ts",
    "bureau/kit/": "./third_party/bureau/kit/"
  },
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "jsx": "react-jsx",
    "jsxImportSource": "bureau",
    "lib": ["esnext", "deno.window", "deno.unstable"],
    "types": [
      "npm:@types/react@19",
      "./third_party/bureau/kit/native_runtime.d.ts"
    ]
  }
}
```

And `package.json`, with the versions in Bureau's own:

```json
{
  "private": true,
  "dependencies": { "react": "19.3.0", "react-reconciler": "0.34.0" },
  "devDependencies": {
    "@types/react": "^19.3.0",
    "@types/react-reconciler": "^0.34.0"
  }
}
```

Then `deno check ui/main.tsx` checks your UI.

### A build you ship

Ship `bundle.hbc`, `tokens.json` and your assets, with Bureau's among them. Bundle without
`--developer`, and leave `BUREAU_INSPECTOR` off. Keep the `.map` files the bundler writes, to
read a stack from a player's log.

On Linux and Windows, Hermes is linked into the game. On Windows the game also needs the Visual
C++ runtime, which not every player has: put its DLLs beside the game
([the example's `CMakeLists.txt`](../examples/liquid_assets/CMakeLists.txt) does), or have your
installer run Microsoft's. On a Mac Hermes is a framework, which goes into the app:

```cmake
set_target_properties(game PROPERTIES
  MACOSX_BUNDLE ON INSTALL_RPATH "@executable_path/../Frameworks")
install(TARGETS game BUNDLE DESTINATION .)
install(DIRECTORY "${BUREAU_HERMES_FRAMEWORKS}/hermesvm.framework"
  DESTINATION game.app/Contents/Frameworks USE_SOURCE_PERMISSIONS)
```

Sign the framework, and then the app. An app opened from the Finder does not start in your
repository, so have it read its files from inside its bundle.

### One Xcode project for several Apple platforms

A project that configures once and lets each app pick its SDK turns on
`BUREAU_APPLE_ANY_SDK` before it adds Bureau, and calls `bureau_hermes_by_sdk` for
each app. The app then finds the Hermes for its SDK when it builds, and carries a
signed copy of it.

```cmake
set(BUREAU_APPLE_ANY_SDK ON)
set_property(GLOBAL PROPERTY XCODE_EMIT_EFFECTIVE_PLATFORM_NAME ON)
add_subdirectory(third_party/bureau)
target_link_libraries(game_ios PRIVATE bureau_js)
bureau_hermes_by_sdk(game_ios)
```

[`tests/apple_any_sdk`](../tests/apple_any_sdk/CMakeLists.txt) is such a game, and
its first lines say how to build it.

## Edit it while the game runs

Save a component and it changes in the running game. The windows that are open stay
open, components keep their state, and the game behind them plays on, as with React
Native's Fast Refresh. It works for your own TSX and for Bureau's `kit/`.

A bundle made for this holds each source file as a module of its own. A script beside
your game watches the files and sends it the modules that changed, through the debugger
that a developer build opens. This is tested on a Mac, Linux and Windows.

To see it before you set it up, run `deno task example` in Bureau's folder and save a file in
`examples/liquid_assets/ui/`.

### In the game

Configure the developer build with `-DBUREAU_INSPECTOR=ON`. It links the Hermes that can
compile JavaScript as it runs, which a player's build does without. Then say where the
bundle is, and add a function that loads it again, for the edits that need the whole UI to
start over:

```cpp
bureau::Ui* liveUi = nullptr;
options.debugBundle = "build/ui/bundle.hbc";
options.install = [&](facebook::jsi::Runtime& js, facebook::jsi::Object& native) {
  // ...your own functions, then:
  bureau::bridge::define(js, native, "reloadUi",
                         [&](facebook::jsi::Runtime&, const facebook::jsi::Value&,
                             const facebook::jsi::Value*, size_t) {
                           liveUi->reload(readBytes("build/ui/bundle.hbc"),
                                          readText("ui/tokens.json"));
                           return facebook::jsi::Value::undefined();
                         });
};
bureau::Ui ui(std::move(options));
liveUi = &ui;
```

In the TSX, keep components out of the entry, which is the one file of yours that always
starts the UI over. `RefreshNotice` shows an edit that failed. In a bundle for players
there is no `__refresh`, and so no notice.

```tsx
// ui/main.tsx
import { Frame } from "bureau/kit/Bureau.tsx";
import { RefreshNotice } from "bureau/kit/refresh/RefreshNotice.tsx";
import { render } from "bureau/kit/render.ts";
import { Menu } from "./Menu.tsx";

render(
  <Frame>
    <Menu />
    {globalThis.__refresh && <RefreshNotice runtime={globalThis.__refresh} />}
  </Frame>,
);
```

### Beside it

This script writes the bundle, launches the game and keeps the two in step. The names at
its top are the ones to change for your game.

```ts
// ui/dev.ts
import { dirname, fromFileUrl, join } from "@std/path";
import { RefreshBundle } from "../third_party/bureau/tools/refresh_bundle.ts";
import { refreshProgram } from "../third_party/bureau/tools/refresh_program.ts";

const ROOT = fromFileUrl(new URL("../", import.meta.url));
const GAME = join(ROOT, "build/game");
const OUTPUT = join(ROOT, "build/ui");
const BUREAU = "third_party/bureau/";
const KIT = `${BUREAU}kit/`;

/** What Bureau's import names lead to; a file of your own goes here too. */
const NAMES: Record<string, string> = {
  "platform": `${KIT}native_platform.ts`,
  "bureau/host": `${KIT}primitives/host.ts`,
  "bureau/primitives": `${KIT}primitives/primitives.ts`,
  "bureau/jsx-runtime": `${KIT}primitives/jsx-runtime.ts`,
  "bureau/pad_actions": `${KIT}input/pad_actions.ts`,
  "bureau/looks": `${KIT}looks.ts`,
};

/** Files, or the start of their paths, that need the UI to start over: what runs
 * once as it starts, and the looks, which the view reads from tokens.json. */
const STARTS_OVER = [
  "ui/main.tsx",
  NAMES["bureau/looks"]!,
  `${KIT}tokens.ts`,
  `${KIT}native_`,
  `${KIT}platform.ts`,
  `${KIT}render.ts`,
  `${KIT}refresh/`,
  `${KIT}primitives/host.ts`,
  `${KIT}primitives/ops.ts`,
  `${KIT}primitives/reconciler.ts`,
];

const bundle = new RefreshBundle({
  root: ROOT,
  entry: "ui/main.tsx",
  resolve(specifier, importer) {
    if (specifier.startsWith(".")) return join(dirname(importer), specifier);
    const path = NAMES[specifier] ?? specifier.replace(/^bureau\/kit\//, KIT);
    return path === specifier ? specifier : join(ROOT, path);
  },
  isFixed: (id) => STARTS_OVER.some((start) => id.startsWith(start)),
  holders: [],
  define: {
    "process.env.NODE_ENV": '"development"',
    "__DEVELOPER_BUILD__": "true",
  },
  env: {},
});

/** Writes the bundle and the looks, for a UI that starts. */
async function write() {
  await bundle.write(OUTPUT);
  const looks = join(ROOT, NAMES["bureau/looks"]!);
  const tokens = join(ROOT, "ui/tokens.json");
  await new Deno.Command(Deno.execPath(), {
    args: ["run", "-A", "tools/tokens.ts", tokens, "--looks", looks],
    cwd: join(ROOT, BUREAU),
  }).spawn().status;
}

await bundle.read();
await write();

// Port 0 is any free one. The game says which on stderr, so the edits can reach no
// other game that has a debugger open.
const game = new Deno.Command(GAME, {
  cwd: ROOT,
  env: { BUREAU_INSPECT_PORT: "0" },
  stderr: "piped",
}).spawn();
game.status.then(({ code }) => Deno.exit(code));
const [shown, read] = game.stderr.tee();
shown.pipeTo(Deno.stderr.writable);

async function debuggerAddress(): Promise<string> {
  let said = "";
  for await (const text of read.pipeThrough(new TextDecoderStream())) {
    said += text;
    const at = said.match(/\[Hermes DevTools\] http:\/\/(\S+)\/json\/list\s/);
    if (at) return `ws://${at[1]}/devtools/page/bureau`;
  }
  throw new Error("The game opened no debugger");
}
const socket = new WebSocket(await debuggerAddress());
await new Promise((open) => socket.onopen = open);

const waiting = new Map<number, (answer: any) => void>();
socket.onmessage = ({ data }) => {
  const answer = JSON.parse(data);
  waiting.get(answer.id)?.(answer);
  waiting.delete(answer.id);
};

let lastId = 0;
/** Runs source in the game and answers its value. */
async function evaluate(source: string): Promise<unknown> {
  const id = ++lastId;
  // Hermes reads the message's characters beyond the BMP wrongly unless escaped.
  const expression = source.replace(
    /[\u0080-\uffff]/g,
    (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  const { result, error } = await new Promise<any>((answered) => {
    waiting.set(id, answered);
    const params = { expression, returnByValue: true };
    socket.send(JSON.stringify({ id, method: "Runtime.evaluate", params }));
  });
  const thrown = error?.message ?? result.exceptionDetails?.text;
  if (thrown) throw new Error(thrown);
  return result.result.value;
}

async function update() {
  const done = await refreshProgram(bundle, evaluate);
  if (done.kind === "failed") console.error(done.message);
  if (done.kind === "updated") {
    console.log("updated", done.modules.join(", ") || "the screen");
  }
  if (done.kind === "restart") {
    await write();
    await evaluate("(__native.reloadUi(), true)");
    // What is asked while the UI starts over is never answered: ask until it is.
    const later = () => new Promise((soon) => setTimeout(soon, 200));
    while (!await Promise.race([evaluate("true"), later()]));
    console.log("started the UI over for", done.because);
  }
}

let updated = Promise.resolve();
let saving: ReturnType<typeof setTimeout> | undefined;
for await (const _ of Deno.watchFs([join(ROOT, "ui"), join(ROOT, KIT)])) {
  // An editor's save is several events.
  clearTimeout(saving);
  saving = setTimeout(() => {
    updated = updated.then(update)
      .catch(({ message }) => console.error(message));
  }, 20);
}
```

Run it with Bureau's configuration, from your repository's root:

```sh
deno run -A --config third_party/bureau/deno.json ui/dev.ts
```

It uses the debugger only to evaluate JavaScript. If your game already has a way to do
that, such as a console, hand `refreshProgram` a function that calls it.

### What an edit changes

| You save                                       | What happens                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| A component                                    | It changes in place and keeps its state; its effects run again      |
| A component whose hooks changed                | It mounts afresh                                                    |
| A helper, a constant, a string                 | Everything on screen renders with the new value and keeps its state |
| The entry, the looks, a new npm package        | The UI starts over, in the same game                                |
| A file that makes a class                      | The UI starts over, in the same game                                |
| What does not compile, or throws as it renders | The last version stays, and the notice names the file and line      |
| C++                                            | Nothing, until you build and launch the game again                  |

An exception in an event handler, such as `onPress`, is not the edit's failure: the edit
stays, the exception goes to the game's error output, and the UI plays on. From a timer, its
stack counts the lines of the compiled module and not of your file.

A component that holds objects made by other modules, such as one that owns a renderer,
can be named in `holders`, as `{ component: "ui/Map.tsx", holds: ["ui/map/"] }`. It then
mounts afresh when one of those modules changes, and the rest of the UI keeps its state.

## Backends

A backend draws a display list into your own pass, with your own device. Link
the one you use. Each header says how, in a few lines.

| Renderer    | Target          | Header                     | Tested on                                                      |
| ----------- | --------------- | -------------------------- | -------------------------------------------------------------- |
| Metal       | `bureau_metal`  | `bureau/backends/metal.h`  | A Mac                                                          |
| OpenGL 3.3  | `bureau_opengl` | `bureau/backends/opengl.h` | A Mac, and llvmpipe on Linux; the ES 3.0 path has not been run |
| Vulkan      | `bureau_vulkan` | `bureau/backends/vulkan.h` | lavapipe, on Linux                                             |
| Direct3D 11 | `bureau_d3d11`  | `bureau/backends/d3d11.h`  | WARP, on Windows                                               |
| Direct3D 12 | `bureau_d3d12`  | `bureau/backends/d3d12.h`  | WARP, on Windows                                               |

llvmpipe, lavapipe and WARP are software renderers, so only the tests on a Mac use a real GPU.
To try a backend on your own machine, build Bureau itself and run its test:
`bureau_metal_tests`, `bureau_opengl_tests`, `bureau_vulkan_tests` or `bureau_d3d_tests`. The
Vulkan one uses the system's loader, or the library `BUREAU_VULKAN_LIBRARY` names.

A renderer of your own needs one pipeline: textured quads, premultiplied
blending, one scissor per run. `bureau::backends::batchesOf`
(`bureau/backends/quads.h`) gives you the vertices and the runs. Draw into a
UNORM target, not an sRGB one: the UI's colours are sRGB-encoded already and
blend in that encoding.

### A renderer with little texture memory

A renderer like a console's, with small pages and no way to blend a glyph's edge,
changes three of `Ui::Options`. Left alone, nothing changes.

| Option            | Default            | What it does                                             |
| ----------------- | ------------------ | -------------------------------------------------------- |
| `atlasSize`       | `kAtlasSize`       | The side of an atlas page, in texels                     |
| `atlasPageBudget` | `kAtlasPageBudget` | The pages the atlas holds before a frame bakes afresh    |
| `monochromeText`  | `false`            | One bit of coverage per pixel, with pens on whole pixels |

Each `AtlasUpload` says its page's side in `pageSize`, and every backend makes
pages that size. The Vulkan and Direct3D 12 backends hold `kAtlasPageBudget` pages
at most. A frame that alone bakes past the budget still raises it, as it does at
the default size. Monochrome text is clearest in a pixel font at its own size.

## Writing the UI

- **Primitives** (`bureau/primitives`): `Box`, `Text`, `Image`, `Scroll`,
  `Field`, `Plot`, `Layer` and `InputGlyph`. Everything on screen is one of
  these. `InputGlyph` draws a key, a pad's button or a stick by its shape, at
  six named sizes.
- **The kit** (`bureau/kit/`): `Window`, `Dialog`, `Button`, `TextField`,
  `Select`, `Tabs`, `List`, `Sheet`, `Chart`, `Meter` and more, each keyboard
  and controller driven.
- **The game behind the UI**: to hear the mouse where it misses the UI, put a box the size of
  the window behind everything, and hand its node to `__native.setSurface`, as
  `nodeRef={(node) => native.setSurface(node?.id ?? 0)}`. `Options::surfacePointer` is then
  called on the UI's thread with `"down"`, `"move"`, `"up"` and `"wheel"` for what the mouse
  does there. It also hears `"leave"` when the pointer goes over the UI, and `"upAnywhere"` for
  every release. Touches do not come this way.
- **Looks** (`kit/tokens.ts`) are named data: colours, bevels, type styles, and
  they are made for changing. See [Your own looks](#your-own-looks).
- **Text** (`bureau/kit/i18n/i18n.ts`): ICU MessageFormat, with number, date and
  plural formatting built in, since Hermes carries no `Intl`.
- **Controllers** (`bureau/kit/input/useGamepad.ts`): named actions, not
  buttons. Send pad state with `ui.gamepads(json)`. A game with more actions
  keeps a table of its own: copy `kit/input/pad_actions.ts`, import its types from
  `bureau/kit/input/pad_types.ts`, and add yours to `PAD_ACTIONS`. Give it to the bundler
  with `--pad-actions ../../ui/pad_actions.ts`, and map `bureau/pad_actions` to it for the
  type checker.
- **Typing**: `ui.key` carries the keys and `ui.typed` the characters they typed, which most
  window libraries report apart. An input method's unfinished text goes to `ui.compose`.
  Copy, cut and paste work once you set `Options::readClipboard` and `writeClipboard`,
  which are called on the UI's thread.
- **The machine** (`platform`): `kit/native_platform.ts` covers it. A game with
  more to offer, such as saved settings, adds `storageGet`, `storageSet` and
  `storageRemove` to `__native`, or writes a platform of its own (`kit/platform.ts` says
  what the kit needs), gives it to the bundler with `--platform ../../ui/platform.ts`, and
  maps `platform` to it for the type checker.
- **Pictures**: `LoadingState` shows the picture your assets hold at
  `/img/hourglass.gif`, and only its words if there is none. Bureau reads PNG, JPEG and SVG
  but not GIF. It goes by a file's contents, so put a PNG or JPEG at that path, whatever
  its name says. It stands still.
- **Sounds**: controls call a player you hand to `setKitSoundPlayer`
  (`kit/sounds.ts`). Without one they are silent.

There is no HTML, CSS or DOM. `bureau_lint_plugin.ts` catches what the types
cannot.

### Your own looks

Bureau's looks are a starting point. Keep a file of your own that names only what
you change, and leave Bureau's folder alone, so that replacing it still updates it:

```ts
// ui/looks.ts
import type { Looks } from "bureau/kit/tokens.ts";

export default {
  palette: { red: "#c1121f" },
  chromes: { light: { inks: { titlebar: "db32-purple-dark" } } },
  controls: { standard: { height: 40 } },
  faces: [{ family: "Jacquard", source: "/fonts/Jacquard.ttf" }],
  fonts: { default: { ui: ["Jacquard"], primary: ["Jacquard"] } },
} satisfies Looks;
```

Give it to both tools, as some looks are read by the view and some by the kit:

```sh
deno task tokens ../../ui/tokens.json --looks ../../ui/looks.ts
deno task bundle ../../ui/main.tsx ../../build/ui --looks ../../ui/looks.ts
```

`Looks` lists everything a file can hold. Colours, sizes, states and type styles
take the members you name and keep the rest; a list, such as a bevel's lines, is
replaced whole. `faces` adds typefaces to Bureau's, and your assets hold their files.
The type knows every name, so your editor catches a misspelt one, and `deno task tokens`
refuses an entry Bureau does not have. The file changes Bureau's names and adds none: a
component of your own wears the ones there are.

If your own Deno project imports the kit, map `bureau/looks` to your file, or to
`kit/looks.ts` if you have none, as `deno.json` here does.

## Debugging

Configure with `-DBUREAU_INSPECTOR=ON`, bundle with `--developer`, set
`Options::debugBundle` to the bundle's path, and launch with
`BUREAU_INSPECT_PORT=9223`. Add `localhost:9223` in `chrome://inspect`:
breakpoints land in your TSX.

An exception in the TSX, and what it writes with `console`, go to the program's
error output. `Options::onError` is given such an exception too, for a game with no console to
show it. So is what an `async` handler throws, or any promise that rejects with nothing to catch
it, up to two seconds later: until then something may still catch it. `[js] Hermes bytecode is
too short` means that the game did not find the bundle. A screen with nothing on it, and no
error, means that it did not find the looks.

## Developing Bureau

```sh
deno task hermes                 # once
deno task check
deno task bundle:tests           # once, and again after changing the kit
cmake -S . -B build -G Ninja && cmake --build build
ctest --test-dir build --output-on-failure
deno task test
```

The first configure fetches the pinned commits in
`third_party/dependencies.cmake`.

Live reload is tested in a build of its own, with the inspector. The test takes `ui/dev.ts`
from this guide, launches a small game with it and edits the game's interface:

```sh
cmake -S . -B build/live -G Ninja -DBUREAU_INSPECTOR=ON
cmake --build build/live --target bureau_live_game
ctest --test-dir build/live --output-on-failure -R bureau_live_tests
```

The example game is played by a script, in a window that stays hidden. The test fails when
the town or the interface is missing from the picture it leaves in `build/film/town.png`:

```sh
cmake -S site/film -B build/film -G Ninja -DBUREAU_INSPECTOR=ON
cmake --build build/film
deno run -A tests/example/play.ts
```

The website in `site/` shows every component as a picture Bureau draws of
itself. Each picture is a specimen in `site/specimens/`: a function that
renders the component, and the words the library sets beside it.

```sh
deno task site:pictures          # every picture, through the Metal backend (a Mac)
deno task site:pictures button   # one, by its id
deno task site                   # the pages, into site/dist/
```
