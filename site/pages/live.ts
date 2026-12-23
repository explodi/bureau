/**
 * The home page's band on editing the interface as the game runs: four saves
 * of one component, each with the picture Bureau drew from it. The page needs
 * no script for it: the chosen radio button shows its own picture and code.
 */
import { type Html, html, raw } from "../html.ts";
import { highlight } from "../highlight.ts";
import { href } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import { FAILURE, type Save, SAVES } from "../specimens/live.tsx";

const FILES = new URL("../specimens/live/", import.meta.url);

function sourceOf({ file }: Save): string {
  return Deno.readTextFileSync(new URL(file, FILES)).trimEnd();
}

/** The file in colour, with the lines that the one before it lacks marked. */
function savedCode(source: string, before: string | undefined): Html {
  const known = new Set((before ?? source).split("\n"));
  const lines = source.split("\n").map((line) => {
    const code = highlight(line, "tsx").value;
    return known.has(line) ? code : `<mark>${code}</mark>`;
  });
  return raw(lines.join("\n"));
}

/** What the guide's ui/dev.ts prints for a save. */
function told(id: string): string {
  if (id === "first") return "The player presses + twice.";
  if (id !== "broken") return "updated ui/Market.tsx";
  return `${FAILURE.component} threw ${FAILURE.message}\n${FAILURE.stack}`;
}

export function liveBand(path: string, pictures: Pictures): Html {
  const sources = SAVES.map(sourceOf);
  return html`
    <section class="band band-live" aria-labelledby="live-title">
      <div class="band-row">
        <div class="prose">
          <h2 id="live-title">Change it while the game runs</h2>
          <p>
            Save a component and it changes in the running game, which is neither
            rebuilt nor restarted. The window stays open, and the player keeps
            what they had chosen in it. It works for your components and for
            Bureau's own.
          </p>
          <p>
            <a href="https://microlandia.city">Microlandia</a>'s interface is
            written this way, with the city running behind it. There a save is on
            screen within 0.2 seconds.
          </p>
        </div>
        <div class="live">
          <fieldset class="choices live-saves">
            <legend>Save</legend>
            ${SAVES.map(({ id, label }, index) =>
              html`<label class="choice"><input type="radio" name="save"
                value="${id}"${
                index === 0
                  ? html`
                    checked
                  `
                  : ""
              }><span>${label}</span></label>`
            )}
          </fieldset>
          <div class="live-game">
            <div class="live-stage">
              ${SAVES.map(({ id, alt }) =>
                html`<div class="live-${id}">${
                  pictures.tag(path, `live-${id}`, alt)
                }</div>`
              )}
            </div>
            <div class="live-told">
              ${SAVES.map(({ id }) =>
                html`<pre class="live-${id}"><code>${told(id)}</code></pre>`
              )}
            </div>
            <p>
              An edit that does not compile, or throws as it renders, leaves the
              last version on screen and says which file and line to look at.
            </p>
            <p class="keys">
              <a class="key" href="${href(
                path,
                "docs/integrating.html#edit-it-while-the-game-runs",
              )}">Set it up</a>
            </p>
          </div>
          <figure class="code-well">
            <figcaption>ui/Market.tsx</figcaption>
            <div class="live-code">
              ${SAVES.map(({ id, label }, index) =>
                html`
                  <pre class="live-${id}" tabindex="0"
                    aria-label="ui/Market.tsx: ${label}"><code>${savedCode(
                      sources[index]!,
                      sources[index - 1],
                    )}</code></pre>
                `
              )}
            </div>
          </figure>
        </div>
      </div>
    </section>
  `;
}
