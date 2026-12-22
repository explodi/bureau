/**
 * The pictures Bureau drew (`deno task site:pictures`), as the pages show
 * them: at their size in UI pixels, which is half their pixels, since they
 * are drawn at twice it. An animation is `<id>.png`, an animated PNG, with
 * its frames beside it as `<id>.<n>.png`: the middle one is the still a
 * reader who asks for less motion sees, a hold half held, a fade half done.
 */
import { join } from "@std/path";
import { type Html, html } from "./html.ts";
import { href } from "./layout.ts";

export class Pictures {
  /** The pictures the pages used, by file name, to copy into the site. */
  readonly used = new Set<string>();
  readonly missing: string[] = [];

  constructor(readonly folder: string) {}

  /** A JSON file the renderer wrote beside the pictures, if it is there. */
  read(file: string): unknown {
    try {
      return JSON.parse(Deno.readTextFileSync(join(this.folder, file)));
    } catch {
      return undefined;
    }
  }

  size(file: string): { width: number; height: number } | undefined {
    let bytes: Uint8Array;
    try {
      const handle = Deno.openSync(join(this.folder, file));
      bytes = new Uint8Array(24);
      handle.readSync(bytes);
      handle.close();
    } catch {
      return undefined;
    }
    const view = new DataView(bytes.buffer);
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }

  has(id: string): boolean {
    return this.size(`${id}.png`) !== undefined ||
      this.size(`${id}.0.png`) !== undefined;
  }

  /** Puts a picture a script shows later in the site, by its id. */
  keep(id: string) {
    if (this.size(`${id}.png`)) this.used.add(`${id}.png`);
    else this.missing.push(id);
  }

  /** The `<img>` for a picture, from the page at `page`. */
  tag(
    page: string,
    id: string,
    alt: string,
    options: {
      eager?: boolean;
      className?: string;
      /** CSS pixels to each of its own, for one drawn to be looked at so. */
      pixels?: number;
    } = {},
  ): Html {
    const file = `${id}.png`;
    let frames = 0;
    while (this.size(`${id}.${frames}.png`) !== undefined) frames += 1;
    const animated = frames > 0;
    const held = `${id}.${Math.floor(frames / 2)}.png`;
    const size = this.size(file) ?? this.size(held);
    if (!size) {
      this.missing.push(id);
      return html`<span class="picture-missing">${id}</span>`;
    }
    const shown = this.size(file) ? file : held;
    this.used.add(shown);
    const width = Math.round(size.width * (options.pixels ?? 0.5));
    const height = Math.round(size.height * (options.pixels ?? 0.5));
    const img = html`
      <img src="${href(
        page,
        `pictures/${shown}`,
      )}" width="${width}" height="${height}"
        alt="${alt}" ${options.eager ? "" : html`
          loading="lazy"
        `} decoding="async" ${options.className
          ? html`
            class="${options.className}"
          `
          : ""}${options.pixels
          ? html`
            style="image-rendering: pixelated"
          `
          : ""}>
    `;
    if (!animated || shown === held) return img;
    this.used.add(held);
    return html`<picture><source media="(prefers-reduced-motion: reduce)" srcset="${
      href(page, `pictures/${held}`)
    }">${img}</picture>`;
  }
}
