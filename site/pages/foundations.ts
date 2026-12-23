/**
 * The foundations: the token table every component is drawn from, read from
 * kit/tokens.ts as the native view reads it, beside Bureau's pictures of it.
 */
import {
  ANIMATIONS,
  CHROMES,
  DB32,
  INPUT_GLYPH_METRICS,
  LAYERS,
  type PaletteName,
  TEMPOS,
  TYPE_METRICS,
} from "../../kit/tokens.ts";
import { highlight } from "../highlight.ts";
import { type Html, html, inline } from "../html.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import type { SpecimenGroup } from "../specimens/specimen.ts";

/** The looks that draw the page's "made yours" picture, as a game writes them. */
const YOURS_LOOKS = new URL("../specimens/yours_looks.ts", import.meta.url);

/** The role inks the table shows, in the order a reader meets them. */
const ROLES = [
  "face",
  "paper",
  "ink",
  "titlebar",
  "highlight",
  "shadow",
  "ring",
  "row-selected",
  "ink-good",
  "ink-warn",
  "ink-bad",
  "fill-alert",
  "fill-notice",
  "meter-ink",
  "goal",
] as const;

type Chrome = keyof typeof CHROMES;

/** A role ink's colour in a chrome, following references down to a hex. */
function resolve(chrome: Chrome, name: string): string | undefined {
  const table = CHROMES[chrome];
  const inks = table.inks as Record<string, string>;
  const bevels = table.bevelInks as Record<string, string>;
  let value: string | undefined = inks[name] ?? bevels[name];
  for (let depth = 0; value && depth < 4; depth += 1) {
    if (value.startsWith("#")) return value;
    if (value.startsWith("db32-")) {
      return DB32[value.slice(5) as PaletteName];
    }
    value = inks[value] ?? bevels[value];
  }
  return undefined;
}

function nameOf(hex: string): string {
  const found = Object.entries(DB32).find(([, value]) => value === hex);
  return found ? found[0] : hex;
}

function swatch(hex: string | undefined): Html {
  if (!hex) return html`<span class="swatch swatch-none"></span>`;
  return html`<span class="swatch" style="--ink: ${hex}"></span>`;
}

/** A section whose words stand beside its picture. */
function figure(
  path: string,
  pictures: Pictures,
  { id, title, words, alt }: {
    id: string;
    title: string;
    words: Html;
    alt: string;
  },
  headingId: string,
): Html {
  return html`<section class="foundation" aria-labelledby="${headingId}">
  <div>
    <h2 id="${headingId}">${title}</h2>
    <p>${words}</p>
  </div>
  <div class="stage">${pictures.tag(path, id, alt)}</div>
</section>`;
}

/** The parts of the page, in order: each heading's id, and its short name. */
const PARTS: [id: string, name: string][] = [
  ["yours-title", "Make it yours"],
  ["palette-title", "Palette"],
  ["chromes-title", "Two chromes"],
  ["roles-title", "Role inks"],
  ["type-title", "Type styles"],
  ["bevels-title", "Bevel recipes"],
  ["patterns-title", "Patterns"],
  ["glyphs-title", "Input glyphs"],
  ["motion-title", "Motion"],
  ["layers-title", "Layers"],
];

export function foundationsPage(
  showcase: SpecimenGroup,
  pictures: Pictures,
): Page {
  const path = "foundations.html";
  const animations = Object.keys(ANIMATIONS);
  const typeStyles = Object.keys(TYPE_METRICS).length;
  const shown = (id: string, headingId: string, alt: string) => {
    const specimen = showcase.specimens.find((each) => each.id === id);
    if (!specimen) throw new Error(`no showcase specimen ${id}`);
    const { title, about } = specimen;
    return figure(
      path,
      pictures,
      { id, title, words: inline(about), alt },
      headingId,
    );
  };
  return {
    path,
    title: "Foundations: Bureau's looks, as data",
    description:
      "The palette, role inks, type styles, bevel recipes, patterns, glyphs and motion every Bureau component is drawn from.",
    section: "foundations",
    body: html`
      <header class="hero">
        <h1>Foundations</h1>
        <div class="hero-foot">
          <p class="lead">
          Every look in the kit is named data in
          <a href="${REPOSITORY}/blob/main/kit/tokens.ts"><code>kit/tokens.ts</code></a>:
          inks, bevel recipes, a box's states, ${typeStyles} type styles, patterns
          and animations. <code>deno task tokens</code> writes it out as the JSON the
          native view reads, and nothing generates CSS.
        </p>
        </div>
      </header>
      <nav class="primitive-index" aria-label="On this page">
        ${PARTS.map(([id, name]) => html`<a href="#${id}">${name}</a>`)}
      </nav>

      <section class="band" aria-labelledby="yours-title">
        <div class="band-head">
          <h2 id="yours-title">Make it yours</h2>
          <p>
            Bureau comes with a lot of conventions: a palette, two chromes, type
            that already lines up. They are there to get you started quickly, and
            they are made for changing. Keep a <code>looks.ts</code> beside your UI
            and write down only what differs. The rest stays Bureau's, and so do
            its updates, since your file is outside its folder.
          </p>
        </div>
        <div class="yours">
          <div class="stage">
            ${pictures.tag(
              path,
              "yours-shipped",
              "A harbour window in the looks Bureau ships: grey, with a navy title bar",
            )}
            ${pictures.tag(
              path,
              "yours-changed",
              "The same window in a game's own looks: sand, serif type and heavier buttons",
            )}
          </div>
          <figure class="code-well">
            <figcaption>looks.ts, which is all that changed</figcaption>
            <pre><code>${highlight(
              Deno.readTextFileSync(YOURS_LOOKS).trim(),
              "ts",
            )}</code></pre>
          </figure>
        </div>
        <div class="yours-tools">
          <div>
            <p>Give the same file to both tools:</p>
            <pre><code>${highlight(
              "deno task tokens ../../ui/tokens.json --looks ../../ui/looks.ts\n" +
                "deno task bundle ../../ui/main.tsx ../../build/ui --looks ../../ui/looks.ts",
              "sh",
            )}</code></pre>
          </div>
          <p>
            A change reaches everything that reads from it: a palette colour every
            ink that names it, a key's height every key. The <code>Looks</code> type
            knows every name, so your editor catches a misspelt one. When a look is
            not enough, the kit's components are ordinary TSX over the same
            <a href="${href(path, "primitives.html")}">primitives</a> you have:
            write your own beside them.
          </p>
        </div>
      </section>

      <section class="band" aria-labelledby="palette-title">
        <div class="band-head">
          <h2 id="palette-title">Palette</h2>
          <p>
            DawnBringer's 32 colours, which the chrome and the art share. A component
            names a role, such as <code>face</code> or <code>ink-bad</code>, and each
            chrome says which of these it is.
          </p>
        </div>
        <ul class="palette">
          ${Object.entries(DB32).map(([name, hex]) =>
            html`<li>${
              swatch(hex)
            }<span class="swatch-name">${name}</span><code>${hex}</code></li>`
          )}
        </ul>
      </section>

      ${shown(
        "chromes",
        "chromes-title",
        "One district's figures and two keys, on the light chrome and on the dark",
      )}

      <section class="band" aria-labelledby="roles-title">
        <div class="band-head">
          <h2 id="roles-title">Role inks, in both chromes</h2>
          <p>
            The roles a component asks for most, and the colour each chrome answers
            with. No component is told which chrome it sits on.
          </p>
        </div>
        <table class="sheet roles">
          <thead>
            <tr>
              <th scope="col">Role</th>
              <th scope="col">Light</th>
              <th scope="col">Dark</th>
            </tr>
          </thead>
          <tbody>
            ${ROLES.map((role) => {
              const light = resolve("light", role);
              const dark = resolve("dark", role);
              return html`
                <tr>
                  <th scope="row"><code>${role}</code></th>
                  <td>${swatch(light)}<span>${light
                    ? nameOf(light)
                    : ""}</span></td>
                  <td>${swatch(dark)}<span>${dark
                    ? nameOf(dark)
                    : ""}</span></td>
                </tr>
              `;
            })}
          </tbody>
        </table>
      </section>

      ${shown(
        "type-styles",
        "type-title",
        "One line set in ten type styles, from 32 pixels down to 12, each beside its name",
      )}
      ${shown(
        "bevels",
        "bevels-title",
        "Twelve boxes, one in each bevel recipe, over its name",
      )}
      ${shown(
        "patterns",
        "patterns-title",
        "Eight boxes, one on each pattern, over its name",
      )}
      ${figure(path, pictures, {
        id: "primitive-inputglyph",
        title: "Input glyphs",
        alt: "Buttons, keys and a chord of two, at each of the six sizes",
        words: html`
          Six named heights, from <code>small</code> at ${String(
            INPUT_GLYPH_METRICS.sizes.small.height,
          )} pixels to <code>large</code> at ${String(
            INPUT_GLYPH_METRICS.sizes.large.height,
          )}. Keys, buttons, bumpers, triggers and sticks are drawn by
          <a href="${href(
            path,
            "primitives.html#primitive-inputglyph",
          )}">InputGlyph</a>,
          a primitive, for the pixels each height has.
        `,
      }, "glyphs-title")}

      <section class="band" aria-labelledby="motion-title">
        <div class="band-head">
          <h2 id="motion-title">Motion</h2>
          <p>
            Two tempos time the kit: <code>snap</code>, ${TEMPOS
              .snap} ms, for a key
            latching or a box appearing, and <code>fill</code>, ${TEMPOS
              .fill} ms, for
            a meter reaching its figure. ${animations
              .length} named animations are
            keyframes and held moments in the same table, which the view plays on the
            UI's thread and stills under reduced motion.
          </p>
        </div>
        <ul class="names">${animations.toSorted().map((name) =>
          html`<li><code>${name}</code></li>`
        )}</ul>
      </section>

      <section class="foundation" aria-labelledby="layers-title">
        <div>
          <h2 id="layers-title">Layers</h2>
          <p>
            A <code>Layer</code> lifts what it holds out of its box's place in the
            stacking order, to one of these levels. The list runs from the top down:
            each level paints over those below it and takes the pointer first.
          </p>
        </div>
        <ol class="layers" reversed>
          ${[...LAYERS].reverse().map((layer) =>
            html`<li><code>${layer}</code></li>`
          )}
        </ol>
      </section>
    `,
  };
}
