/**
 * What the bundler made before, by a hash of everything it was made from. One
 * folder serves every checkout on the machine.
 */
import { join } from "@std/path";

/** Days an entry is kept: longer than anyone goes between builds. */
const KEPT_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function folder(): string {
  const chosen = Deno.env.get("BUREAU_CACHE");
  if (chosen) return chosen;
  const home = Deno.env.get("HOME") ?? Deno.env.get("USERPROFILE") ?? ".";
  return Deno.build.os === "darwin"
    ? join(home, "Library/Caches/bureau")
    : join(Deno.env.get("XDG_CACHE_HOME") ?? join(home, ".cache"), "bureau");
}

export class RefreshCache {
  readonly #folder = folder();
  #swept = false;

  /** What `make` gave for this key once, on any checkout, or gives now. */
  async get<T>(key: string, make: () => Promise<T>): Promise<T> {
    const path = join(this.#folder, `${key}.json`);
    try {
      return JSON.parse(await Deno.readTextFile(path));
    } catch {
      // Never made, or swept.
    }
    const made = await make();
    await Deno.mkdir(this.#folder, { recursive: true });
    // Another checkout may be writing the same entry: a rename is whole.
    const draft = `${path}.${crypto.randomUUID()}`;
    await Deno.writeTextFile(draft, JSON.stringify(made));
    await Deno.rename(draft, path);
    if (!this.#swept) await this.#sweep();
    return made;
  }

  /** Once a run, and only one that made something. */
  async #sweep(): Promise<void> {
    this.#swept = true;
    const oldest = Date.now() - KEPT_DAYS * DAY_MS;
    for await (const { name } of Deno.readDir(this.#folder)) {
      const path = join(this.#folder, name);
      const made = (await Deno.stat(path).catch(() => null))?.mtime;
      if (made && made.getTime() < oldest) {
        await Deno.remove(path).catch(() => {});
      }
    }
  }
}
