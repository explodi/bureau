/**
 * A developer bundle whose modules the running program can replace: each
 * source file compiled on its own (refresh_modules.ts), linked into one script
 * that registers them with kit/refresh/runtime.ts.
 *
 * What a file compiled to is cached for every checkout on the machine, so a
 * bundle costs only the files that nobody has compiled before.
 */
import { version as babelVersion } from "@babel/core";
import { rolldown, VERSION as rolldownVersion } from "rolldown";
import { createHash } from "node:crypto";
import { fromFileUrl, join, relative } from "@std/path";
import { compilerPath, readPin } from "./fetch_hermes.ts";
import type { Holder } from "../kit/refresh/components.ts";
import { joinSourceMaps, type SourceMap } from "./source_maps.ts";
import { lowerForHermes } from "./lower.ts";
import { RefreshCache } from "./refresh_cache.ts";
import {
  type CompiledModule,
  compileModule,
  type ModuleCompiler,
} from "./refresh_modules.ts";

export interface RefreshProgram extends ModuleCompiler {
  /** The module that starts the program, by id. */
  entry: string;
  /** Components that mount afresh when code behind what they hold changes. */
  holders: Holder[];
  /** Modules that only a program starting over can change. */
  isFixed(id: string): boolean;
}

export interface LinkedModule extends CompiledModule {
  /** A hash of its code. */
  version: string;
}

/** A source file that does not compile; the message says where. */
export class ModuleError extends Error {}

/** What a compiler says of a file, over the line at fault: rolldown draws its
 * own, in colors, and Babel adds its stack. */
function describeFault(id: string, error: unknown, source: string): string {
  const { errors: [fault] = [error] } = error as { errors?: unknown[] };
  const { message, loc } = fault as Error & {
    loc?: { line: number; column: number };
  };
  // deno-lint-ignore no-control-regex
  const said = message.replace(/\x1b\[[0-9;]*m/g, "").split("\n")[0]!
    .replace(/^(?:\[[A-Z_]+\]|(?:\w:)?\/\S+:) /, "")
    .replace(/ \(\d+:\d+\)$/, "");
  if (!loc) return `${id}: ${said}`;
  const line = source.split("\n")[loc.line - 1] ?? "";
  return `${id}:${loc.line}:${loc.column + 1}: ${said}\n${line.trim()}`;
}

/** Forward slashes on Windows too: a module's id is part of its path, and reads
 * the same in every checkout and in a program's `isFixed` and `holders`. */
const slashed = (path: string) =>
  Deno.build.os === "windows" ? path.replaceAll("\\", "/") : path;

const hashOf = (...parts: string[]) =>
  createHash("sha256").update(parts.join("\0")).digest("hex");

/** The names a source imports, for what each resolves to. A comment's or a
 * string's only makes the key more particular. */
const IMPORTED = /\b(?:from|import)\b[\s(]*["']([^"'\n]+)["']/g;

const RUNTIME = slashed(fromFileUrl(
  new URL("../kit/refresh/runtime.ts", import.meta.url),
));

/** What kit/refresh/runtime.ts needs, whatever the program imports. */
const REACT = [
  "react",
  "react/jsx-runtime",
  "react/compiler-runtime",
  "react-reconciler",
];

/** Files compiled at a time: rolldown runs each on its own threads. */
const COMPILED_AT_ONCE = 8;

/** The tools a module's code depends on, whichever checkout runs them. */
async function toolsKey(): Promise<string> {
  const own = ["refresh_modules.ts", "lower.ts"].map((name) =>
    Deno.readTextFile(new URL(name, import.meta.url))
  );
  const compiler = new URL(
    "../package.json",
    import.meta.resolve("babel-plugin-react-compiler"),
  );
  const { version } = JSON.parse(await Deno.readTextFile(compiler));
  return hashOf(
    babelVersion,
    rolldownVersion,
    version,
    ...await Promise.all(own),
  );
}

export class RefreshBundle {
  readonly program: RefreshProgram;
  /** Every module the entry leads to, by id, as `read` last found them. */
  modules: ReadonlyMap<string, LinkedModule> = new Map();
  readonly #cache = new RefreshCache();
  /** Each file as last read, with what tells whether it has changed since. */
  readonly #files = new Map<
    string,
    { stamp: string; module: LinkedModule; hasGlob: boolean }
  >();
  #tools: Promise<string> | null = null;
  #waiting: Array<() => void> = [];
  #compiling = 0;

  constructor(program: RefreshProgram) {
    this.program = {
      ...program,
      root: slashed(program.root),
      resolve: (specifier, importer) =>
        slashed(program.resolve(specifier, importer)),
    };
  }

  /**
   * Brings `modules` up to date with the files on disk. Throws a ModuleError
   * and keeps the last ones when a file does not compile.
   *
   * @param edits Source that stands in for a file's, by the module's id.
   */
  async read(edits: Readonly<Record<string, string>> = {}): Promise<void> {
    const found = new Map<string, LinkedModule | null>();
    const follow = async (id: string, importer: string): Promise<void> => {
      if (found.has(id)) return;
      found.set(id, null);
      const module = await this.#module(id, importer, edits[id]);
      found.set(id, module);
      await Promise.all(module.imports.map((next) => follow(next, id)));
    };
    await follow(this.program.entry, "the program");
    // In one order whichever file was read first.
    this.modules = new Map(
      [...found as Map<string, LinkedModule>].sort(([a], [b]) =>
        a < b ? -1 : 1
      ),
    );
  }

  /**
   * Writes the program into `folder` as a developer bundle has it: the
   * script, its map and its bytecode. False when they are there already.
   */
  async write(folder: string): Promise<boolean> {
    const script = join(folder, "bundle.lowered.js");
    const bytecode = join(folder, "bundle.hbc");
    const { code, map } = await this.link(folder);
    const last = await Deno.readTextFile(script).catch(() => null);
    const isCompiled = await Deno.stat(bytecode).then(() => true, () => false);
    if (last === code && isCompiled) return false;
    await Deno.mkdir(folder, { recursive: true });
    // Without it, a compile that fails leaves nothing that passes for new.
    await Deno.remove(bytecode).catch(() => {});
    await Deno.writeTextFile(script, code);
    await Deno.writeTextFile(`${script}.map`, JSON.stringify(map));
    // With -g2 the bytecode names the script's lines by itself. -Og compiles
    // in a quarter of -O's time and adds 0.05 ms to a frame's JavaScript.
    await Deno.writeTextFile(
      `${bytecode}.map`,
      JSON.stringify({ version: 3, sources: [], names: [], mappings: "" }),
    );
    const { success, stderr } = await new Deno.Command(
      compilerPath(await readPin()),
      {
        args: ["-Og", "-g2", "-w", "-emit-binary", "-out", bytecode, script],
        stderr: "piped",
      },
    ).output();
    if (!success) throw new Error(new TextDecoder().decode(stderr));
    return true;
  }

  /** The program as one script, and the map back to its sources, which names
   * them from `folder`. */
  async link(folder: string): Promise<{ code: string; map: SourceMap }> {
    const parts = [await this.#prelude()];
    const maps: Array<{ line: number; map: SourceMap }> = [];
    const up = relative(folder, this.program.root);
    let line = parts[0]!.split("\n").length;
    for (const module of this.modules.values()) {
      if (module.map) {
        const sources = [slashed(join(up, module.id))];
        // The line before its code is the head of the function around it.
        maps.push({ line: line + 1, map: { ...module.map, sources } });
      }
      const { id, version, names, makes, code } = module;
      const told = JSON.stringify([id, version, names, makes !== null]);
      const text = `__refresh.define(${told.slice(1, -1)}, ${code});`;
      parts.push(text);
      line += text.split("\n").length;
    }
    const { entry, holders } = this.program;
    parts.push(
      `__refresh.start(${JSON.stringify(entry)}, ${JSON.stringify(holders)});`,
    );
    return { code: parts.join("\n"), map: joinSourceMaps(maps) };
  }

  async #module(
    id: string,
    importer: string,
    edit: string | undefined,
  ): Promise<LinkedModule> {
    const path = this.program.root + id;
    const file = await Deno.stat(path).catch(() => null);
    if (!file && edit === undefined) {
      throw new ModuleError(`${importer} imports ${id}, which is not there`);
    }
    const stamp = edit ?? `${file!.mtime?.getTime()} ${file!.size}`;
    const last = this.#files.get(id);
    if (last?.stamp === stamp && !last.hasGlob) return last.module;
    const source = edit ?? await Deno.readTextFile(path);
    // What a glob finds is not in the source.
    const hasGlob = source.includes("import.meta.glob");
    try {
      const { define, env } = this.program;
      // An edit seldom gives the React Compiler something to compile in a
      // file where it had nothing.
      const memoizes = last?.module.isMemoized ?? true;
      const compile = () =>
        this.#inTurn(() => compileModule(source, path, this.program, memoizes));
      const key = hashOf(
        await (this.#tools ??= toolsKey()),
        JSON.stringify([define, env, memoizes]),
        id,
        source,
        // From the program's folder, so that every checkout shares the entry.
        ...[...source.matchAll(IMPORTED)].map(([, name]) =>
          this.program.resolve(name!, path).replace(this.program.root, "")
        ),
      );
      const compiled = hasGlob
        ? await compile()
        : await this.#cache.get(key, compile);
      const version = hashOf(compiled.code).slice(0, 16);
      const module = { ...compiled, version };
      this.#files.set(id, { stamp, module, hasGlob });
      return module;
    } catch (error) {
      throw new ModuleError(describeFault(id, error, source), { cause: error });
    }
  }

  async #inTurn<T>(work: () => Promise<T>): Promise<T> {
    if (this.#compiling >= COMPILED_AT_ONCE) {
      await new Promise<void>((resolve) => this.#waiting.push(resolve));
    }
    this.#compiling++;
    try {
      return await work();
    } finally {
      this.#compiling--;
      this.#waiting.shift()?.();
    }
  }

  /** The refresh runtime and the npm packages, which run before any module.
   * Throws a ModuleError when one is not installed. */
  async #prelude(): Promise<string> {
    const importers = new Map(REACT.map((name) => [name, "the runtime"]));
    for (const { id, packages } of this.modules.values()) {
      for (const name of packages) importers.set(name, id);
    }
    const names = [...importers.keys()].sort();
    const quoted = names.map((name) => JSON.stringify(name));
    const source = [
      `import { installRefresh } from ${JSON.stringify(RUNTIME)};`,
      ...quoted.map((name, at) => `import * as package${at} from ${name};`),
      `installRefresh({${quoted.map((name, at) => `${name}: package${at}`)}});`,
    ].join("\n");
    // Inside the program's folder, where its packages resolve from first.
    const entry = `${this.program.root}refresh-prelude.js`;
    let missing: ModuleError | null = null;
    const bundle = await rolldown({
      input: entry,
      logLevel: "silent",
      plugins: [{
        name: "prelude",
        async resolveId(id, importer) {
          if (id === entry) return id;
          if (id === RUNTIME) return null;
          // Two Reacts cannot draw one tree, so every importer gets Bureau's.
          const isReact = /^react(?:-reconciler)?(?:\/|$)/.test(id);
          if (importer !== entry && !isReact) return null;
          // A game may have a package in its own folder or in Bureau's.
          for (const from of isReact ? [RUNTIME] : [importer, RUNTIME]) {
            const found = await this.resolve(id, from, { skipSelf: true });
            if (found) return found;
          }
          missing = new ModuleError(
            `${
              importers.get(id) ?? importer
            } imports ${id}, which does not resolve`,
          );
          throw missing;
        },
        load: (id) => id === entry ? source : null,
      }],
      transform: { define: this.program.define },
    });
    try {
      const { output: [chunk] } = await bundle.generate({ format: "iife" });
      return await this.#cache.get(
        hashOf(await (this.#tools ??= toolsKey()), chunk.code),
        () => lowerForHermes(chunk.code),
      );
    } catch (error) {
      // The bundler wraps what a plugin throws.
      throw missing ?? error;
    } finally {
      await bundle.close();
    }
  }
}
