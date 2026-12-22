/**
 * The home page's playground: a tab for each primitive, with its picture, its
 * controls and its code. Without JavaScript the eight stand one under
 * another, each as it starts; site/play.js makes them turn.
 */
import { type Html, html, raw } from "../html.ts";
import { highlight } from "../highlight.ts";
import type { Pictures } from "../picture.ts";
import {
  combinations,
  type PlayControl,
  type Playground,
  PLAYGROUNDS,
  playPicture,
  type PlayValue,
} from "../specimens/play.tsx";

/** A value's own code in colour: a prop of a tag, or a bare value. */
function valueCode({ code }: PlayValue): string {
  // A prop is only a prop inside its tag, so it is read in one.
  if (!code.startsWith(" ")) return highlight(code, "tsx").value;
  const before = highlight("<Box", "tsx").value;
  return highlight(`<Box${code}`, "tsx").value.slice(before.length);
}

/** The code, with a span wherever a control writes its value. */
function playCode({ code, controls }: Playground): Html {
  const pieces = code.split(/(\{\{\w+\}\})/).map((piece) => {
    const name = piece.match(/^\{\{(\w+)\}\}$/)?.[1];
    const control = controls.find((each) => each.name === name);
    if (!control) return highlight(piece, "tsx").value;
    const start = control.values.find(({ id }) => id === control.start)!;
    return `<span data-code="${control.name}">${valueCode(start)}</span>`;
  });
  return raw(pieces.join(""));
}

function controlOf(play: string, control: PlayControl): Html {
  const id = `${play}-${control.name}`;
  if (control.kind === "range") {
    const at = control.values.findIndex((value) => value.id === control.start);
    return html`
      <div class="play-control">
        <label for="${id}">${control.name}</label>
        <input id="${id}" type="range" min="0" max="${control.values.length -
          1}"
          value="${at}" data-control="${control.name}">
        <output for="${id}">${control.start}</output>
      </div>
    `;
  }
  const shown = control.values.filter((value) =>
    !control.shown || control.shown.includes(value.id)
  );
  return html`
    <fieldset class="play-control">
      <legend>${control.name}</legend>
      <div class="choices">
        ${shown.map((value) =>
          html`<label class="choice"><input type="radio" name="${id}"
            value="${value.id}" data-control="${control.name}"${
            value.id === control.start
              ? html`
                checked
              `
              : ""
          }><span>${value.label}</span></label>`
        )}
      </div>
    </fieldset>
  `;
}

/** What site/play.js reads of a playground. */
function dataOf(playground: Playground) {
  return {
    picture: playPicture(playground, []),
    gesture: playground.gesture,
    controls: playground.controls.map((control) => ({
      name: control.name,
      start: control.start,
      values: control.values.map((value) => ({
        id: value.id,
        label: value.label,
        code: valueCode(value),
      })),
    })),
  };
}

export function playgrounds(path: string, pictures: Pictures): Html {
  for (const playground of PLAYGROUNDS) {
    for (const values of combinations(playground)) {
      pictures.keep(playPicture(playground, values));
    }
  }
  return html`
    <div class="plays" data-plays>
      <ul class="primitive-names">
        ${PLAYGROUNDS.map((playground) => {
          const id = playPicture(playground, []);
          return html`<li><a href="#${id}" id="${id}-tab">${playground.title}</a></li>`;
        })}
      </ul>
      ${PLAYGROUNDS.map((playground) => {
        const id = playPicture(playground, []);
        const start = playground.controls.map((control) => control.start);
        return html`
          <section class="play" id="${id}" aria-label="${playground.title}">
            <div class="play-stage" data-stage>${pictures.tag(
              path,
              playPicture(playground, start),
              `${playground.title}, drawn by Bureau with the props beside it`,
            )}</div>
            <div class="play-side">
              <p class="play-invitation">${playground.invitation}</p>
              <div class="play-controls">
                ${playground.controls.map((control) => controlOf(id, control))}
              </div>
            </div>
            <pre class="play-code"><code>${playCode(playground)}</code></pre>
            <script type="application/json">${raw(
              JSON.stringify(dataOf(playground)).replaceAll("<", "\\u003c"),
            )}</script>
          </section>
        `;
      })}
    </div>
  `;
}
