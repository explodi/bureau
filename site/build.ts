/**
 * Builds the website into site/dist/ (`deno task site`): static pages that
 * need no JavaScript, but for the hero's slider.
 *
 * - index.html, the home page (pages/home.ts);
 * - library.html, every section of the kit with its pictures (pages/library.ts);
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
import { GROUPS, SHOWCASE } from "./specimens/groups.ts";
import { homePage } from "./pages/home.ts";
import { libraryPage } from "./pages/library.ts";
import { foundationsPage, iconFiles } from "./pages/foundations.ts";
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
  libraryPage(GROUPS, pictures, components),
  foundationsPage(SHOWCASE, pictures),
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
await Deno.mkdir(join(OUT, "icons"), { recursive: true });
await Deno.mkdir(join(OUT, "docs"), { recursive: true });

for (const page of pages) {
  await Deno.writeTextFile(join(OUT, page.path), documentOf(page));
}
for (const file of pictures.used) {
  await Deno.copyFile(join(pictures.folder, file), join(OUT, "pictures", file));
}
for (const icon of iconFiles()) {
  await Deno.copyFile(
    join(ROOT, "assets/icons", icon),
    join(OUT, "icons", icon),
  );
}
const FONTS = [
  "NewJersey25-Regular.ttf",
  "NewJersey25-OFL.txt",
  "BoldPixels.otf",
  "IBMPlexSerif-Regular.ttf",
  "IBMPlexSerif-SemiBold.ttf",
  "IBMPlexSerif-Bold.ttf",
  "diffusion-regular.ttf",
];
for (const font of FONTS) {
  await Deno.copyFile(
    join(ROOT, "assets/fonts", font),
    join(OUT, "fonts", font),
  );
}
for (const file of ["style.css", "xray.js", "favicon.svg"]) {
  await Deno.copyFile(join(SITE, file), join(OUT, file));
}

console.log(
  `${pages.length} pages and ${pictures.used.size} pictures in ${OUT}`,
);
