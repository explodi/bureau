/**
 * The font's page: a desk to set words on, a poem in each language, every
 * character with its outline, and the font at every size it is used at.
 * rathaus.js runs the desk and the explorer; the rest reads without it.
 */
import { type Html, html } from "../html.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";
import type { Pictures } from "../picture.ts";
import { type Poem, POEMS } from "../rathaus/poems.ts";
import {
  MIXED,
  PAIRS,
  REGIONAL,
  REGIONS,
  WATERFALL,
} from "../rathaus/settings.ts";

const INVENTORIES: Record<string, string> = JSON.parse(
  Deno.readTextFileSync(
    new URL("../../tools/rathaus/characters.json", import.meta.url),
  ),
);
const NAMES: Record<string, string> = JSON.parse(
  Deno.readTextFileSync(new URL("../rathaus/names.json", import.meta.url)),
);

/** What the explorer reads: names, and what each language asks for. */
export function rathausData(): string {
  return JSON.stringify({
    names: NAMES,
    inventories: Object.fromEntries(
      POEMS.map(({ language, name }) => [
        language,
        { name, characters: INVENTORIES[language] ?? "" },
      ]),
    ),
    regions: REGIONS,
  });
}

const isHan = (character: string) => /\p{Script=Han}/u.test(character);

/** The letters and marks no poem uses, for reading on their own. */
function leftOver(): string[] {
  const used = new Set<string>();
  for (const poem of POEMS) {
    const text = [poem.title, ...poem.lines].join("");
    for (const character of text) {
      used.add(character);
      used.add(character.toLocaleUpperCase(poem.language));
      used.add(character.toLocaleLowerCase(poem.language));
    }
  }
  return Object.keys(NAMES)
    .map((code) => String.fromCodePoint(parseInt(code, 16)))
    .filter((character) =>
      !used.has(character) && !isHan(character) &&
      !/[\p{Z}\p{C}\p{M}]/u.test(character)
    );
}

function letterButtons(letters: Iterable<string>): Html {
  return html`<p class="letters">${
    [...letters].map((letter) =>
      html`<a href="#${
        codeOf(letter)
      }" data-character="${letter}">${letter}</a>`
    )
  }</p>`;
}
const codeOf = (character: string) =>
  `u+${character.codePointAt(0)!.toString(16).padStart(4, "0")}`;

function stanzas(poem: Poem): Html[] {
  return poem.lines.join("\n").split("\n\n").map((stanza) =>
    html`<p>${stanza.split("\n").map((line) => html`<span>${line}</span>`)}</p>`
  );
}

function poemEntry(poem: Poem): Html {
  const id = `poem-${poem.language.toLowerCase()}`;
  const letters = poem.alphabet === "永"
    ? new Set([...poem.lines.join("")].filter(isHan))
    : poem.alphabet;
  return html`<article class="poem" id="${id}" lang="${poem.language}">
  <header>
    <h3>${poem.title}</h3>
    <p class="poem-language" lang="en">${poem.name}. ${poem.gloss}</p>
  </header>
  <div class="poem-large">${stanzas(poem)}</div>
  <div class="poem-small">
    <div class="at-18">${stanzas(poem)}</div>
    <div class="at-13">${stanzas(poem)}</div>
    <div class="at-10">${stanzas(poem)}</div>
  </div>
  ${letterButtons(letters)}
</article>`;
}

/** The kit's own pictures, which are set in Rathaus throughout, in rows. */
const IN_USE: [id: string, alt: string][][] = [
  [[
    "hero",
    "A game's screen: a budget window, a district's figures and controller prompts over a city map",
  ]],
  [
    ["treasury-ja", "A treasury's window in Japanese"],
    ["treasury-ru", "The same window in Russian"],
    [
      "prompt-in-text",
      "A help page with controller buttons standing in its sentences",
    ],
  ],
  [
    ["sheet", "A football squad's sheet: ages, fitness, wages and values"],
    ["gamepad-keyboard-ja", "An on-screen keyboard for Japanese"],
  ],
];

export function rathausPage(pictures: Pictures): Page {
  const path = "rathaus.html";
  const total = Object.keys(NAMES).length;
  const file = `${REPOSITORY}/blob/main/tools/rathaus/README.md`;
  return {
    path,
    title: "Rathaus: the typeface Bureau is set in",
    description:
      "Rathaus is Bureau's typeface: one weight, more than 12,500 characters, sixteen languages. Set your own words, read a poem in each language and look at every outline.",
    section: "rathaus",
    scripts: ["rathaus.js"],
    body: html`
      <header class="hero hero-rathaus">
        <h1 class="nameplate">Rathaus</h1>
        <div class="hero-foot">
          <p class="lead">
            The typeface Bureau is set in. One weight draws more than 12,500 characters for
            sixteen languages, and it is made for the small sizes a game's
            interface lives at. <span lang="de">Rathaus</span> is German for town
            hall.
          </p>
          <p class="keys">
            <a class="key" href="fonts/Rathaus-Regular.ttf"
              download>Download the font</a>
            <a class="key" href="#characters">Look at a character</a>
          </p>
        </div>
      </header>

      <section class="desk" aria-labelledby="desk-title" data-desk>
        <h2 id="desk-title">Set your own words</h2>
        <div class="desk-controls">
          <label>Size <input type="range" name="size" min="8" max="240" value="80" data-size>
            <output data-size-out>80 px</output></label>
          <label>Line height <input type="range" name="leading" min="80" max="200" value="100" data-leading>
            <output data-leading-out>1.0</output></label>
          <label>Language <select name="language" data-language>
            ${POEMS.map((poem) =>
              html`<option value="${poem.language}">${poem.name}</option>`
            )}</select></label>
          <div class="desk-ticks">
            <label
              class="check"><input type="checkbox" name="capitals" data-capitals> Capitals</label>
            <label
              class="check"><input type="checkbox" name="tabular" data-tabular> Tabular figures</label>
            <label
              class="check"><input type="checkbox" name="dark" data-dark> On the dark chrome</label>
          </div>
        </div>
        <div class="desk-paper" contenteditable="true" spellcheck="false"
          role="textbox"
          aria-multiline="true" aria-label="Words to set in Rathaus" data-paper
        >Room 204, second floor. 市役所 4階</div>
        <p class="desk-samples" data-samples>
          ${[
            ["Hamburgefonstiv 0123456789", "en", "Latin"],
            ["Съешь ещё этих мягких булок", "ru", "Cyrillic"],
            ["窓口は九時に開きます。", "ja", "Japanese"],
            ["열쇠는 수위실에 있습니다", "ko", "Korean"],
            ["请在此处签名并盖章", "zh", "Simplified Chinese"],
            ["請在此處簽名並蓋章", "zh-TW", "Traditional Chinese"],
            ["1,047.50 − 860.25 = 187.25", "en", "Figures"],
          ].map(([text, language, label]) =>
            html`
              <button type="button" class="key key-small" data-text="${text}"
                data-lang="${language}">${label}</button>
            `
          )}
        </p>
      </section>

      <section class="band" aria-labelledby="poems-title">
        <div class="band-head">
          <h2 id="poems-title">Sixteen poems from a town hall at night</h2>
          <p>
            One for each language Rathaus speaks. Every poem uses every letter of
            its alphabet, so to read it is to proofread the font, and a test keeps
            them honest. Chinese has no alphabet, so there the poems are only
            poems. Choose a letter below one to see its drawing.
          </p>
          <p class="check-row" data-poem-tools hidden>
            <label
              class="check"><input type="checkbox" name="poem-capitals" data-poem-capitals> In capitals</label>
            <label
              class="check"><input type="checkbox" name="poem-all" data-poem-all> All sixteen at once</label>
          </p>
        </div>
        <nav class="poem-index" aria-label="Poems by language" data-poem-index>
          ${POEMS.map((poem) =>
            html`
              <a href="#poem-${poem.language.toLowerCase()}" lang="${poem
                .language}"
              >${poem.endonym}</a>
            `
          )}
        </nav>
        <div class="poems">${POEMS.map(poemEntry)}</div>
        <div class="left-over">
          <h3>What the poems leave out</h3>
          <p>
            Accents of neighbouring languages, currencies, marks and symbols, and
            the fullwidth forms set beside Chinese and Japanese.
          </p>
          ${letterButtons(leftOver())}
        </div>
      </section>

      <section class="band explorer" id="characters"
        aria-labelledby="characters-title"
        data-explorer data-font="fonts/Rathaus-Regular.ttf.gz"
        data-ttf="fonts/Rathaus-Regular.ttf">
        <div class="band-head">
          <h2 id="characters-title">Every character</h2>
          <p>
            Rathaus has more than 12,500: ${String(
              total,
            )} letters, kana, figures and signs, and
            then the Hangul and the Han. Type one to go to it, or walk the sheet
            with the arrow keys.
          </p>
        </div>
        <noscript><p>The explorer reads the font in your browser, so it needs JavaScript.
          The <a href="fonts/Rathaus-Regular.ttf">font file</a> has everything it shows.</p></noscript>
        <div class="explorer-tools" hidden data-tools>
          <label>Find <input type="search" name="find" data-find placeholder="A, 市 or U+5E02"
            autocomplete="off" spellcheck="false"></label>
          <label>Show <select name="script" data-script>
            <option value="all">Everything</option>
            <option value="latin">Latin</option>
            <option value="cyrillic">Cyrillic</option>
            <option value="figures">Figures</option>
            <option value="marks">Punctuation and symbols</option>
            <option value="fullwidth">Fullwidth forms</option>
            <option value="kana">Kana</option>
            <option value="hangul">Hangul</option>
            <option value="han">Han</option>
          </select></label>
          <label>Asked for by <select name="inventory" data-inventory>
            <option value="">any language</option>
            ${POEMS.map((poem) =>
              html`<option value="${poem.language}">${poem.name}</option>`
            )}
          </select></label>
          <output data-count></output>
        </div>
        <div class="explorer-body" hidden data-body>
          <div class="sheet-scroll" data-sheet tabindex="0" role="listbox"
            aria-label="Characters">
            <div class="sheet-room" data-room></div>
          </div>
          <div class="inspector" data-inspector aria-live="polite">
            <div class="inspector-stage">
              <svg data-drawing role="img"></svg>
            </div>
            <div class="inspector-tools">
              <button type="button" class="key key-small"
                data-previous>Previous</button>
              <button type="button" class="key key-small" data-next>Next</button>
              <label
                class="check"><input type="checkbox" checked data-points> Points</label>
              <label
                class="check"><input type="checkbox" checked data-lines> Lines</label>
            </div>
            <h3 data-name></h3>
            <dl class="facts" data-facts></dl>
            <div class="regions" data-regions hidden></div>
            <div class="ladder" data-ladder></div>
            <div class="loupe" data-loupe></div>
            <p class="loupe-note">
              The last row is the character on whole pixels at 10, 12, 14, 16 and 20
              px, as a screen without high density draws it, enlarged four times.
            </p>
          </div>
        </div>
      </section>

      <section class="band" aria-labelledby="mixed-title">
        <div class="band-head">
          <h2 id="mixed-title">Scripts and figures on one line</h2>
          <p>
            A price beside a kanji, a street number beside Hangul. Han
            characters and Hangul stand as tall as the Latin capitals, so a line
            of both keeps one height.
          </p>
        </div>
        <ul class="mixed">
          ${MIXED.map(({ text, language }) =>
            html`<li lang="${
              language ?? "en"
            }"><span class="mixed-large">${text}</span>
          <span class="mixed-small">${text}</span>
          <span class="mixed-tiny">${text}</span></li>`
          )}
        </ul>
        <div class="pair-row">
          <div>
            <h3>Not to be confused</h3>
            <ul class="pairs">${PAIRS.map((pair) =>
              html`<li><span class="pair-large">${pair}</span><span class="pair-small">${pair}</span></li>`
            )}</ul>
          </div>
          <div>
            <h3>Figures that line up</h3>
            <div class="ledgers">
              <p class="ledger-figures">1,111.10<br>2,048.75<br>717.17<br>−40.00
                <span>proportional</span></p>
              <p
                class="ledger-figures tabular">1,111.10<br>2,048.75<br>717.17<br>−40.00
                <span>tabular, <code>tnum</code></span></p>
            </div>
          </div>
          <div>
            <h3>Five characters, four regions</h3>
            <table class="regional">
              ${REGIONS.map(({ language, name }) =>
                html`
                  <tr>
                    <th scope="row">${name}</th>
                    <td lang="${language}">${REGIONAL}</td>
                  </tr>
                `
              )}
            </table>
          </div>
        </div>
      </section>

      <section class="band" aria-labelledby="sizes-title">
        <div class="band-head">
          <h2 id="sizes-title">From a poster down to a footnote</h2>
          <p>
            The kit sets a badge's count at 10 pixels and its body text at 15 or 18.
            Your browser draws this list; Bureau draws the one after it.
          </p>
        </div>
        <ol class="waterfall">
          ${WATERFALL.map((size) =>
            html`<li><span class="waterfall-size">${String(size)}</span>
          <span class="waterfall-line" style="font-size: ${
              String(size)
            }px">Open 9 to 5, Zimmer 12 市役所 시청 Ратуша</span></li>`
          )}
        </ol>
        <div class="raster">
          <figure>
            <div class="raster-scroll">${pictures.tag(
              path,
              "rathaus-small",
              "Rathaus from 9 to 18 pixels on an ordinary screen, enlarged three times",
              {
                pixels: 3,
              },
            )}</div>
            <figcaption>Set by Bureau on an ordinary screen, 9 to 18 pixels, enlarged three times.</figcaption>
          </figure>
        </div>
      </section>

      <section class="band" aria-labelledby="use-title">
        <div class="band-head">
          <h2 id="use-title">At work</h2>
          <p>
            Window titles, ledgers, buttons, hints and a keyboard for Japanese, all
            drawn by Bureau. <a href="${href(
              path,
              "library.html",
            )}">The library</a>
            has the rest.
          </p>
        </div>
        <div class="in-use">
          ${IN_USE.map((row) =>
            html`<div class="in-use-row">${
              row.map(([id, alt]) => pictures.tag(path, id, alt))
            }</div>`
          )}
        </div>
      </section>

      <section class="band colophon" aria-labelledby="colophon-title">
        <div class="band-head">
          <h2 id="colophon-title">Where it comes from</h2>
          <p>
            Rathaus keeps the proportions of Sarah Cadigan-Fried's Jersey 25, a
            pixel face, and draws every letter anew as curves on the same grid. The
            drawings are short programs in the repository. The Han,
            kana and Hangul are Noto Sans, at the weights and the scale that sit
            evenly beside the Latin.
          </p>
          <p>
            It is free to use, change and ship under the
            <a href="fonts/Rathaus-OFL.txt">SIL Open Font License 1.1</a>.
            <a href="${file}">How it is built</a> is part of Bureau's repository.
          </p>
        </div>
      </section>
    `,
  };
}
