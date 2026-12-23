/**
 * Brings the modules of a running program up to date with the files on disk
 * (kit/refresh/components.ts). The program tells what it runs, so one that
 * started over in between, or that another tool updated, is only behind.
 */
import type { UpdateReport } from "../kit/refresh/components.ts";
import { tellFailure } from "../kit/refresh/failure.ts";
import type { WrittenModule } from "../kit/refresh/runtime.ts";
import {
  type LinkedModule,
  ModuleError,
  type RefreshBundle,
} from "./refresh_bundle.ts";

export type Refreshed =
  | { kind: "unchanged" }
  /** The program's bundle is one piece, in which nothing can be replaced. */
  | { kind: "whole" }
  /** The program runs the new code, and what is on screen came from it. */
  | { kind: "updated"; modules: string[]; report: UpdateReport }
  /** It does not compile, or it threw: what was on screen stays. */
  | { kind: "failed"; message: string }
  /** Only a program that starts over with a new bundle can show the change. */
  | { kind: "restart"; because: string };

/** What a program says of itself. */
interface Program {
  versions: Record<string, string>;
  packages: string[];
  hasFailed: boolean;
  hasStarted: boolean;
}

/**
 * @param evaluate Runs source in the program and answers its value.
 * @param edits Source that stands in for a file's, by the module's id.
 */
export async function refreshProgram(
  bundle: RefreshBundle,
  evaluate: (source: string) => Promise<unknown>,
  edits: Readonly<Record<string, string>> = {},
): Promise<Refreshed> {
  const program = await evaluate(
    "globalThis.__refresh ? { versions: __refresh.versions(), " +
      "packages: __refresh.packages, " +
      "hasFailed: __refresh.failure() !== null, " +
      "hasStarted: __refresh.hasStarted } : null",
  ) as Program | null;
  if (!program) return { kind: "whole" };
  try {
    await bundle.read(edits);
    // Linking tells whether a package that the program lacks is installed.
    const isNew = (name: string) => !program.packages.includes(name);
    const modules = [...bundle.modules.values()];
    if (modules.some(({ packages }) => packages.some(isNew))) {
      await bundle.link(bundle.program.root);
    }
  } catch (error) {
    if (!(error instanceof ModuleError)) throw error;
    const { message } = error;
    const failure = JSON.stringify({ message, stack: "", component: null });
    await evaluate(`(__refresh.fail(${failure}), true)`);
    return { kind: "failed", message };
  }

  const changed = [...bundle.modules.values()].filter(
    ({ id, version }) => program.versions[id] !== version,
  );
  if (changed.length === 0 && !program.hasFailed) return { kind: "unchanged" };
  if (!program.hasStarted) {
    return { kind: "restart", because: bundle.program.entry };
  }

  const packages = changed.flatMap((module) => module.packages);
  const added = packages.find((name) => !program.packages.includes(name));
  if (added) return { kind: "restart", because: added };

  /** Whether the program holds what a module made, with nothing to have it
   * made again. */
  const { holders, isFixed } = bundle.program;
  const isHeldForGood = ({ id, makes }: LinkedModule) => {
    if (!(id in program.versions)) return false;
    if (isFixed(id)) return true;
    const isRemade = holders.some(({ holds }) =>
      holds.some((start) => id.startsWith(start))
    );
    return makes === "classes" && !isRemade;
  };
  const held = changed.find(isHeldForGood);
  if (held) return { kind: "restart", because: held.id };

  const modules = changed.map(
    ({ id, version, names, makes, code, map }): WrittenModule => [
      id,
      version,
      names,
      makes !== null,
      code,
      map?.mappings,
    ],
  );
  const gone = Object.keys(program.versions)
    .filter((id) => !bundle.modules.has(id));
  const update = `${JSON.stringify(modules)}, ${JSON.stringify(gone)}`;
  await evaluate(`(__refresh.update(${update}), true)`);
  // An effect that ran again may have led to a render that threw after the
  // update was done.
  const report = await evaluate(
    "({ ...__refresh.report, failure: __refresh.failure() })",
  ) as UpdateReport;
  if (report.failure) {
    return { kind: "failed", message: tellFailure(report.failure) };
  }
  const rerun = report.ran.map((id) => bundle.modules.get(id)!)
    .find(isHeldForGood);
  if (rerun) return { kind: "restart", because: rerun.id };
  return { kind: "updated", modules: changed.map(({ id }) => id), report };
}
