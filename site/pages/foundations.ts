/**
 * The foundations: the token table every component is drawn from, read from
 * kit/tokens.ts as the native view reads it, beside Bureau's pictures of it.
 */
import {
  ANIMATIONS,
  CHROMES,
  DB32,
  LAYERS,
  type PaletteName,
  TEMPOS,
  TYPE_METRICS,
} from "../../kit/tokens.ts";
import { type Html, html, inline } from "../html.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import type { SpecimenGroup } from "../specimens/specimen.ts";

const ICONS = new URL("../../assets/icons/", import.meta.url);

/** A PNG's size, from its header. */
function pngSize(file: URL): { width: number; height: number } {
  const header = Deno.readFileSync(file).subarray(0, 24);
  const view = new DataView(header.buffer, header.byteOffset, 24);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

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

function figure(
  path: string,
  pictures: Pictures,
  showcase: SpecimenGroup,
  id: string,
  headingId: string,
): Html {
  const specimen = showcase.specimens.find((each) => each.id === id);
  if (!specimen) throw new Error(`no showcase specimen ${id}`);
  return html`<section class="foundation" aria-labelledby="${headingId}">
  <h2 id="${headingId}">${specimen.title}</h2>
  <p>${inline(specimen.about)}</p>
  <div class="stage">${
    pictures.tag(path, id, `${specimen.title}, drawn by Bureau`)
  }</div>
</section>`;
}

export function foundationsPage(
  showcase: SpecimenGroup,
  pictures: Pictures,
): Page {
  const path = "foundations.html";
  const icons = [...Deno.readDirSync(ICONS)]
    .filter((entry) => entry.isFile && entry.name.endsWith(".png"))
    .map((entry) => entry.name)
    .sort();
  const animations = Object.keys(ANIMATIONS);
  const typeStyles = Object.keys(TYPE_METRICS).length;
  return {
    path,
    title: "Foundations: Bureau's looks, as data",
    description:
      "The palette, role inks, type styles, bevel recipes, patterns, glyphs and motion every Bureau component is drawn from.",
    section: "foundations",
    body: html`<div class="foundations">
<header class="page-head">
  <h1>Foundations</h1>
  <p class="lead">
    Every look in the kit is named data in
    <a href="${REPOSITORY}/blob/main/kit/tokens.ts"><code>kit/tokens.ts</code></a>:
    inks, bevel recipes, a box's states, ${typeStyles} type styles, patterns
    and animations. <code>deno task tokens</code> writes it out as the JSON the
    native view reads, so a game changes its looks without touching a
    component, and nothing generates CSS.
  </p>
</header>

<section class="foundation" aria-labelledby="palette-title">
  <h2 id="palette-title">Palette</h2>
  <p>
    DawnBringer's 32 colours, which the chrome and the art share. A component
    names a role, such as <code>face</code> or <code>ink-bad</code>, and each
    chrome says which of these it is.
  </p>
  <ul class="palette">
    ${
      Object.entries(DB32).map(([name, hex]) =>
        html`<li>${
          swatch(hex)
        }<span class="swatch-name">${name}</span><code>${hex}</code></li>`
      )
    }
  </ul>
</section>

<section class="foundation" aria-labelledby="roles-title">
  <h2 id="roles-title">Role inks, in both chromes</h2>
  <p>
    The light chrome is for windows a player opens, titles and closes; the dark
    one is for instruments kept over the game and read at a glance. A box with
    <code>chrome="dark"</code> restates every role below it, so no component is
    told which chrome it sits on.
  </p>
  <table class="sheet roles">
    <thead><tr><th scope="col">Role</th><th scope="col">Light</th><th scope="col">Dark</th></tr></thead>
    <tbody>
      ${
      ROLES.map((role) => {
        const light = resolve("light", role);
        const dark = resolve("dark", role);
        return html`
          <tr>
            <th scope="row"><code>${role}</code></th>
            <td>${swatch(light)} ${light ? nameOf(light) : ""}</td>
            <td>${swatch(dark)} ${dark ? nameOf(dark) : ""}</td>
          </tr>
        `;
      })
    }
    </tbody>
  </table>
</section>

${figure(path, pictures, showcase, "chromes", "chromes-title")}
${figure(path, pictures, showcase, "type-styles", "type-title")}
${figure(path, pictures, showcase, "bevels", "bevels-title")}
${figure(path, pictures, showcase, "patterns", "patterns-title")}

<section class="foundation" aria-labelledby="glyphs-title">
  <h2 id="glyphs-title">Controller glyphs</h2>
  <p>
    ${icons.length} pictures of buttons, sticks, pads and trackpads, which the
    kit's prompts choose by the pad in the player's hands. Ninety are from
    <a href="https://nikoichu.itch.io/pixel-icons">1-bit Pixel Icons</a> by
    Nikoichu (CC0); the rest were drawn for Bureau. Shown here at three times
    their pixels.
  </p>
  <ul class="glyphs">
    ${
      icons.map((icon) => {
        const { width, height } = pngSize(new URL(icon, ICONS));
        return html`<li><img src="${href(path, `icons/${icon}`)}" width="${
          width * 3
        }" height="${height * 3}" alt="${
          icon.replace(/\.png$/, "").replaceAll("-", " ")
        }" loading="lazy"></li>`;
      })
    }
  </ul>
</section>

<section class="foundation" aria-labelledby="motion-title">
  <h2 id="motion-title">Motion</h2>
  <p>
    Two tempos time the kit: <code>snap</code>, ${TEMPOS.snap} ms, for a key
    latching or a box appearing, and <code>fill</code>, ${TEMPOS.fill} ms, for
    a meter reaching its figure. ${animations.length} named animations are
    keyframes and held moments in the same table, which the view plays on the
    UI's thread and stills under reduced motion.
  </p>
  <ul class="names">${
      animations.map((name) => html`<li><code>${name}</code></li>`)
    }</ul>
</section>

<section class="foundation" aria-labelledby="layers-title">
  <h2 id="layers-title">Layers</h2>
  <p>
    A <code>Layer</code> lifts what it holds out of its box's place in the
    stacking order, to one of these levels. A later one paints over an earlier
    one and takes the pointer first.
  </p>
  <ol class="layers" reversed>
    ${
      [...LAYERS].reverse().map((layer) => html`<li><code>${layer}</code></li>`)
    }
  </ol>
</section>
</div>`,
  };
}

export function iconFiles(): string[] {
  return [...Deno.readDirSync(ICONS)]
    .filter((entry) => entry.isFile && entry.name.endsWith(".png"))
    .map((entry) => entry.name);
}
