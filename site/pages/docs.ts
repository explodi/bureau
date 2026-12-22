/**
 * The guide: each Markdown file in docs/ as a page, its code coloured, its
 * links to other guides kept on the site and its links into the repository
 * sent to GitHub.
 */
import { basename } from "@std/path";
import * as posix from "@std/path/posix";
import { marked, type Tokens } from "marked";
import { escape, html, raw } from "../html.ts";
import { highlight } from "../highlight.ts";
import { href, type Page, REPOSITORY } from "../layout.ts";

const DOCS = new URL("../../docs/", import.meta.url);

function slug(text: string): string {
  return text.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\w\s-]/g, "")
    .trim().replace(/\s+/g, "-");
}

/** Where a link in docs/<file> leads on the site. */
export function rewriteLink(link: string, page: string): string {
  if (/^[a-z][\w+.-]*:|^#|^\/\//i.test(link)) return link;
  const [path, fragment] = link.split("#") as [string, string | undefined];
  const target = posix.normalize(posix.join("docs", path));
  const suffix = fragment === undefined ? "" : `#${fragment}`;
  if (target.startsWith("docs/") && target.endsWith(".md")) {
    return href(page, target.replace(/\.md$/, ".html")) + suffix;
  }
  if (target === "README.md") return href(page, "index.html");
  const kind = target.endsWith("/") || !posix.extname(target) ? "tree" : "blob";
  return `${REPOSITORY}/${kind}/main/${target}${suffix}`;
}

export function docPages(): Page[] {
  const pages: Page[] = [];
  for (const entry of Deno.readDirSync(DOCS)) {
    if (!entry.isFile || !entry.name.endsWith(".md")) continue;
    const source = Deno.readTextFileSync(new URL(entry.name, DOCS));
    const path = `docs/${basename(entry.name, ".md")}.html`;
    const headings: { depth: number; text: string; id: string }[] = [];
    const renderer = new marked.Renderer();
    renderer.code = ({ text, lang }: Tokens.Code) =>
      html`<pre class="code-block"><code>${
        highlight(text, lang ?? "")
      }</code></pre>`.value;
    renderer.heading = function ({ tokens, depth, text }: Tokens.Heading) {
      const id = slug(text);
      headings.push({ depth, text, id });
      const inner = this.parser.parseInline(tokens);
      return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
    };
    renderer.link = function ({ href: link, title, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      const titled = title ? ` title="${escape(title)}"` : "";
      return `<a href="${
        escape(rewriteLink(link, path))
      }"${titled}>${inner}</a>`;
    };
    const parsed = marked.parse(source, { async: false, renderer, gfm: true });
    // The document's own title goes across the top of the page.
    const body = parsed.replace(/<h1[^>]*>.*?<\/h1>\n?/s, "");
    const title = headings.find((heading) => heading.depth === 1)?.text ??
      entry.name;
    const sections = headings.filter((heading) => heading.depth === 2);
    pages.push({
      path,
      title: `${title}: Bureau`,
      description: source.split("\n\n")[1]?.replace(/\s+/g, " ").trim() ??
        title,
      section: "docs",
      body: html`
        <header class="hero">
          <h1>${title}</h1>
        </header>
        <div class="doc">
          <nav class="doc-index" aria-label="On this page">
            <p>On this page</p>
            <ul>${sections.map((heading) =>
              html`<li><a href="#${heading.id}">${heading.text}</a></li>`
            )}</ul>
          </nav>
          <article class="doc-body">${raw(body)}</article>
        </div>
      `,
    });
  }
  return pages;
}
