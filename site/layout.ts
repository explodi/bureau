/**
 * The frame around every page of the website: the document, the menu bar
 * along its top and the footer. Links are relative, so the site works at any
 * address; only 404.html, served at any address, carries a `<base>`. What a
 * page tells other sites about itself is absolute, from SITE_URL.
 */
import * as posix from "@std/path/posix";
import { type Html, html, type Part } from "./html.ts";

export const REPOSITORY = Deno.env.get("SITE_REPOSITORY_URL") ??
  "https://github.com/explodi/bureau";
const SITE = (Deno.env.get("SITE_URL") ?? "https://bureau.tubatuba.net")
  .replace(/\/$/, "");

export type Section =
  | "home"
  | "primitives"
  | "library"
  | "foundations"
  | "rathaus"
  | "docs"
  | "none";

export interface Page {
  /** Its path in the built site, such as `docs/integrating.html`. */
  path: string;
  title: string;
  description: string;
  section: Section;
  body: Html;
  /** Scripts the page runs, as paths in the built site. */
  scripts?: string[];
  /** A `<base href>`, for a page served at any address. */
  base?: string;
}

/** `to`, a path in the built site, as seen from the page at `from`. */
export function href(from: string, to: string): string {
  const [path, fragment] = to.split("#") as [string, string | undefined];
  let relative = path === ""
    ? ""
    : posix.relative(posix.dirname(from), path) || posix.basename(path);
  if (relative.endsWith("index.html") && relative !== "index.html") {
    relative = relative.slice(0, -"index.html".length);
  }
  return fragment === undefined ? relative : `${relative}#${fragment}`;
}

const NAVIGATION: { section: Section; label: string; path: string }[] = [
  { section: "primitives", label: "Primitives", path: "primitives.html" },
  { section: "library", label: "Library", path: "library.html" },
  { section: "foundations", label: "Foundations", path: "foundations.html" },
  { section: "rathaus", label: "Rathaus", path: "rathaus.html" },
  { section: "docs", label: "Guide", path: "docs/integrating.html" },
];

function menuBar(page: Page): Html {
  return html`
    <header class="menubar">
      <nav class="menubar-row" aria-label="Site">
        <a class="wordmark" href="${href(
          page.path,
          "index.html",
        )}" ${page.section === "home"
          ? html`
            aria-current="page"
          `
          : ""}>Bureau</a>
        <ul class="menubar-links">
          ${NAVIGATION.map((item) =>
            html`<li class="to-${item.section}"><a href="${
              href(page.path, item.path)
            }"${
              item.section === page.section
                ? html`
                  aria-current="page"
                `
                : ""
            }>${item.label}</a></li>`
          )}
          <li><a href="${REPOSITORY}">GitHub</a></li>
        </ul>
      </nav>
    </header>
  `;
}

function footer(page: Page): Html {
  const fontLicence = href(page.path, "fonts/Rathaus-OFL.txt");
  return html`<footer class="footer">
  <div class="footer-row">
    <p>
      Bureau is MIT licensed. It is the UI technology of
      <a href="https://microlandia.city">Microlandia</a>.
    </p>
    <p>
      Every picture of the kit on this site was drawn by Bureau through its
      Metal backend. The <a href="${
    href(page.path, "library.html")
  }">library</a> shows
      the TSX behind each of its own.
      The site is set in <a href="${
    href(page.path, "rathaus.html")
  }">Rathaus</a>
      (<a href="${fontLicence}">OFL 1.1</a>), and its code in Diffusion.
      The racing game's garage is set in
      <a href="${REPOSITORY}/tree/main/site/art/fonts">Michroma and Chakra
      Petch</a> (OFL 1.1).
      See the <a href="${REPOSITORY}/tree/main/assets/fonts">font files</a>
      and <a href="${REPOSITORY}/blob/main/THIRD_PARTY_NOTICES.md">notices</a>.
    </p>
    <ul class="footer-links">
      <li><a href="${href(page.path, "index.html")}">Home</a></li>
      ${
    NAVIGATION.map((item) =>
      html`<li><a href="${href(page.path, item.path)}">${item.label}</a></li>`
    )
  }
      <li><a href="${REPOSITORY}">Source</a></li>
    </ul>
  </div>
</footer>`;
}

export function documentOf(page: Page): string {
  const address = `${SITE}/${page.path === "index.html" ? "" : page.path}`;
  const scripts: Part = (page.scripts ?? []).map((script) =>
    html`<script src="${href(page.path, script)}" defer></script>`
  );
  return `<!doctype html>\n` + html`
    <html lang="en">
      <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${page.base ? html`<base href="${page.base}">` : ""}
    <title>${page.title}</title>
    <meta name="description" content="${page.description}">
    <meta property="og:title" content="${page.title}">
    <meta property="og:description" content="${page.description}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Bureau">
    <meta property="og:image" content="${SITE}/pictures/hero.png">
    <meta property="og:image:alt" content="A game's screen drawn by Bureau: a budget window, a district instrument and controller prompts over a city map.">
    <meta name="twitter:card" content="summary_large_image">
    ${page.base ? "" : html`
      <meta property="og:url" content="${address}">
      <link rel="canonical" href="${address}">
    `}
    <link rel="icon" type="image/svg+xml" href="${href(
      page.path,
      "favicon.svg",
    )}">
    <link rel="preload" as="font" type="font/woff2" crossorigin href="${href(
      page.path,
      "fonts/rathaus.woff2",
    )}">
    <link rel="stylesheet" href="${href(page.path, "style.css")}">
    ${scripts}
      </head>
      <body class="page-${page.section}">
    ${// A `<base>` would send the fragment to another page.
    page.base ? "" : html`<a class="skip" href="#main">Skip to the content</a>`}
    ${menuBar(page)}
    <main id="main">
    ${page.body}
    </main>
    ${footer(page)}
      </body>
    </html>
  `.value;
}
