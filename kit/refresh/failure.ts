/** Why an edit is not on screen, told by the source as it is written. */
import { decodeMappings, lookup } from "../../tools/source_maps.ts";

export interface UpdateFailure {
  message: string;
  /** Where it threw, a line per frame. */
  stack: string;
  /** The component that threw, when one did. */
  component: string | null;
}

export function tellFailure(
  { component, message, stack }: UpdateFailure,
): string {
  const what = component ? `${component} threw ${message}` : message;
  return stack ? `${what}\n${stack}` : what;
}

/** One line of a stack; V8 follows an evaluated script's name with
 * `, <anonymous>`, which Hermes does not. */
const FRAME = /^\s*at (.+) \((.+?)(?:, <anonymous>)?:(\d+):(\d+)\)$/;

/**
 * The frames in updated modules, at the lines of their files: React's own say
 * nothing of an edit. Every frame as the engine names it when none is.
 *
 * @param mappings Each updated module's, by its id. They count from the second
 * line of the script it ran as.
 */
export function readStack(
  stack: string,
  mappings: ReadonlyMap<string, string>,
): string {
  const frames = stack.split("\n").filter((line) => FRAME.test(line));
  const read = frames.flatMap((frame) => {
    const [, name, id, line, column] = FRAME.exec(frame)!;
    const lines = decodeMappings(mappings.get(id!) ?? "");
    const from = lookup(lines, Number(line) - 2, Number(column) - 1);
    if (!from) return [];
    return `    at ${name} (${id}:${from.line + 1}:${from.column + 1})`;
  });
  return (read.length > 0 ? read : frames).join("\n");
}
