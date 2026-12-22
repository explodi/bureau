/**
 * The site's web fonts, cut from the bundled Rathaus.
 *
 * Every page loads a small WOFF2 of Latin, Cyrillic and whatever else the
 * built pages themselves say. The Rathaus page's explorer needs all of it,
 * so the whole font goes out too, compressed, for the page to open itself.
 */
import { Buffer } from "node:buffer";
import subsetFont from "subset-font";

/** Every character the pages print, and the ones a person may type. */
export async function webFont(
  font: Uint8Array,
  pages: string[],
): Promise<Uint8Array> {
  const characters = new Set(pages.join(""));
  for (let code = 0x20; code < 0x530; code += 1) {
    characters.add(String.fromCharCode(code));
  }
  return await subsetFont(Buffer.from(font), [...characters].join(""), {
    targetFormat: "woff2",
    // The copyright, licence and its address go with every copy of the font.
    preserveNameIds: [0, 13, 14],
  });
}

export async function gzip(bytes: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([bytes]).stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
