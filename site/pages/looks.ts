/**
 * The home page's proof that the kit's look is only its default: one screen
 * of a racing game in Bureau's looks and in three of its own, with
 * a slider between them, and the code of both halves.
 */
import { type Html, html } from "../html.ts";
import { highlight } from "../highlight.ts";
import { href, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import { GARAGE_LOOKS } from "../specimens/garage.tsx";

type LookName = (typeof GARAGE_LOOKS)[number];

const NAMES: Record<LookName, string> = {
  speedway: "Speedway",
  chrome: "Chrome",
  midnight: "Midnight",
};
const STARTS: LookName = "speedway";

const SPECIMENS = new URL("../specimens/", import.meta.url);

/** The lines of a specimen's file from the one that starts with `from` to
 * the next that is `to`, indent and all, with their shared indent taken off. */
function excerpt(file: string, from: string, to: string): string {
  const lines = Deno.readTextFileSync(new URL(file, SPECIMENS)).split("\n");
  const first = lines.findIndex((line) => line.trimStart().startsWith(from));
  const last = lines.findIndex((line, index) => index > first && line === to);
  if (first < 0 || last < 0) throw new Error(`no "${from}" in ${file}`);
  const taken = lines.slice(first, last + 1);
  const indent = Math.min(
    ...taken.filter(Boolean).map((line) => line.search(/\S/)),
  );
  return taken.map((line) => line.slice(indent)).join("\n");
}

function well(file: string, label: string, code: string): Html {
  return html`<figure class="code-well">
  <figcaption>${label}</figcaption>
  <pre tabindex="0" aria-label="${file}"><code>${
    highlight(code, "tsx")
  }</code></pre>
</figure>`;
}

export function looksBand(path: string, pictures: Pictures): Html {
  for (const look of GARAGE_LOOKS) pictures.keep(`garage-${look}`);
  return html`
    <section class="band band-looks" aria-labelledby="looks-title">
      <div class="band-row">
        <div class="prose">
          <h2 id="looks-title">...Or make it yours</h2>
          <p>
            Bureau's look is only its default. A game writes the inks, the bevels
            and the typefaces it wants in a <code>looks.ts</code> of its own, and
            keeps the components. Drag across the garage: the TSX is the same on
            both sides.
          </p>
        </div>
        <fieldset class="choices look-choices" data-looks>
          <legend>Looks</legend>
          ${GARAGE_LOOKS.map((look) =>
            html`<label class="choice"><input type="radio" name="look"
              value="${href(path, `pictures/garage-${look}.png`)}"${
              look === STARTS
                ? html`
                  checked
                `
                : ""
            }><span>${NAMES[look]}</span></label>`
          )}
        </fieldset>
        <div class="xray looks" data-xray>
          ${pictures.tag(
            path,
            "garage",
            "A racing game's garage in Bureau's own look: grey bevelled panels, blue title bar, Rathaus type.",
            { className: "xray-ui" },
          )}
          <div class="xray-quads">${pictures.tag(
            path,
            `garage-${STARTS}`,
            "The same garage in the racing game's look: flat panels, loud colour, wide square type.",
            { className: "looks-worn" },
          )}</div>
          <input class="xray-handle" type="range" min="0" max="100" value="30"
            aria-label="How much of the garage wears Bureau's own looks">
        </div>
        <div class="sides">
          ${well(
            "garage.tsx",
            "garage.tsx, which names no colour and no font",
            excerpt(
              "garage.tsx",
              '<Box direction="column" surface',
              "        </Box>",
            ),
          )}
          ${well(
            "looks",
            "speedway.ts and racing.ts, which name them all",
            [
              excerpt("looks/speedway.ts", "export default racing", "});"),
              excerpt("looks/racing.ts", "bevels: {", "    },"),
            ].join("\n\n"),
          )}
        </div>
        <p class="keys">
          <a class="key" href="${href(
            path,
            "foundations.html#yours-title",
          )}">Make your own</a>
          <a class="key"
            href="${REPOSITORY}/tree/main/site/specimens/looks">All three looks</a>
        </p>
      </div>
    </section>
  `;
}
