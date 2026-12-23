/**
 * The home page: what Bureau is, for a developer deciding whether their game's
 * interface should be written in it. Its words follow the README's.
 */
import { type Html, html } from "../html.ts";
import { highlight } from "../highlight.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import { LOOP, PRICE } from "./example.ts";
import { film, liveBand } from "./live.ts";
import { looksBand } from "./looks.ts";
import { playgrounds } from "./play.ts";
import type { SpecimenGroup } from "../specimens/specimen.ts";

/** The renderers Bureau has a backend for, and the target a game links. Short names
 * come first, so the list widens as it goes down the page. */
const RENDERERS: [name: string, target: string][] = [
  ["Metal", "bureau_metal"],
  ["Vulkan", "bureau_vulkan"],
  ["OpenGL 3.3", "bureau_opengl"],
  ["Direct3D 11", "bureau_d3d11"],
  ["Direct3D 12", "bureau_d3d12"],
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
  "instrument",
];

function code(text: string, language: string, label: string): Html {
  return html`<figure class="code-well">
  <figcaption>${label}</figcaption>
  <pre><code>${highlight(text, language)}</code></pre>
</figure>`;
}

function hero(path: string): Html {
  return html`
    <section class="hero" aria-labelledby="hero-title">
      <h1 id="hero-title">Write your C++ game's UI in React</h1>
      ${film(path)}
      <div class="hero-foot">
        <p class="lead">
          Bureau draws it in your own render pass, on Metal, Vulkan, Direct3D or
          OpenGL, with no browser in the way. Save a component, and it changes in
          the running game.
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
    </section>
  `;
}

/** A screen that is dragged aside to show the quads it is made of. */
function displayList(path: string, pictures: Pictures): Html {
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
    <figure class="xray-figure">
      <div class="xray" ${quads
        ? html`
          data-xray
        `
        : ""}>
        ${pictures.tag(
          path,
          "hero",
          "A game's screen drawn by Bureau: a budget window, a district instrument and controller prompts over a city map.",
          { className: "xray-ui" },
        )}
        ${quads
          ? html`
            <div class="xray-quads" aria-hidden="true">${pictures.tag(
              path,
              "hero-quads",
              "",
            )}</div>
            <input class="xray-handle" type="range" min="0" max="100" value="58"
              aria-label="How much of the finished screen to show; the rest shows its display list">
          `
          : ""}
      </div>
      <figcaption>
        A screen drawn by Bureau through its Metal backend.${quads
          ? ` Drag across it to see what your renderer is handed for the frame: ${handed}.`
          : ""}
      </figcaption>
    </figure>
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
    scripts: ["xray.js", "live.js", "play.js"],
    body: html`
      ${hero(path)}

      ${liveBand(path)}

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
            <p>
              Here is how
              <a href="${REPOSITORY}/tree/main/examples/liquid_assets">Liquid
              Assets</a> sets the price of a rubber duck, and the loop that draws
              the window it is set in.
            </p>
          </div>
          <div class="sides sides-game">
            ${code(PRICE, "tsx", "ui/Price.tsx")}
            ${code(LOOP, "cpp", "src/main.cpp, shortened")}
          </div>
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

      <section class="band band-backends" aria-labelledby="backends-title">
        <div class="band-row">
          <div class="prose">
            <h2 id="backends-title">Drawn by the renderer you already have</h2>
            <p>
              A display list is a plain array of textured quads with their clips, so
              there is one simple pipeline to draw it: premultiplied blending, one
              scissor per run. A backend does that on your device, inside your pass.
              With a renderer of your own, <code>bureau::backends::batchesOf</code>
              gives you the vertices and the runs to draw yourself. That is how
              Microlandia ships on Metal, Direct3D 12 and 11, Vulkan and OpenGL ES.
            </p>
            <p>
              Each backend draws the same scene in <code>tests/backends/</code>,
              checked pixel by pixel against values worked out by hand, so a backend
              that is new to your platform has a test waiting for it.
            </p>
          </div>
          ${displayList(path, pictures)}
          <ul class="renderers">
            ${RENDERERS.map(([name, target]) =>
              html`<li>${name} <code>${target}</code></li>`
            )}
          </ul>
        </div>
      </section>
    `,
  };
}
