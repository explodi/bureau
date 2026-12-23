/**
 * A developer bundle's modules, each replaceable while the program runs.
 *
 * Importers hold a module's facade, a getter for each export, and read
 * through it at every use. So a replaced module reaches them at their next
 * call without their running again, and a module with state of its own keeps
 * it when something it imports is edited.
 *
 * A value taken while a module ran (`const MAX = LIMIT * 2`) is the
 * exception. Every such read is recorded with what it gave, and a module
 * that read something now different runs again too.
 */

export type Exports = Record<string, unknown>;

/** What a module's compiled code is called with (tools/refresh_modules.ts). */
export type ModuleCode = (
  require: (id: string) => Exports,
  exports: Exports,
  scope: ModuleScope,
) => void;

export interface ModuleSource {
  id: string;
  /** Tells one edit of it from another. */
  version: string;
  /** Its exports, known before it runs: a cycle's modules read each other. */
  names: readonly string[];
  /** Whether something may hold what it made: an object keeps the methods of
   * the class it was made from, and a closure its code. */
  makes: boolean;
  code: ModuleCode;
}

/**
 * A binding's value from the module's last run, or its first one. `key` names
 * the binding and how it is first set, so an edit to that starts it afresh, as
 * Fast Refresh does a `useState`.
 */
export type Keep = <T>(key: string, read: () => T, first: () => T) => T;

export interface ModuleScope {
  keep: Keep;
  register(type: unknown, name: string): void;
  sign(): (...args: unknown[]) => unknown;
}

/** One execution of a module's code. */
interface Run {
  exports: Exports;
  /** What it read of other modules while it ran. */
  read: Map<Module, Map<string, unknown>>;
  kept: Map<string, () => unknown>;
}

interface Module {
  source: ModuleSource;
  facade: Exports;
  /** Null until it runs, and while a replacement waits to run. */
  run: Run | null;
  /** The run a replacement follows, whose kept values it takes over. */
  last: Run | null;
}

export interface Replaced {
  /** The modules that ran, in order. */
  ran: ModuleSource[];
  /** Whether any export changed that is more than a component. */
  changesValues: boolean;
  undo(): void;
}

export interface RegistryOptions {
  /** npm packages, linked into the bundle and never replaced. */
  packages: Record<string, Exports>;
  /** Hears of each component and each hook signature as a module runs. */
  register(type: unknown, id: string): void;
  sign(): (...args: unknown[]) => unknown;
  /** Whether both values are versions of one component, which React swaps by
   * itself wherever the old one is held. */
  isSameComponent(before: unknown, after: unknown): boolean;
}

function isPlain(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === Array.prototype;
}

/** Whether two values hold the same data; functions differ by identity. */
export function sameData(before: unknown, after: unknown): boolean {
  if (Object.is(before, after)) return true;
  if (!isPlain(before) || !isPlain(after)) return false;
  if (Array.isArray(before) !== Array.isArray(after)) return false;
  const keys = Object.keys(before);
  if (keys.length !== Object.keys(after).length) return false;
  return keys.every((key) =>
    Object.hasOwn(after, key) && sameData(before[key], after[key])
  );
}

export class ModuleRegistry {
  readonly #options: RegistryOptions;
  /** In the order they first ran, so dependencies come first. */
  readonly #modules = new Map<string, Module>();
  readonly #order = new Set<Module>();
  #running: Run | null = null;

  constructor(options: RegistryOptions) {
    this.#options = options;
  }

  define(source: ModuleSource): void {
    const module: Module = { source, facade: {}, run: null, last: null };
    this.#modules.set(source.id, module);
    this.#describe(module, source.names);
  }

  /** The version of each module, by id. */
  versions(): Record<string, string> {
    return Object.fromEntries(
      [...this.#modules].map(([id, { source }]) => [id, source.version]),
    );
  }

  /** `id`'s exports, running it if it has not run. */
  readonly require = (id: string): Exports => {
    const module = this.#modules.get(id);
    if (!module) {
      const linked = this.#options.packages[id];
      if (linked) return linked;
      throw new Error(`No module ${id} in this bundle`);
    }
    if (!module.run) this.#execute(module);
    return module.facade;
  };

  /**
   * Puts `sources` in place of the modules they name and runs again those
   * that had run, then every module whose own values came from them. If one
   * throws, everything is as it was.
   *
   * @param gone Modules that the program has no longer, by id: they would
   * otherwise run again when something they read changes.
   */
  replace(
    sources: readonly ModuleSource[],
    gone: readonly string[] = [],
  ): Replaced {
    const before = new Map<Module, { source: ModuleSource; run: Run | null }>();
    const ran = new Set<Module>();
    const dropped = gone.flatMap((id) => this.#modules.get(id) ?? []);
    for (const module of dropped) {
      this.#modules.delete(module.source.id);
      this.#order.delete(module);
    }
    const undo = () => {
      for (const module of dropped) {
        this.#modules.set(module.source.id, module);
        if (module.run) this.#order.add(module);
      }
      for (const [module, { source, run }] of before) {
        module.source = source;
        module.run = run;
      }
    };
    const clear = (module: Module) => {
      if (!before.has(module)) {
        before.set(module, { source: module.source, run: module.run });
      }
      module.last = module.run;
      module.run = null;
    };
    const run = (module: Module) => {
      if (!module.run) this.#execute(module);
      ran.add(module);
    };

    const edited = new Set<Module>();
    for (const source of sources) {
      const module = this.#modules.get(source.id);
      if (!module) {
        this.define(source);
        continue;
      }
      // All are cleared before any runs, so one that reads another gets its
      // new values whichever comes first.
      if (module.run) edited.add(module);
      clear(module);
      module.source = source;
      this.#describe(module, source.names);
    }

    try {
      for (const module of [...this.#order]) {
        if (edited.has(module)) run(module);
      }
      const isStale = (module: Module) => {
        for (const [from, values] of module.run?.read ?? []) {
          if (!before.has(from)) continue;
          for (const [name, value] of values) {
            if (this.#differs(value, from.run?.exports[name])) return true;
          }
        }
        return false;
      };
      // An edited one too: it may have read a value whose own module had yet to
      // run again. Each only once, so a cycle ends.
      const reran = new Set<Module>();
      for (let settled = false; !settled;) {
        settled = true;
        for (const module of [...this.#order]) {
          if (reran.has(module) || !isStale(module)) continue;
          reran.add(module);
          clear(module);
          run(module);
          settled = false;
        }
      }
    } catch (error) {
      undo();
      throw error;
    }

    const changesValues = [...ran].some((module) => {
      const was = before.get(module)!.run!.exports;
      const is = module.run!.exports;
      return Object.keys({ ...was, ...is }).some((name) =>
        this.#differs(was[name], is[name])
      );
    });
    return {
      ran: [...ran].map((module) => module.source),
      changesValues,
      undo,
    };
  }

  #differs(before: unknown, after: unknown): boolean {
    return !this.#options.isSameComponent(before, after) &&
      !sameData(before, after);
  }

  /** Gives the facade a getter for each export it lacks. */
  #describe(module: Module, names: readonly string[]): void {
    for (const name of names) {
      if (Object.hasOwn(module.facade, name)) continue;
      Object.defineProperty(module.facade, name, {
        enumerable: true,
        get: () => {
          // Cleared for replacement and not run yet: this reader needs it now.
          const run = module.run ?? this.#execute(module);
          const value = run.exports[name];
          if (this.#running !== null && this.#running !== run) {
            let values = this.#running.read.get(module);
            if (!values) this.#running.read.set(module, values = new Map());
            values.set(name, value);
          }
          return value;
        },
      });
    }
  }

  #execute(module: Module): Run {
    const run: Run = { exports: {}, read: new Map(), kept: new Map() };
    const last = module.last;
    const outer = this.#running;
    module.run = run;
    this.#running = run;
    try {
      module.source.code(this.require, run.exports, {
        keep: (key, read, first) => {
          run.kept.set(key, read);
          const value = last?.kept.get(key) as typeof read | undefined;
          return value ? value() : first();
        },
        register: (type, name) =>
          this.#options.register(type, `${module.source.id} ${name}`),
        sign: this.#options.sign,
      });
    } catch (error) {
      module.run = null;
      throw error;
    } finally {
      this.#running = outer;
    }
    // What `export *` brought, known only now.
    this.#describe(module, Object.keys(run.exports));
    this.#order.add(module);
    return run;
  }
}
