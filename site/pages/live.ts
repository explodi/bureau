/**
 * The home page's film, which opens the page, and the band that says how to set
 * it up. The film is the example game beside the file being written (site/film/),
 * always playing: site/live.js types the file in step with the video. Without
 * JavaScript the file stands as the film leaves it.
 */
import { type Html, html, raw } from "../html.ts";
import { colouredLines, filmed, versions } from "../film/film.ts";
import { href, REPOSITORY } from "../layout.ts";

const EXAMPLE = `${REPOSITORY}/tree/main/examples/liquid_assets`;

export function film(path: string): Html {
  const file = (name: string) => href(path, `film/${name}`);
  return html`
    <figure class="hero-figure">
      <div class="film" data-film>
        <div class="film-file" aria-hidden="true">
          <p class="film-tab">ui/Shop.tsx<span data-film-unsaved hidden></span></p>
          <pre
            data-film-editor><code>${raw(
              colouredLines(versions().at(-1)!).join("\n"),
            )}</code><i class="film-caret" data-film-caret></i></pre>
          <p class="film-told" data-film-told></p>
        </div>
        <video class="film-game" width="1600" height="1000" autoplay muted loop
          playsinline disablepictureinpicture preload="auto"
          poster="${file("poster.jpg")}"
          aria-label="Liquid Assets, a game about a rubber duck company. Its bath shop's window gains a row of ducks, a price and a chart, one saved line of code at a time, as ducks float down the canal behind it.">
          <source src="${file("film.mp4")}" type="video/mp4">
        </video>
        <button class="film-pause" type="button"
          data-film-pause>Pause the film</button>
        <script type="application/json">${raw(
          JSON.stringify(filmed()).replaceAll("<", "\\u003c"),
        )}</script>
      </div>
      <figcaption>
        One game, still running: each save changes its window. It is
        <a href="${EXAMPLE}">Liquid Assets</a>, the example that comes with
        Bureau.
      </figcaption>
    </figure>
  `;
}

export function liveBand(path: string): Html {
  return html`
    <section class="band band-live" aria-labelledby="live-title">
      <div class="band-row">
        <div class="prose">
          <h2 id="live-title">Change it while the game runs</h2>
          <p>
            Build the interface as you playtest. Save a component and it changes
            in the game you are playing, with nothing to recompile and nothing to
            launch again. The game carries on, and the window keeps what you did
            in it.
          </p>
          <p>
            An edit that does not compile, or throws as it renders, leaves the
            last version on screen and says which file and line to look at.
          </p>
          <p>
            <a href="https://microlandia.city">Microlandia</a>'s interface is
            written this way, with the city running behind it. There a save is on
            screen within 0.2 seconds.
          </p>
          <p class="keys">
            <a class="key" href="${href(
              path,
              "docs/integrating.html#edit-it-while-the-game-runs",
            )}">Set it up</a>
            <a class="key" href="${EXAMPLE}">Get the example game</a>
          </p>
        </div>
      </div>
    </section>
  `;
}
