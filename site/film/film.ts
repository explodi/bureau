/**
 * The home page's film: the example game, recorded as its ui/Shop.tsx was saved piece by
 * piece. record.ts makes it, and writes to film.json when each piece was typed, saved and
 * on screen; site/live.js types them beside it.
 */
import film from "./film.json" with { type: "json" };
import { highlight } from "../highlight.ts";
import { apply, typing } from "./typing.ts";

export const SHOP = new URL(
  "../../examples/liquid_assets/ui/Shop.tsx",
  import.meta.url,
);

/** What is typed, a save to each. The film opens on the file without any of it. */
const PIECES = [
  `      <Basin ducks={basin} />
`,
  `      <Part name="Adverts, by the day">
        <Adverts chosen={advert} />
      </Part>
`,
  `      <Part name="Ducks sold">
        <SalesChart days={days} />
      </Part>
`,
];

/** The file as the film opens on it, then after each save: the last is the game's own. */
export function versions(
  finished = Deno.readTextFileSync(SHOP),
  pieces = PIECES,
): string[] {
  const last = pieces.at(-1);
  if (last === undefined) return [finished];
  if (finished.split(last).length !== 2) {
    throw new Error(`ui/Shop.tsx no longer has, once:\n${last}`);
  }
  const before = finished.replace(last, () => "");
  return [...versions(before, pieces.slice(0, -1)), finished];
}

/** One key pressed, as what it does to the file's lines in colour. */
interface Key {
  /** Seconds into the video. */
  at: number;
  /** `removed` lines from `line` on become `lines`. */
  line: number;
  removed: number;
  lines: string[];
  /** Where it leaves the caret. */
  row: number;
  column: number;
}

/** A run that goes over a line's end is closed there and opened again. */
export function colouredLines(text: string): string[] {
  let open = "";
  return highlight(text.trimEnd(), "tsx").value.split("\n").map((line) => {
    const whole = open + line;
    const spans = whole.match(/<span[^>]*>|<\/span>/g) ?? [];
    open = spans.at(-1)?.startsWith("<span") ? spans.at(-1)! : "";
    return whole + (open && "</span>");
  });
}

function keyOf(at: number, before: string[], after: string[]) {
  let line = 0;
  while (line < after.length && before[line] === after[line]) line++;
  let same = 0;
  while (
    same < Math.min(before.length, after.length) - line &&
    before.at(-1 - same) === after.at(-1 - same)
  ) same++;
  return {
    at,
    line,
    removed: before.length - same - line,
    lines: after.slice(line, after.length - same),
  };
}

/** The line and column of a place in a text. */
function caretAt(text: string, place: number) {
  const upTo = text.slice(0, place).split("\n");
  return { row: upTo.length - 1, column: upTo.at(-1)!.length };
}

/** Everything site/live.js shows, by the video's clock. */
export function filmed() {
  const [opening, ...saved] = versions();
  const keys: Key[] = [];
  let text = opening!;
  let lines = colouredLines(text);
  film.steps.forEach(({ starts }, index) => {
    for (const stroke of typing(text, saved[index]!)) {
      text = apply(text, stroke);
      const next = colouredLines(text);
      keys.push({
        ...keyOf(Math.round(starts * 1000 + stroke.ms) / 1000, lines, next),
        ...caretAt(text, stroke.at + stroke.inserted.length),
      });
      lines = next;
    }
  });
  // Undone in one go as the picture dissolves, so that the end is the beginning again.
  const [first] = typing(opening!, saved[0]!);
  keys.push({
    ...keyOf(film.undone, lines, colouredLines(opening!)),
    ...caretAt(opening!, first!.at),
  });
  return {
    opening: colouredLines(opening!),
    /** The line at the editor's top: what stands above it is only imports. */
    top: opening!.split("\n").findIndex((line) => line.startsWith("export")),
    keys,
    steps: film.steps,
    undone: film.undone,
  };
}
