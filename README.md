# Bureau

Write your C++ game's UI in React and TypeScript, and draw it in your own render
pass on Metal, Vulkan, Direct3D or OpenGL, with no browser in the way.

Save a component, and it changes in the running game: nothing is recompiled, and
what is on screen keeps its state.

It is the UI technology of [Microlandia](https://microlandia.city).
[The website](https://bureau.tubatuba.net) shows the kit, drawn by Bureau, and
[Integrating Bureau](docs/integrating.md) says how to put it in your game.
[Liquid Assets](examples/liquid_assets/README.md) is a small company game made with it, to
play, to read, and to start your own from.

## The problem

Player-facing UI is where a C++ game loses the most time for the least reward. A
real interface needs layout, text shaping in several scripts, translated strings
and plurals, focus, scrolling, animation, and navigation by mouse, touch,
keyboard and controller. Its state changes constantly and has to stay in step
with the game.

The usual options each give something up:

- **Immediate-mode libraries** are wonderful for debug tools and quick to start,
  but they leave layout, localised text and controller navigation of a shipping
  interface to you.
- **A retained toolkit of your own** can do all of it, after you have spent
  years writing it, and every change to a menu still means recompiling your
  game.
- **An embedded browser** gives you the web's tools, and with them a browser to
  ship, its memory and processes, and the work of compositing its output with
  your renderer and keeping its frames in step with yours.

React already solved the part that makes UI code hard: describe the screen as a
function of state, and let the library work out what changed. Bureau gives C++
games that model, and nothing else from the web.

## What Bureau is, and what it isn't

**Bureau is React, for real.** It runs the actual `react` package on a custom
reconciler, so hooks, context and the React Compiler all work, and you write
strictly typed TSX. You get the programming model and the type checker without
learning a new UI language.

**Bureau is a native UI engine.** Layout comes from Yoga, text from HarfBuzz and
FreeType with proper line breaking, and input, focus and scrolling are handled
in C++. It handles Latin, Cyrillic and CJK text, and formats numbers, dates and
plurals itself, because a game should not need a browser to say "3 coins" in
Polish.

**Bureau is a component kit.** Windows, dialogs, buttons, fields, selects, tabs,
lists, sheets, charts and meters, all driven by keyboard, mouse, touch and
controller, with on-screen glyphs that follow the pad in the player's hands.
They share a bevelled look and [Rathaus](tools/rathaus/), Bureau’s default UI
font. A single face covers the kit’s Latin, Cyrillic and East Asian text.
Those conventions get you started quickly, and they are made for changing: a file
of your own restates any colour, font, size or bevel, and Bureau’s updates leave it
alone ([your own looks](docs/integrating.md#your-own-looks)).

**Bureau is a small seam in your code.** You hold one C++ object, feed it input,
and draw what it gives you. TypeScript calls your C++ through functions you
register.

**It isn't a browser or a web view.** There is no HTML, CSS or DOM, and npm
packages that touch them will not run. Those are precisely the costs Bureau
exists to avoid, and the type checker rejects them, so you find out while
writing the code.

**It isn't React Native.** It shares a JavaScript engine with it, Hermes, but
draws no platform widgets. Every pixel goes through your renderer, so your UI
looks the same on every machine and sits correctly over your game.

**It isn't a renderer or an engine.** It owns no window, no GPU device and no
main loop, because your game already has those. It hands you textured quads and
you decide when they are drawn.

**It isn't Dear ImGui.** If you want a debug panel in five lines of C++, use an
immediate-mode library. Bureau needs a JavaScript engine in your game and a
TypeScript toolchain in your build, which is only worth it for an interface your
players will spend time in.

## Change it while the game runs

Save a component and it changes in the running game, which is neither rebuilt nor
restarted. The windows that are open stay open and keep their state, as with React
Native's Fast Refresh. It works for your components and for Bureau's own.

```
$ deno run -A --config third_party/bureau/deno.json ui/dev.ts
updated ui/Market.tsx
Market threw TypeError: Cannot read property 'price' of undefined
    at Market (ui/Market.tsx:20:38)
updated ui/Market.tsx
```

An edit that does not compile, or throws as it renders, leaves the last version on
screen, and says which file and line to look at. Microlandia's interface is written this way, with the
city running behind it, and a save is on screen there within 0.2 seconds. A bundle for
players takes no edits.

[Edit it while the game runs](docs/integrating.md#edit-it-while-the-game-runs) sets it
up. It is tested on a Mac, Linux and Windows. To try it on the example game, run
`deno task example` and save a file in `examples/liquid_assets/ui/`.

## How it works

Your TSX is compiled ahead of time. The game ships bytecode, not source.

```
ui/main.tsx ──> tools/bundle.ts ──> bundle.hbc
                React Compiler,      Hermes bytecode
                then hermesc
```

At run time the UI lives on a thread of its own, so a slow screen never holds up
your frame. The two threads meet only over immutable data.

```
        UI thread (Hermes)                     Your render thread
┌────────────────────────────────┐      ┌───────────────────────────────┐
│  React renders your components │      │  ui.pointer(), ui.key() ...   │──┐
│                 │              │      │                               │  │
│     commits, as a stream of    │      │  ui.takeFrame()               │  │
│     integers, into the view    │      │      │ newest display list    │  │
│                 │              │      │      │ and atlas pixels       │  │
│  layout (Yoga), text (HarfBuzz)│      │      v                        │  │
│  and painting into quads       │─────>│  backend.draw() in your pass  │  │
│                 ^              │      │                               │  │
│    events reach your handlers  │<─────│───────────────────────────────│<─┘
└────────────────────────────────┘      └───────────────────────────────┘
```

While you develop, a saved file can change the interface on screen, its state
kept, as React Native's Fast Refresh does. `tools/refresh_bundle.ts` writes a
bundle whose modules a running game can replace, and `tools/refresh_program.ts`
sends it the ones that changed through any call of yours that evaluates
JavaScript. Players' bundles hold none of this.

A frame of your game looks like this:

```cpp
auto frame = ui.takeFrame();
backend.upload(frame.uploads);
if (frame.list) list = std::move(frame.list);

// ...draw your game, then, in the same pass:
if (list) backend.draw(*list, encoder, pixelWidth, pixelHeight);

ui.refresh(nowMs);
```

And the other side of it:

```tsx
import { useState } from "react";
import { Box, Text } from "bureau/primitives";
import { Button } from "bureau/kit/Bureau.tsx";
import { render } from "bureau/kit/render.ts";

function Menu() {
  const [presses, setPresses] = useState(0);
  return (
    <Box direction="column">
      <Text>{`Pressed ${presses} times`}</Text>
      <Button onPress={() => setPresses(presses + 1)}>Press</Button>
    </Box>
  );
}

render(<Menu />);
```

A display list is a plain array of textured quads with their clips, so there is
one simple pipeline to draw it: premultiplied blending, one scissor per run. A
backend does that on your device, inside your pass:

| Your renderer | Target          | State                                                                                       |
| ------------- | --------------- | ------------------------------------------------------------------------------------------- |
| Metal         | `bureau_metal`  | Tested                                                                                      |
| OpenGL 3.3    | `bureau_opengl` | Tested on macOS and on llvmpipe, Mesa's software renderer; the ES 3.0 path has not been run |
| Vulkan        | `bureau_vulkan` | Tested on lavapipe, Mesa's software renderer                                                |
| Direct3D 11   | `bureau_d3d11`  | Built with MSVC, tested on WARP, Windows' software renderer                                 |
| Direct3D 12   | `bureau_d3d12`  | Built with MSVC, tested on WARP, Windows' software renderer                                 |

Microlandia ships Bureau on Metal, Direct3D 12 and 11, Vulkan and OpenGL ES
through its own renderer. This table covers the ready-made backends.

Each backend draws the same scene in `tests/backends/`, checked pixel by pixel against
values worked out by hand, so a backend that is new to your platform has a test
waiting for it. With a renderer of your own, `bureau::backends::batchesOf` gives
you the vertices and the runs to draw yourself.

To put it in your game, read [Integrating Bureau](docs/integrating.md). To see every
component, with the code that drew it, look at
[the library](https://bureau.tubatuba.net/library.html).

Bureau is MIT licensed. Its fonts and other third-party parts keep their own
terms: see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
