/**
 * The home page: what Bureau is, for a developer deciding whether their game's
 * interface should be written in it. Its words follow the README's.
 */
import { type Html, html } from "../html.ts";
import { highlight } from "../highlight.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import { looksBand } from "./looks.ts";
import { playgrounds } from "./play.ts";
import type { SpecimenGroup } from "../specimens/specimen.ts";

const TSX = `import { useState } from "react";
import { Box, Text } from "bureau/primitives";
import { Button } from "bureau/kit/Bureau.tsx";
import { render } from "bureau/kit/render.ts";

function Menu() {
  const [presses, setPresses] = useState(0);
  return (
    <Box direction="column">
      <Text>{\`Pressed \${presses} times\`}</Text>
      <Button onPress={() => setPresses(presses + 1)}>Press</Button>
    </Box>
  );
}

render(<Menu />);`;

const CPP = `auto frame = ui.takeFrame();
backend.upload(frame.uploads);
if (frame.list) list = std::move(frame.list);

// ...draw your game, then, in the same pass:
if (list) backend.draw(*list, encoder, width, height);

ui.refresh(nowMs);`;

const GET =
  `curl -L https://github.com/explodi/bureau/releases/latest/download/bureau.tar.gz |
  tar -xz -C third_party`;

const TASKS = `cd third_party/bureau
deno task hermes                                    # the pinned Hermes, once
deno task tokens ../../ui/tokens.json               # the looks, as JSON
deno task bundle ../../ui/main.tsx ../../build/ui   # your TSX, as bytecode`;

const CMAKE = `add_subdirectory(third_party/bureau)
target_link_libraries(game PRIVATE bureau_js bureau_metal)`;

const BACKENDS: [string, string, string, "tested" | "partly" | "written"][] = [
  ["Metal", "bureau_metal", "Tested", "tested"],
  [
    "OpenGL 3.3",
    "bureau_opengl",
    "Tested on macOS; the ES 3.0 path has not been run",
    "partly",
  ],
  [
    "Vulkan",
    "bureau_vulkan",
    "Tested on lavapipe, Mesa's software renderer",
    "tested",
  ],
  [
    "Direct3D 11",
    "bureau_d3d11",
    "Built with MSVC, tested on WARP, Windows' software renderer",
    "tested",
  ],
  [
    "Direct3D 12",
    "bureau_d3d12",
    "Built with MSVC, tested on WARP, Windows' software renderer",
    "tested",
  ],
];

const IS: [string, string][] = [
  [
    "Bureau is React, for real.",
    "It runs the actual react package on a custom reconciler, so hooks, context and the React Compiler all work, and you write strictly typed TSX. You get the programming model and the type checker without learning a new UI language.",
  ],
  [
    "Bureau is a native UI engine.",
    'Layout comes from Yoga, text from HarfBuzz and FreeType with proper line breaking, and input, focus and scrolling are handled in C++. It handles Latin, Cyrillic and CJK text, and formats numbers, dates and plurals itself, because a game should not need a browser to say "3 coins" in Polish.',
  ],
  [
    "Bureau is a component kit.",
    "Windows, dialogs, buttons, fields, selects, tabs, lists, sheets, charts and meters, all driven by keyboard, mouse, touch and controller, with on-screen glyphs that follow the pad in the player's hands. They share a distinctive bevelled look, defined as data you can change.",
  ],
  [
    "Bureau is a small seam in your code.",
    "You hold one C++ object, feed it input, and draw what it gives you. TypeScript calls your C++ through functions you register.",
  ],
];

const ISNT: [string, string][] = [
  [
    "It isn't a browser or a web view.",
    "There is no HTML, CSS or DOM, and npm packages that touch them will not run. Those are precisely the costs Bureau exists to avoid, and the type checker rejects them, so you find out while writing the code.",
  ],
  [
    "It isn't React Native.",
    "It shares a JavaScript engine with it, Hermes, but draws no platform widgets. Every pixel goes through your renderer, so your UI looks the same on every machine and sits correctly over your game.",
  ],
  [
    "It isn't a renderer or an engine.",
    "It owns no window, no GPU device and no main loop, because your game already has those. It hands you textured quads and you decide when they are drawn.",
  ],
  [
    "It isn't Dear ImGui.",
    "If you want a debug panel in five lines of C++, use an immediate-mode library. Bureau needs a JavaScript engine in your game and a TypeScript toolchain in your build, which is only worth it for an interface your players will spend time in.",
  ],
];

/** The pictures the kit's section lays out, by specimen id, if drawn. */
const MOSAIC = [
  "program-window",
  "chart-stacked",
  "settings",
  "sheet",
  "prompt-styles",
  "menu-bar",
  "gamepad-keyboard-ja",
  "card-hint",
];

const LANGUAGES: [string, string][] = [
  ["en", "English"],
  ["pl", "Polish"],
  ["ru", "Russian"],
  ["ja", "Japanese"],
  ["zh", "Chinese"],
];

function code(text: string, language: string, label: string): Html {
  return html`<figure class="code-well">
  <figcaption>${label}</figcaption>
  <pre><code>${highlight(text, language)}</code></pre>
</figure>`;
}

function hero(path: string, pictures: Pictures): Html {
  const quads = pictures.has("hero-quads");
  // How many quads the renderer was handed for the frame, written beside it.
  const counted = pictures.read("hero-quads.json") as
    | { quads: number; clips: number }
    | undefined;
  const handed = counted
    ? `${
      counted.quads.toLocaleString("en")
    } textured quads in order, each with one of ${counted.clips} clips`
    : "textured quads, in order, each with its clip";
  return html`
    <section class="hero" aria-labelledby="hero-title">
      <h1 id="hero-title">Write your C++ game's UI in React</h1>
      <div class="hero-foot">
        <p class="lead">
          Bureau draws it in your own render pass, on Metal, Vulkan, Direct3D or
          OpenGL, with no browser in the way.
        </p>
        <div>
          <p class="keys">
            <a class="key" href="${href(
              path,
              "docs/integrating.html",
            )}">Read the guide</a>
            <a class="key" href="${href(
              path,
              "library.html",
            )}">Browse the kit</a>
          </p>
          <p class="hero-note">
            MIT licensed, and the interface of
            <a href="https://microlandia.city">Microlandia</a>.
          </p>
        </div>
      </div>
      <figure class="hero-figure">
        <div class="xray" ${quads
          ? html`
            data-xray
          `
          : ""}>
          ${pictures.tag(
            path,
            "hero",
            "A game's screen drawn by Bureau: a budget window, a district instrument and controller prompts over a city map.",
            { eager: true, className: "xray-ui" },
          )}
          ${quads
            ? html`
              <div class="xray-quads" aria-hidden="true">${pictures.tag(
                path,
                "hero-quads",
                "",
                {
                  eager: true,
                },
              )}</div>
              <input class="xray-handle" type="range" min="0" max="100" value="58"
                aria-label="How much of the display list to show">
            `
            : ""}
        </div>
        <figcaption>
          A screen drawn by Bureau through its Metal backend.${quads
            ? ` Drag across it to see what your renderer is handed for the frame: ${handed}.`
            : ""}
        </figcaption>
      </figure>
    </section>
  `;
}

export function homePage(
  groups: SpecimenGroup[],
  pictures: Pictures,
  components: Set<string>,
): Page {
  const path = "index.html";
  const specimens = groups.flatMap((group) => group.specimens);
  const titled = new Map(specimens.map((each) => [each.id, each]));
  const mosaic = MOSAIC.filter((id) => titled.has(id) && pictures.has(id));
  return {
    path,
    title: "Bureau: write your C++ game's UI in React",
    description:
      "Write your C++ game's UI in React and TypeScript, and draw it in your own render pass on Metal, Vulkan, Direct3D or OpenGL, with no browser in the way.",
    section: "home",
    scripts: ["xray.js", "play.js"],
    body: html`
      ${hero(path, pictures)}

      <section class="band band-problem" aria-labelledby="problem-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="problem-title">The interface is where a game loses its time</h2>
            <p>
              Player-facing UI is where a C++ game loses the most time for the least
              reward. A real interface needs layout, text shaping in several scripts,
              translated strings and plurals, focus, scrolling, animation, and
              navigation by mouse, touch, keyboard and controller. Its state changes
              constantly and has to stay in step with the game.
            </p>
          </div>
          <ul class="options">
            <li>
              <h3>Immediate-mode libraries</h3>
              <p>are wonderful for debug tools and quick to start, but they leave
              layout, localised text and controller navigation of a shipping
              interface to you.</p>
            </li>
            <li>
              <h3>A retained toolkit of your own</h3>
              <p>can do all of it, after you have spent years writing it, and every
              change to a menu still means recompiling your game.</p>
            </li>
            <li>
              <h3>An embedded browser</h3>
              <p>gives you the web's tools, and with them a browser to ship, its
              memory and processes, and the work of compositing its output with your
              renderer and keeping its frames in step with yours.</p>
            </li>
          </ul>
          <p class="turn">
            React already solved the part that makes UI code hard: describe the
            screen as a function of state, and let the library work out what
            changed. Bureau gives C++ games that model, and nothing else from the web.
          </p>
        </div>
      </section>

      <section class="band" aria-labelledby="sides-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="sides-title">Both sides of it</h2>
            <p>
              The interface is TSX, compiled ahead of time to Hermes bytecode: the
              game ships bytecode, not source. The game holds one C++ object, feeds
              it input, and each frame takes the newest display list and draws it in
              the pass it already has.
            </p>
          </div>
          <div class="sides">
            ${code(TSX, "tsx", "ui/main.tsx")}
            ${code(CPP, "cpp", "A frame of your game")}
          </div>
        </div>
      </section>

      <section class="band band-threads" aria-labelledby="threads-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="threads-title">Two threads that meet over immutable data</h2>
            <p>
              At run time the UI lives on a thread of its own, so a slow screen
              never holds up your frame. React commits into the view as a stream of
              integers; the view lays out with Yoga, sets text with HarfBuzz and
              paints into quads. Your render thread takes the newest list when it
              draws.
            </p>
          </div>
          <ol class="threads" aria-label="One frame, from your input to your pass">
            <li class="thread thread-ui">
              <h3>UI thread, in Hermes</h3>
              <ol>
                <li>React renders your components</li>
                <li>Commits, as a stream of integers, into the view</li>
                <li>Layout (Yoga), text (HarfBuzz) and painting into quads</li>
                <li>Events reach your handlers</li>
              </ol>
            </li>
            <li class="thread thread-game">
              <h3>Your render thread</h3>
              <ol>
                <li><code>ui.pointer()</code>, <code>ui.key()</code>: input goes in</li>
                <li><code>ui.takeFrame()</code>: the newest display list and atlas pixels</li>
                <li><code>backend.draw()</code> in your own pass</li>
                <li><code>ui.refresh(nowMs)</code>: the UI's animation frames</li>
              </ol>
            </li>
          </ol>
        </div>
      </section>

      <section class="band band-ledger" aria-labelledby="ledger-title">
        <div class="band-row">
          <h2 id="ledger-title">What Bureau is, and what it isn't</h2>
          <div class="ledger">
            <ul class="ledger-is">
              ${IS.map(([lead, text]) =>
                html`
                  <li>
                    <h3>${lead}</h3>
                    <p>${text}</p>
                  </li>
                `
              )}
            </ul>
            <ul class="ledger-isnt">
              ${ISNT.map(([lead, text]) =>
                html`
                  <li>
                    <h3>${lead}</h3>
                    <p>${text}</p>
                  </li>
                `
              )}
            </ul>
          </div>
        </div>
      </section>

      <section class="band band-primitives" aria-labelledby="primitives-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="primitives-title">Eight primitives, and everything else</h2>
            <p>
              A primitive is one element the native view lays out, draws and hears
              itself. Every component in the kit is made out of these eight, and so
              is anything you make. Pick one and play with it: every picture
              here was drawn by Bureau.
            </p>
          </div>
          ${playgrounds(path, pictures)}
          <p class="keys">
            <a class="key" href="${href(
              path,
              "primitives.html",
            )}">All eight, prop by prop</a>
          </p>
        </div>
      </section>

      <section class="band band-kit" aria-labelledby="kit-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="kit-title">A kit with a look of its own</h2>
            <p>
              ${components
                .size} components share a bevelled look, and
              the look is data: inks, bevel recipes, type styles and animations in
              one token table you can change. Two chromes come with it, light for the
              windows a player opens and dark for the instruments kept over the game.
            </p>
            <p
              class="keys"><a class="key" href="${href(
                path,
                "library.html",
              )}">See the whole kit</a></p>
          </div>
          <ul class="mosaic">
            ${mosaic.map((id) =>
              html`<li><a href="${href(path, `library.html#${id}`)}">${
                pictures.tag(
                  path,
                  id,
                  `${titled.get(id)!.title}, drawn by Bureau`,
                )
              }<span>${titled.get(id)!.title}</span></a></li>`
            )}
          </ul>
        </div>
      </section>

      ${looksBand(path, pictures)}

      <section class="band band-rathaus" aria-labelledby="rathaus-title">
        <div class="band-row">
          <p class="rathaus-words" aria-hidden="true">
            <span lang="de">Rathaus</span> <span lang="ru">Ратуша</span>
            <span lang="ja">市役所</span> <span lang="ko">시청</span>
            <span lang="zh">市政厅</span> <span lang="pl">Urząd</span>
          </p>
          <div class="prose">
            <h2 id="rathaus-title">A typeface of its own</h2>
            <p>
              Rathaus sets the kit in all sixteen languages with one file of more than
              12,500 characters, drawn to stay clear at 10 pixels.
            </p>
            <p class="keys"><a class="key" href="${href(
              path,
              "rathaus.html",
            )}">Look at Rathaus</a></p>
          </div>
        </div>
      </section>

      <section class="band band-languages" aria-labelledby="languages-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="languages-title">“3 coins” in Polish, without a browser</h2>
            <p>
              Bureau handles Latin, Cyrillic and CJK text, and formats numbers, dates
              and plurals itself. Each language maps the kit's type roles to fonts
              that carry its script, and breaks its lines by its own rules. This is
              one component in five languages.
            </p>
          </div>
          <ul class="languages">
            ${LANGUAGES.map(([language, name]) =>
              html`<li lang="${language}">${
                pictures.tag(
                  path,
                  `treasury-${language}`,
                  `The treasury window in ${name}`,
                )
              }<span lang="en">${name}</span></li>`
            )}
          </ul>
        </div>
      </section>

      <section class="band band-backends" aria-labelledby="backends-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="backends-title">Drawn by the renderer you already have</h2>
            <p>
              A display list is a plain array of textured quads with their clips, so
              there is one simple pipeline to draw it: premultiplied blending, one
              scissor per run. A backend does that on your device, inside your pass.
              With a renderer of your own, <code>bureau::backends::batchesOf</code>
              gives you the vertices and the runs to draw yourself.
            </p>
            <p>
              Each backend draws the same scene in <code>tests/backends/</code>,
              checked pixel by pixel against values worked out by hand, so a backend
              that is new to your platform has a test waiting for it.
            </p>
            <p>
              Microlandia ships Bureau on Metal, Direct3D 12 and 11, Vulkan and
              OpenGL ES through its own renderer. This table covers the ready-made
              backends.
            </p>
          </div>
          <table class="sheet">
            <thead>
              <tr>
                <th scope="col">Your renderer</th>
                <th scope="col">Target</th>
                <th scope="col">State</th>
              </tr>
            </thead>
            <tbody>
              ${BACKENDS.map(([renderer, target, state, kind]) =>
                html`
                  <tr>
                    <th scope="row">${renderer}</th>
                    <td><code>${target}</code></td>
                    <td><span class="state state-${kind}">${state}</span></td>
                  </tr>
                `
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section class="band band-start" aria-labelledby="start-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="start-title">Put it in your game</h2>
            <p>
              You need CMake, Ninja, a C++20 compiler and
              <a href="https://deno.com">Deno</a>, which runs the TypeScript
              toolchain. Each commit of <code>main</code> that passes its tests is
              published as a package.
            </p>
          </div>
          <ol class="steps">
            <li>
              <h3>Copy the newest package into your repository</h3>
              ${code(GET, "sh", "Shell")}
            </li>
            <li>
              <h3>Fetch Hermes, write out the looks, compile your TSX</h3>
              ${code(TASKS, "sh", "Shell")}
            </li>
            <li>
              <h3>Link Bureau and the backend you draw with</h3>
              ${code(CMAKE, "cmake", "CMakeLists.txt")}
            </li>
          </ol>
          <p class="keys">
            <a class="key" href="${href(
              path,
              "docs/integrating.html",
            )}">Read the guide</a>
            <a class="key" href="${REPOSITORY}">Bureau on GitHub</a>
          </p>
        </div>
      </section>
    `,
  };
}
