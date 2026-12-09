/**
 * The pad keyboard's keys and how a D-pad walks them: left and right along a
 * row, wrapping at its ends; up and down to the key in the next row nearest
 * above or below. Each row starts at its indent, as a keyboard's are
 * staggered, so where a key stands follows from the widths alone, and no
 * measured layout can make a press land in another row.
 */
import type { SupportedLanguage } from "../i18n/language.ts";
import {
  ACCENT_KEYS,
  CYRILLIC_KEYS,
  HANGUL_KEYS,
  KANA_KEYS,
  LETTER_KEYS,
  NUMBER_KEYS,
  type PadKeyboard,
  SYMBOL_KEYS,
} from "./pad_text.ts";

export type PadKeyboardPage = "letters" | "numbers" | "symbols";

export type PadKey =
  | { kind: "char"; char: string }
  | { kind: "page"; page: PadKeyboardPage }
  | { kind: "shift" | "backspace" | "space" | "enter" }
  /** Kana's voiced marks and small kana, applied to the last kana typed. */
  | { kind: "voicing" | "small" }
  /** A reading's candidate character, inserting it. */
  | { kind: "candidate"; char: string }
  /** The reading as typed, inserted unconverted. */
  | { kind: "commit" }
  /** The candidates' page before or after. */
  | { kind: "turn"; step: 1 | -1 };

/** A row of keys, starting `indent` letter keys in from the left. */
export type PadKeyRow = { indent: number; keys: PadKey[] };

export type Direction = "up" | "down" | "left" | "right";
export type KeyPlace = { row: number; col: number };

/** A key's width in letter keys. */
export function keySpan(key: PadKey): number {
  switch (key.kind) {
    case "char":
    case "candidate":
      return 1;
    // Enter then ends under Backspace, at the right of the top row.
    case "space":
      return 8;
    case "enter":
    case "commit":
      return 2;
    default:
      return 1.5;
  }
}

/**
 * The keys of one page of a keyboard, top row first. Backspace ends the first
 * row of the page's own keys, as on a PC, in every keyboard, so it stays put
 * when LT and RT change keyboards; a language's letters sit in rows above.
 */
export function padKeyRows(
  keyboard: PadKeyboard,
  page: PadKeyboardPage,
  language: SupportedLanguage,
): PadKeyRow[] {
  const chars = (row: string): PadKey[] =>
    Array.from(row, (char) => ({ kind: "char", char }));
  const row = (keys: PadKey[], indent = 0): PadKeyRow => ({ indent, keys });
  const backspace: PadKey = { kind: "backspace" };
  const bottom = row([
    { kind: "page", page: page === "letters" ? "numbers" : "letters" },
    { kind: "space" },
    { kind: "enter" },
  ]);
  if (page !== "letters") {
    const [first, second, third] = page === "numbers"
      ? NUMBER_KEYS
      : SYMBOL_KEYS;
    const other = page === "numbers" ? "symbols" : "numbers";
    return [
      row([...chars(first!), backspace]),
      row(chars(second!)),
      row([{ kind: "page", page: other }, ...chars(third!)]),
      bottom,
    ];
  }
  if (keyboard === "hiragana" || keyboard === "katakana") {
    const [first, ...rest] = KANA_KEYS.map(chars);
    const last = rest.pop()!;
    return [
      row([...first!, backspace]),
      ...rest.map((keys) => row(keys)),
      row([...last, { kind: "voicing" }, { kind: "small" }]),
      bottom,
    ];
  }
  const letters = keyboard === "hangul"
    ? HANGUL_KEYS
    : keyboard === "cyrillic"
    ? CYRILLIC_KEYS[language] ?? LETTER_KEYS
    : LETTER_KEYS;
  const [first, second, third] = letters;
  const accents = keyboard === "accents" ? ACCENT_KEYS[language] ?? [] : [];
  return [
    ...accents.map((keys) => row(chars(keys))),
    row([...chars(first!), backspace]),
    row(chars(second!), 0.5),
    row([{ kind: "shift" }, ...chars(third!)]),
    bottom,
  ];
}

/** Where a D-pad press moves from `at`; an edge above or below holds. */
export function nextKey(
  rows: readonly PadKeyRow[],
  at: KeyPlace,
  direction: Direction,
): KeyPlace {
  const keys = rows[at.row]!.keys;
  if (direction === "left" || direction === "right") {
    const step = direction === "right" ? 1 : keys.length - 1;
    return { row: at.row, col: (at.col + step) % keys.length };
  }
  const target = at.row + (direction === "down" ? 1 : -1);
  if (target < 0 || target >= rows.length) return at;
  const centers = keyCenters(rows);
  const here = centers[at.row]![at.col]!;
  const distances = centers[target]!.map((center) => Math.abs(center - here));
  return { row: target, col: distances.indexOf(Math.min(...distances)) };
}

/** Each key's centre, in letter keys from the left edge. */
function keyCenters(rows: readonly PadKeyRow[]): number[][] {
  return rows.map((row) => {
    let left = row.indent;
    return row.keys.map((key) => {
      const center = left + keySpan(key) / 2;
      left += keySpan(key);
      return center;
    });
  });
}
