/**
 * Builds the website into site/dist/ (`deno task site`): static pages that
 * need no JavaScript, but for the hero's slider, the home page's playground
 * and the font's explorer.
 *
 * - index.html, the home page (pages/home.ts);
 * - library.html, every section of the kit with its pictures (pages/library.ts);
 * - primitives.html, the elements the kit is made out of (pages/primitives.ts);
 * - rathaus.html, the typeface, with its explorer (pages/rathaus.ts);
 * - foundations.html, the token table (pages/foundations.ts);
 * - docs/<name>.html for each Markdown file in docs/ (pages/docs.ts);
 * - 404.html, which GitHub Pages serves at any missing address.
 *
 * The pictures come from `deno task site:pictures`, which draws them with
 * Bureau into build/site/pictures/ (or the folder SITE_PICTURES names). A
 * picture a page shows that is not there fails the build; `--draft` builds
 * anyway, with the missing ones named in its place.
 *
 * Links between pages are relative, so the site works at any address. Only
 * 404.html carries a `<base>`: BASE_PATH, such as `/bureau/`, the path the
 * site is served under, which the workflow takes from actions/configure-pages.
 */
import { join } from "@std/path";
import { html } from "./html.ts";
import { documentOf, href, type Page } from "./layout.ts";
import { Pictures } from "./picture.ts";
import { GROUPS, PRIMITIVES, SHOWCASE } from "./specimens/groups.ts";
import { homePage } from "./pages/home.ts";
import { libraryPage } from "./pages/library.ts";
import { foundationsPage } from "./pages/foundations.ts";
import { primitivesPage } from "./pages/primitives.ts";
import { rathausData, rathausPage } from "./pages/rathaus.ts";
import { gzip, webFont } from "./fonts.ts";
import { docPages } from "./pages/docs.ts";
import { componentsOf } from "./components.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const SITE = join(ROOT, "site");
const OUT = join(SITE, "dist");
const draft = Deno.args.includes("--draft");
const pictures = new Pictures(
  Deno.env.get("SITE_PICTURES") ?? join(ROOT, "build/site/pictures"),
);
const base = (Deno.env.get("BASE_PATH") ?? "/").replace(/\/?$/, "/");

function notFound(): Page {
  return {
    path: "404.html",
    base,
    title: "No such page: Bureau",
    description: "There is no page at this address.",
    section: "none",
    body: html`<div class="not-found">
  <h1>No such page</h1>
  <p>Nothing on the site lives at this address. The
    <a href="${href("404.html", "library.html")}">library</a> lists every
    component, and the <a href="${
      href("404.html", "docs/integrating.html")
    }">guide</a> says how to put Bureau in a game.</p>
</div>`,
  };
}

const components = await componentsOf(GROUPS);
const pages: Page[] = [
  homePage(GROUPS, pictures, components),
  primitivesPage(PRIMITIVES, pictures),
  libraryPage(GROUPS, pictures, components),
  foundationsPage(SHOWCASE, pictures),
  rathausPage(pictures),
  ...docPages(),
  notFound(),
];

if (pictures.missing.length > 0) {
  const message = `pictures missing from ${pictures.folder}: ${
    [...new Set(pictures.missing)].join(", ")
  }. Draw them with \`deno task site:pictures\`.`;
  if (!draft) throw new Error(message);
  console.warn(message);
}

await Deno.remove(OUT, { recursive: true }).catch(() => {});
await Deno.mkdir(join(OUT, "pictures"), { recursive: true });
await Deno.mkdir(join(OUT, "fonts"), { recursive: true });
await Deno.mkdir(join(OUT, "docs"), { recursive: true });

const documents = pages.map((page) => [page.path, documentOf(page)] as const);
for (const [path, text] of documents) {
  await Deno.writeTextFile(join(OUT, path), text);
}
for (const file of pictures.used) {
  await Deno.copyFile(join(pictures.folder, file), join(OUT, "pictures", file));
}
const FONTS = [
  "Rathaus-Regular.ttf",
  "Rathaus-OFL.txt",
  "diffusion-regular.ttf",
];
for (const font of FONTS) {
  await Deno.copyFile(
    join(ROOT, "assets/fonts", font),
    join(OUT, "fonts", font),
  );
}
const rathaus = await Deno.readFile(
  join(ROOT, "assets/fonts/Rathaus-Regular.ttf"),
);
await Deno.writeFile(
  join(OUT, "fonts/rathaus.woff2"),
  await webFont(rathaus, documents.map(([, text]) => text)),
);
await Deno.writeFile(
  join(OUT, "fonts/Rathaus-Regular.ttf.gz"),
  await gzip(rathaus),
);
await Deno.writeTextFile(join(OUT, "rathaus.json"), rathausData());
for (
  const file of [
    "style.css",
    "xray.js",
    "live.js",
    "play.js",
    "rathaus.js",
    "favicon.svg",
  ]
) {
  await Deno.copyFile(join(SITE, file), join(OUT, file));
}
await Deno.mkdir(join(OUT, "film"));
for (const file of ["film.mp4", "poster.jpg"]) {
  await Deno.copyFile(join(SITE, "film", file), join(OUT, "film", file));
}

console.log(
  `${pages.length} pages and ${pictures.used.size} pictures in ${OUT}`,
);
