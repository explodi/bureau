/**
 * HTML as tagged templates: `html\`<p>${text}</p>\`` escapes what it is given,
 * unless it is HTML already (a nested template, or `raw`).
 */

export class Html {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

export type Part = Html | string | number | boolean | null | undefined | Part[];

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escape(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character]!);
}

/** Markup that is trusted as it is: the builder's own, never a reader's. */
export function raw(value: string): Html {
  return new Html(value);
}

function partText(part: Part): string {
  if (part instanceof Html) return part.value;
  if (Array.isArray(part)) return part.map(partText).join("");
  if (part === null || part === undefined || part === false) return "";
  if (part === true) return "";
  return escape(String(part));
}

export function html(strings: TemplateStringsArray, ...parts: Part[]): Html {
  let value = strings[0]!;
  parts.forEach((part, index) => {
    value += partText(part) + strings[index + 1]!;
  });
  return new Html(value);
}

/** Text with `code` spans, as the specimens' words carry them. */
export function inline(text: string): Html {
  return raw(
    text.split(/(`[^`]+`)/).map((piece) =>
      piece.startsWith("`") && piece.endsWith("`") && piece.length > 1
        ? `<code>${escape(piece.slice(1, -1))}</code>`
        : escape(piece)
    ).join(""),
  );
}
