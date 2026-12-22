/** A game's changes (`bureau/looks`) laid over one of the kit's tables. */

type Table = Record<string, unknown>;

function isTable(value: unknown): value is Table {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function merged(shipped: unknown, change: unknown): unknown {
  if (change === undefined) return shipped;
  // A list, such as a bevel's lines or an animation's frames, is one drawing:
  // half of it is no use, so a change replaces it whole.
  if (!isTable(shipped) || !isTable(change)) return change;
  const table: Table = { ...shipped };
  for (const [name, value] of Object.entries(change)) {
    table[name] = merged(shipped[name], value);
  }
  return table;
}

/**
 * `shipped` with the changes a game makes to it, each in its place. A name the
 * table does not have is a mistake, since nothing would ever ask for it.
 */
export function withChanges<T>(table: string, shipped: T, change: unknown): T {
  for (const name of Object.keys(change ?? {})) {
    if (name in (shipped as Table)) continue;
    throw new Error(`looks: ${table} has no "${name}"`);
  }
  return merged(shipped, change) as T;
}
