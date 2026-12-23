/**
 * The primitives: what every component is made out of, each with its picture,
 * the element behind it, the kit's files that stand on it and its code.
 */
import { type Html, html, inline } from "../html.ts";
import { highlight } from "../highlight.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import type { Specimen, SpecimenGroup } from "../specimens/specimen.ts";
import { specimenCode } from "./library.ts";

/** What a reader reaches for each one's props first, from types.ts. */
const PROPS: Record<string, string[]> = {
  Box: [
    "direction",
    "gap",
    "padding",
    "look",
    "surface",
    "fill",
    "pattern",
    "chrome",
    "onPress",
    "onKey",
    "animation",
  ],
  Text: [
    "typeStyle",
    "ink",
    "align",
    "lines",
    "fit",
    "plate",
    "binding",
    "count",
  ],
  Image: [
    "source",
    "pixelScale",
    "outline",
    "tint",
    "silhouette",
    "stipple",
    "shadow",
    "frames",
  ],
  Scroll: ["axis", "scrollbar", "header", "offset", "onScroll"],
  Field: ["value", "kind", "min", "max", "maxLength", "onChange", "onSubmit"],
  Plot: ["width", "height", "commands", "stipple"],
  Layer: ["anchor", "stacking", "offset", "cover", "pinned", "passThrough"],
  InputGlyph: ["glyph", "size", "waiting", "unbound", "inks"],
};

const KIT = new URL("../../kit/", import.meta.url);

/** The kit's components that import each primitive, by file name. */
function builtOn(): Map<string, string[]> {
  const users = new Map<string, string[]>();
  const files = [...Deno.readDirSync(KIT)]
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
  for (const entry of files) {
    if (!entry.name.endsWith(".tsx") || entry.name.includes(".test.")) continue;
    const source = Deno.readTextFileSync(new URL(entry.name, KIT));
    const imports = [
      ...source.matchAll(
        /import\s*\{([^}]*)\}\s*from\s*"bureau\/primitives"/g,
      ),
    ].flatMap((match) => match[1]!.split(",").map((name) => name.trim()));
    for (const name of Object.keys(PROPS)) {
      if (!imports.includes(name)) continue;
      users.set(name, [
        ...(users.get(name) ?? []),
        entry.name.replace(/\.tsx$/, ""),
      ]);
    }
  }
  return users;
}

function code(specimen: Specimen): Html {
  return html`
    <details class="code">
      <summary>The code that drew it</summary>
      <pre><code>${highlight(specimenCode(specimen), "tsx")}</code></pre>
    </details>
  `;
}

export function primitivesPage(
  group: SpecimenGroup,
  pictures: Pictures,
): Page {
  const path = "primitives.html";
  const users = builtOn();
  const firsts = group.specimens.filter((each) => each.title in PROPS);
  return {
    path,
    title: "Primitives: the eight elements Bureau is made of",
    description:
      "Box, Text, Image, Scroll, Field, Plot, Layer and InputGlyph: the eight elements Bureau's native view draws itself, and every component is made out of.",
    section: "primitives",
    body: html`
      <header class="hero">
        <h1>Eight primitives</h1>
        <div class="hero-foot">
          <p class="lead">
            A window, a chart and an on-screen keyboard are all made out of these.
            A primitive is made out of nothing else: it is one element that the
            native view lays out, draws and hears in C++.
          </p>
          <pre class="import"><code>${highlight(
            `import { ${
              Object.keys(PROPS).join(", ")
            } } from "bureau/primitives";`,
            "tsx",
          )}</code></pre>
        </div>
      </header>
      <nav class="primitive-index" aria-label="Primitives">
        ${firsts.map(({ id, title }) => html`<a href="#${id}">${title}</a>`)}
      </nav>
      <div class="primitives">
      ${firsts.map((specimen) => {
        const name = specimen.title;
        const standing = users.get(name) ?? [];
        const more = group.specimens.filter((each) =>
          each !== specimen && each.names.includes(name)
        );
        const element = name === "InputGlyph" ? "glyph" : name.toLowerCase();
        return html`<section class="primitive" id="${specimen.id}" aria-labelledby="${specimen.id}-title">
  <div class="primitive-words">
    <h2 id="${specimen.id}-title">${name}</h2>
    <p>${inline(specimen.about)}</p>
    <dl class="facts">
      <dt>Element</dt><dd><code>${`bureau-${element}`}</code></dd>
      <dt>Props to know</dt><dd>${
          PROPS[name]!.map((prop) =>
            html`
              <code>${prop}</code>
            `
          )
        }</dd>
      <dt>Used by</dt><dd>${standing.slice(0, 7).join(", ")}${
          standing.length > 7
            ? ` and ${standing.length - 7} more files of the kit`
            : ""
        }</dd>
    </dl>
  </div>
  <div class="primitive-picture">
    <div class="stage">${
          pictures.tag(path, specimen.id, `${name}, drawn by Bureau`)
        }</div>
    ${code(specimen)}
  </div>
  ${
          more.length > 0
            ? html`<div class="primitive-more">${
              more.map((each) =>
                html`<article id="${each.id}">
      <header><h3>${each.title}</h3><p>${inline(each.about)}</p></header>
      <div class="stage">${
                  pictures.tag(path, each.id, `${each.title}, drawn by Bureau`)
                }</div>
      ${code(each)}
    </article>`
              )
            }</div>`
            : ""
        }
</section>`;
      })}
      </div>
      <section class="band">
        <div class="band-head">
          <h2>Making a component</h2>
          <p>
            A component is a function that returns primitives, or other components.
            The <a href="${href(
              path,
              "library.html",
            )}">library</a> has the ones the kit ships, and every prop of a primitive is
            described in <a href="${REPOSITORY}/blob/main/kit/primitives/types.ts"><code>kit/primitives/types.ts</code></a>.
            If a component needs something these eight cannot draw, that is a reason
            for a ninth, and it belongs in the native view.
          </p>
        </div>
      </section>
    `,
  };
}
