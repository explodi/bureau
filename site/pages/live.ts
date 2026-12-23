/**
 * The home page's film, which opens the page. It is the example game beside the
 * file being written (site/film/), always playing: site/live.js types the file in
 * step with the video. Without JavaScript the file stands as the film leaves it.
 */
import { type Html, html, raw } from "../html.ts";
import { colouredLines, filmed, versions } from "../film/film.ts";
import { href } from "../layout.ts";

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
    </figure>
  `;
}
