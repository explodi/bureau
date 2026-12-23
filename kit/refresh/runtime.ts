/**
 * What a bundle whose modules can be replaced runs first
 * (tools/refresh_bundle.ts): it links the npm packages, and `__refresh` then
 * takes the program's modules, starts it and updates it.
 */
import { FastRefresh, type Holder, type UpdateReport } from "./components.ts";
import { readStack } from "./failure.ts";
import type { Exports, ModuleCode, ModuleSource } from "./modules.ts";
import type {} from "../render.ts";

/** A module as the bundler writes it. An update's code is text, which runs as
 * a script named after the file, and comes with the source map mappings that
 * lead a stack from there to the file's own lines. */
export type WrittenModule = [
  id: string,
  version: string,
  names: string[],
  makes: boolean,
  code: ModuleCode | string,
  mappings?: string,
];

export interface RefreshRuntime {
  define(...module: WrittenModule): void;
  start(entry: string, holders: Holder[]): void;
  /** Whether the entry ran to its end: one that threw left nothing that an
   * update could bring to the screen. */
  hasStarted: boolean;
  /** The npm packages in the bundle: an update cannot bring another. */
  packages: string[];
  /** The version of each module that the program runs, by id. */
  versions(): Record<string, string>;
  /** Answers nothing: a host may run code again whose answer is longer than
   * it has room for. `gone` names the modules the program has no longer. */
  update(modules: WrittenModule[], gone?: string[]): void;
  /** What the last update did. */
  report: UpdateReport | null;
  /** What was thrown, for whoever reports it: an error's stack then tells of
   * updated modules by the lines of their files. */
  readError(thrown: unknown): unknown;
  isUpdating: FastRefresh["isUpdating"];
  fail: FastRefresh["fail"];
  failure: FastRefresh["failure"];
  subscribeFailure: FastRefresh["subscribeFailure"];
}

declare global {
  /** Only a developer bundle whose modules can be replaced has it: whoever
   * reads it imports this module's types, never the module. */
  var __refresh: RefreshRuntime | undefined;
}

const sourceOf = (
  [id, version, names, makes, code]: WrittenModule,
): ModuleSource => ({
  id,
  version,
  names,
  makes,
  code: typeof code === "string"
    ? (0, eval)(`(${code})\n//# sourceURL=${id}`)
    : code,
});

export function installRefresh(packages: Record<string, Exports>): void {
  /** Of the updated modules that the program runs, by id. */
  let mappings = new Map<string, string>();
  const refresh = new FastRefresh(
    packages,
    (stack) => readStack(stack, mappings),
  );
  /** What a handler throws goes to the host, which prints its stack. */
  const tellHandlersStacks = () => {
    const dispatch = globalThis.__nativeDispatch;
    if (!dispatch) return;
    globalThis.__nativeDispatch = (...call) => {
      try {
        return dispatch(...call);
      } catch (error) {
        throw runtime.readError(error);
      }
    };
  };
  const runtime: RefreshRuntime = {
    define: (...module) => refresh.registry.define(sourceOf(module)),
    start(entry, holders) {
      refresh.start(entry, holders);
      runtime.hasStarted = true;
      tellHandlersStacks();
    },
    hasStarted: false,
    packages: Object.keys(packages),
    versions: () => refresh.registry.versions(),
    update(modules, gone) {
      const sources: ModuleSource[] = [];
      for (const module of modules) {
        try {
          sources.push(sourceOf(module));
        } catch (error) {
          // The engine refused what the compiler let through.
          const message = `${module[0]}: ${(error as Error).message}`;
          refresh.fail({ message, stack: "", component: null });
          return;
        }
      }
      const last = mappings;
      mappings = new Map(last);
      for (const [id, , , , , text = ""] of modules) mappings.set(id, text);
      runtime.report = refresh.update(sources, gone);
      if (runtime.report.failure) mappings = last;
    },
    report: null,
    readError(thrown) {
      if (thrown instanceof Error) {
        thrown.stack = readStack(thrown.stack ?? "", mappings);
      }
      return thrown;
    },
    isUpdating: refresh.isUpdating,
    fail: refresh.fail,
    failure: refresh.failure,
    subscribeFailure: refresh.subscribeFailure,
  };
  globalThis.__refresh = runtime;
}
