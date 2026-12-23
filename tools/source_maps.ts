/** Source maps: finding where generated code came from, and joining the maps
 * of scripts written one after another. */

export interface SourceMap {
  version: 3;
  sources: string[];
  sourcesContent?: (string | null)[];
  names: string[];
  mappings: string;
}

/** Where a stretch of a generated line came from. All count from 0. */
export interface Segment {
  generatedColumn: number;
  source: number;
  line: number;
  column: number;
}

const DIGITS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const VALUES = new Map([...DIGITS].map((digit, value) => [digit, value]));

function decodeFields(text: string): number[] {
  const fields: number[] = [];
  let value = 0;
  let shift = 0;
  for (const character of text) {
    const digit = VALUES.get(character)!;
    value |= (digit & 31) << shift;
    shift += 5;
    if (digit & 32) continue;
    fields.push(value & 1 ? -(value >>> 1) : value >>> 1);
    value = shift = 0;
  }
  return fields;
}

function encodeField(field: number): string {
  let text = "";
  let rest = field < 0 ? (-field << 1) | 1 : field << 1;
  do {
    const digit = rest & 31;
    rest >>>= 5;
    text += DIGITS[rest > 0 ? digit | 32 : digit];
  } while (rest > 0);
  return text;
}

/** A source map's segments, line by line, each line sorted by column. */
export function decodeMappings(mappings: string): Segment[][] {
  let source = 0;
  let line = 0;
  let column = 0;
  return mappings.split(";").map((lineText) => {
    const segments: Segment[] = [];
    let generatedColumn = 0;
    for (const segmentText of lineText.split(",")) {
      const fields = decodeFields(segmentText);
      generatedColumn += fields[0] ?? 0;
      if (fields.length < 4) continue;
      source += fields[1]!;
      line += fields[2]!;
      column += fields[3]!;
      segments.push({ generatedColumn, source, line, column });
    }
    return segments;
  });
}

/** The segment that covers a generated position: the last one at or before
 * its column. Lines and columns are zero-based. */
export function lookup(
  lines: Segment[][],
  line: number,
  column: number,
): Segment | undefined {
  return lines[line]?.findLast((segment) => segment.generatedColumn <= column);
}

/** @param parts Each script's map and the line its own first line is on, in
 * order. */
export function joinSourceMaps(
  parts: Iterable<{ line: number; map: SourceMap }>,
): SourceMap {
  const joined: Required<SourceMap> = {
    version: 3,
    sources: [],
    sourcesContent: [],
    names: [],
    mappings: "",
  };
  const lines: string[] = [];
  // Fields count from the segment before, in whichever script that was.
  let last: Segment = { generatedColumn: 0, source: 0, line: 0, column: 0 };
  for (const { line, map } of parts) {
    while (lines.length < line) lines.push("");
    const first = joined.sources.length;
    for (const segments of decodeMappings(map.mappings)) {
      let generatedColumn = 0;
      lines.push(
        segments.map((segment) => {
          const source = first + segment.source;
          const text = encodeField(segment.generatedColumn - generatedColumn) +
            encodeField(source - last.source) +
            encodeField(segment.line - last.line) +
            encodeField(segment.column - last.column);
          generatedColumn = segment.generatedColumn;
          last = { ...segment, source };
          return text;
        }).join(),
      );
    }
    joined.sources.push(...map.sources);
    joined.sourcesContent.push(
      ...map.sources.map((_, at) => map.sourcesContent?.[at] ?? null),
    );
  }
  joined.mappings = lines.join(";");
  return joined;
}
