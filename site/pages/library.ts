/**
 * The library: every section of the kit, each specimen with its picture,
 * what it is for, the line that imports it and the code that drew it.
 */
import { html, inline } from "../html.ts";
import { highlight } from "../highlight.ts";
import type { Page } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import type { Specimen, SpecimenGroup } from "../specimens/specimen.ts";

const SPECIMENS = new URL("../specimens/", import.meta.url);

/** The sources of the specimens' files, read once. */
const sources = new Map<string, string>();
for (const entry of Deno.readDirSync(SPECIMENS)) {
  if (entry.isFile && entry.name.endsWith(".tsx")) {
    sources.set(
      entry.name,
      Deno.readTextFileSync(new URL(entry.name, SPECIMENS)),
    );
  }
}

/** A specimen's code: its render function, as its file has it. */
export function specimenCode(specimen: Specimen): string {
  const name = specimen.render.name;
  for (const [file, source] of sources) {
    const start = source.indexOf(`\nfunction ${name}(`);
    if (start < 0) continue;
    const end = source.indexOf("\n}\n", start);
    if (end < 0) throw new Error(`${file}: ${name} has no end`);
    return source.slice(start + 1, end + 2);
  }
  throw new Error(
    `${specimen.id}: no top-level "function ${name}(" in site/specimens`,
  );
}

export function importLine(specimen: Specimen): string {
  const names = specimen.names.join(", ");
  const from = specimen.source === "kit/primitives/primitives.ts"
    ? "bureau/primitives"
    : specimen.source.replace(/^kit\//, "bureau/kit/");
  return `import { ${names} } from "${from}";`;
}

function specimenEntry(page: string, specimen: Specimen, pictures: Pictures) {
  return html`<article class="specimen" id="${specimen.id}">
  <header class="specimen-head">
    <h3><a href="#${specimen.id}">${specimen.title}</a></h3>
    <p>${inline(specimen.about)}</p>
  </header>
  <div class="stage">
    ${pictures.tag(page, specimen.id, `${specimen.title}, drawn by Bureau`)}
  </div>
  <pre class="import"><code>${
    highlight(importLine(specimen), "tsx")
  }</code></pre>
  <details class="code">
    <summary>The code that drew it</summary>
    <pre><code>${highlight(specimenCode(specimen), "tsx")}</code></pre>
  </details>
</article>`;
}

export function libraryPage(
  groups: SpecimenGroup[],
  pictures: Pictures,
  components: Set<string>,
): Page {
  const path = "library.html";
  const count = groups.reduce((sum, group) => sum + group.specimens.length, 0);
  return {
    path,
    title: "Library: the components of Bureau's kit",
    description:
      `Windows, dialogs, keys, fields, sheets, meters, charts and controller prompts: ${components.size} components of Bureau's kit, each drawn by Bureau.`,
    section: "library",
    body: html`
      <header class="hero">
        <h1>The library</h1>
        <div class="hero-foot">
          <p class="lead">
              ${components.size} components a game imports from
              <code>bureau/kit/</code>, in ${count} pictures. Each picture was drawn
              by Bureau through its Metal backend, at twice its size, from the code
              beside it.
            </p>
          <p>
              Every control answers the mouse, a finger, the keyboard and a
              controller. Its looks are token data in
              <a href="foundations.html">the foundations</a>, so a game can change
              them without touching the components. What the components are made of
              is on <a href="primitives.html">the primitives</a> page.
            </p>
        </div>
      </header>
      <div class="library">
        <nav class="library-index" aria-label="Library sections">
          <ul>
            ${groups.map((group) =>
              html`<li><a href="#${group.id}">${group.title}</a>
        <ul>${
                group.specimens.map((specimen) =>
                  html`<li><a href="#${specimen.id}">${specimen.title}</a></li>`
                )
              }</ul></li>`
            )}
          </ul>
        </nav>
        <div class="library-body">
          ${groups.map((group) =>
            html`
              <section class="library-section" id="${group.id}"
                aria-labelledby="${group.id}-title">
                    <h2 id="${group.id}-title">${group.title}</h2>
                    ${group.about
                      ? html`<p class="section-about">${
                        inline(group.about)
                      }</p>`
                      : ""}
                    ${group.specimens.map((specimen) =>
                      specimenEntry(path, specimen, pictures)
                    )}
                  </section>
            `
          )}
        </div>
      </div>
    `,
  };
}
