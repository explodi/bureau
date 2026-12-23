/**
 * How somebody types one version of a file into the next, for the home page's
 * film: record.ts saves the file as the game runs and the page types the same
 * keys beside the picture, so both follow this one script.
 */

/** One key, or one line's indent: `removed` characters go at `at`, and
 * `inserted` takes their place. */
export interface Stroke {
  /** Milliseconds since the typing began. */
  ms: number;
  at: number;
  removed: number;
  inserted: string;
}

const KEY_MS = 60;
const LINE_MS = 280;
/** Before moving to another part of the file. */
const MOVE_MS = 700;

/** Runs of lines that differ: `from` lines at `a` become `to`. */
interface Hunk {
  a: number;
  from: string[];
  to: string[];
}

/** What turns `before` into `after`, by their longest common lines. */
function hunksOf(before: string[], after: string[]): Hunk[] {
  const common = before.map(() => after.map(() => 0));
  const at = (a: number, b: number) => common[a]?.[b] ?? 0;
  for (let a = before.length - 1; a >= 0; a--) {
    for (let b = after.length - 1; b >= 0; b--) {
      common[a]![b] = before[a] === after[b]
        ? at(a + 1, b + 1) + 1
        : Math.max(at(a + 1, b), at(a, b + 1));
    }
  }
  const hunks: Hunk[] = [];
  let a = 0, b = 0;
  let open: Hunk | undefined;
  while (a < before.length || b < after.length) {
    if (a < before.length && before[a] === after[b]) {
      open = undefined;
      a++, b++;
      continue;
    }
    if (!open) hunks.push(open = { a, from: [], to: [] });
    if (
      b >= after.length || a < before.length && at(a + 1, b) >= at(a, b + 1)
    ) {
      open.from.push(before[a++]!);
    } else open.to.push(after[b++]!);
  }
  return hunks;
}

export function apply(text: string, { at, removed, inserted }: Stroke): string {
  return text.slice(0, at) + inserted + text.slice(at + removed);
}

/** The strokes that turn `before` into `after`, from the top down. */
export function typing(before: string, after: string): Stroke[] {
  const strokes: Stroke[] = [];
  let ms = 0;
  const lines = before.split("\n");
  /** What the hunks above have added to every later line's place. */
  let moved = 0;
  for (const { a, from, to } of hunksOf(lines, after.split("\n"))) {
    const start = moved +
      lines.slice(0, a).reduce((sum, line) => sum + line.length + 1, 0);
    // Whole lines end with their newline; a changed end of file has none.
    const end = a + from.length < lines.length ? "\n" : "";
    const old = from.map((line) => line + "\n").join("").slice(
      0,
      end ? undefined : -1,
    );
    const next = to.map((line) => line + "\n").join("").slice(
      0,
      end ? undefined : -1,
    );
    moved += next.length - old.length;
    // Only what differs is typed, so a prop is added inside its tag. What takes
    // several lines is typed to its end, and leaves no old ending after the caret.
    let head = 0;
    while (head < old.length && old[head] === next[head]) head++;
    let tail = 0;
    const isOneLine = from.length === 1 && to.length === 1;
    while (
      isOneLine &&
      tail < old.length - head && tail < next.length - head &&
      old.at(-1 - tail) === next.at(-1 - tail)
    ) tail++;
    if (strokes.length > 0) ms += MOVE_MS;
    let at = start + head;
    const removed = old.length - head - tail;
    // New lines are typed into an empty one, opened from the end of the one above.
    const isNew = from.length === 0 && end !== "" && at > 0;
    if (isNew) {
      strokes.push({ ms, at: at - 1, removed: 0, inserted: "\n" });
      ms += LINE_MS;
      tail = 1;
    }
    if (removed > 0) {
      strokes.push({ ms, at, removed, inserted: "" });
      ms += LINE_MS;
    }
    // An editor indents a new line and closes a tag by itself.
    const typed = next.slice(head, next.length - tail);
    for (const [inserted] of typed.matchAll(/\n[ ]*|[ ]{2,}|<\/\w+>|[^]/gu)) {
      strokes.push({ ms, at, removed: 0, inserted });
      at += inserted.length;
      ms += inserted[0] === "\n" ? LINE_MS : KEY_MS;
    }
  }
  return strokes;
}
