/**
 * Fast Refresh for a developer bundle: replaced modules reach the interface on
 * screen, which keeps its state.
 *
 * React's development reconciler does the swapping. It asks which family each
 * component it renders belongs to and renders that family's current version.
 * A component whose version changed keeps its state, forgets what it memoized
 * and runs its effects again; one whose hooks changed mounts afresh, because
 * its state would land in the wrong ones.
 *
 * An edit to anything else (a helper, a constant, a string) runs no effect
 * again. Every component renders with nothing memoized, which is all that the
 * new values need.
 */
import type { ReactNode } from "react";
import { tellFailure, type UpdateFailure } from "./failure.ts";
import {
  type Exports,
  ModuleRegistry,
  type ModuleSource,
  type Replaced,
} from "./modules.ts";

/** Every version of one component. React reads `current`. */
interface Family {
  id: string;
  /** As its module made it. */
  type: unknown;
  /** As React renders it: `type`, shielded. */
  current: unknown;
  /** The version before `type` that rendered without throwing. */
  lastGood: Component | null;
  /** Whether `type` threw, and `lastGood` renders in its place. */
  hasFailed: boolean;
}

/** What the compiler says of a function that calls hooks. */
interface Signature {
  /** Its hook calls, as a hash. */
  key: string;
  /** `@refresh reset`, or a hook it could not name. */
  reset: boolean;
  /** The custom hooks it calls, read when asked. */
  hooks(): unknown[];
}

/** The hooks behind a component, through its custom ones. */
interface HooksUsed {
  key: string;
  reset: boolean;
  functions: unknown[];
}

type Component = (props: unknown, ref: unknown) => ReactNode;
type Effect = () => void | (() => void);
type UseEffect = (create: Effect, deps?: readonly unknown[]) => void;

/** The parts of React that a refresh takes over. */
interface React {
  createContext<T>(value: T): { readonly $$typeof: symbol };
  createElement(type: unknown, props: object, ...children: unknown[]): unknown;
  use(context: unknown): unknown;
  useMemo<T>(create: () => T, deps?: readonly unknown[]): T;
  useReducer(
    reduce: (count: number) => number,
    initial: number,
  ): [number, () => void];
  useEffect: UseEffect;
  useLayoutEffect: UseEffect;
  useInsertionEffect: UseEffect;
}

interface CompilerRuntime {
  c(size: number): unknown[];
}

type UpdateContainer = (
  element: unknown,
  root: unknown,
  ...rest: unknown[]
) => unknown;

interface Reconciler {
  injectIntoDevTools(): boolean;
  updateContainer: UpdateContainer;
  updateContainerSync: UpdateContainer;
  flushSyncWork(): void;
  flushPassiveEffects(): boolean;
}

/** What a reconciler hands React's developer tools. */
interface ReconcilerInternals {
  setRefreshHandler(resolve: (type: unknown) => Family | undefined): void;
  scheduleRefresh(
    root: unknown,
    update: { updatedFamilies: Set<Family>; staleFamilies: Set<Family> },
  ): void;
}

/** A component that holds, from when it mounts, objects that modules made: it
 * mounts afresh when one of those is replaced, or its own. */
export interface Holder {
  /** The component's module. */
  component: string;
  /** Where the modules are: the start of their ids. */
  holds: readonly string[];
}

export interface UpdateReport {
  /** The modules that ran. */
  ran: string[];
  /** Components that changed in place. */
  refreshed: string[];
  /** Components that lost their state. */
  remounted: string[];
  /** Whether everything on screen computed its values again. */
  recomputed: boolean;
  failure: UpdateFailure | null;
}

const MEMO_CACHE_SENTINEL = Symbol.for("react.memo_cache_sentinel");
const MEMO_TYPE = Symbol.for("react.memo");
const FORWARD_REF_TYPE = Symbol.for("react.forward_ref");

const isObject = (value: unknown): value is object =>
  typeof value === "function" || (typeof value === "object" && value !== null);

const isClass = (type: unknown) =>
  typeof type === "function" && Boolean(type.prototype?.isReactComponent);

/** React suspends a render by throwing: a promise, or an error of its own. */
function isSuspension(thrown: unknown): boolean {
  if (typeof (thrown as PromiseLike<unknown>)?.then === "function") return true;
  return thrown instanceof Error &&
    thrown.message.startsWith("Suspense Exception");
}

/** An update being put on screen, which the first error takes back. */
interface Attempt {
  failure: UpdateFailure | null;
  undo(): void;
}

export class FastRefresh {
  readonly registry: ModuleRegistry;
  readonly #react: React;
  readonly #readStack: (stack: string) => string;
  readonly #families = new Map<string, Family>();
  readonly #familyOf = new WeakMap<object, Family>();
  /** The family each type registered as, known before it joins it. */
  readonly #idOf = new WeakMap<object, string>();
  readonly #signatures = new WeakMap<object, Signature>();
  /** Components of modules being replaced, which join their families only
   * once every module has run. */
  #arrivals: Array<[object, string]> | null = null;
  #roots = new Map<unknown, { element: unknown; reconciler: Reconciler }>();
  #internals: ReconcilerInternals | null = null;
  #attempt: Attempt | null = null;
  #holders: readonly Holder[] = [];

  /** Memoized values made before the current edition are stale. */
  #edition = 0;
  readonly #editionContext: unknown;

  #failure: UpdateFailure | null = null;
  readonly #failureListeners = new Set<() => void>();

  /** @param readStack Tells an engine's stack by the source files. */
  constructor(
    packages: Record<string, Exports>,
    readStack: (stack: string) => string,
  ) {
    this.#react = packages["react"]!.default as React;
    this.#readStack = readStack;
    this.#editionContext = this.#react.createContext(0);
    this.#forgetMemosOfOldEditions(
      packages["react/compiler-runtime"]!.default as CompilerRuntime,
    );
    this.#guardEffects();
    this.registry = new ModuleRegistry({
      packages: {
        ...packages,
        "react-reconciler": {
          default: this.#follow(
            packages["react-reconciler"]!.default as (
              config: unknown,
            ) => Reconciler,
          ),
        },
      },
      register: (type, id) => this.#registerAll(type, id),
      sign: () => this.#sign(),
      isSameComponent: (before, after) =>
        isObject(before) && isObject(after) && this.#idOf.has(before) &&
        this.#idOf.get(before) === this.#idOf.get(after),
    });
  }

  /** Runs `entry`, and with it the program. */
  start(entry: string, holders: readonly Holder[]): void {
    this.#holders = holders;
    this.registry.require(entry);
  }

  /** Whether React is rendering an update now: what unmounts makes way for
   * its own new code. */
  readonly isUpdating = (): boolean => this.#attempt !== null;

  /** What the last update failed with, or what its code threw since, until
   * one works. */
  readonly failure = (): UpdateFailure | null => this.#failure;

  readonly subscribeFailure = (listener: () => void): () => void => {
    this.#failureListeners.add(listener);
    return () => this.#failureListeners.delete(listener);
  };

  /** Shows a failure that the program never saw: source that does not
   * compile. */
  readonly fail = (failure: UpdateFailure): void => this.#showFailure(failure);

  /**
   * Replaces modules and brings the screen up to date before it returns. An
   * update that throws, as its modules run or as a component renders, leaves
   * the program and the screen as they were.
   *
   * @param gone Modules that the program has no longer, by id.
   */
  update(
    modules: readonly ModuleSource[],
    gone: readonly string[] = [],
  ): UpdateReport {
    const report: UpdateReport = {
      ran: [],
      refreshed: [],
      remounted: [],
      recomputed: false,
      failure: null,
    };
    const before = new Map(
      [...this.#families.values()].map((family) => [
        family,
        { ...family, hooks: this.#hooksOf(family.type) },
      ]),
    );
    let replaced: Replaced;
    this.#arrivals = [];
    try {
      replaced = this.registry.replace(modules, gone);
      for (const [type, id] of this.#arrivals) this.#adopt(type, id);
    } catch (error) {
      report.failure = this.#describe(error);
      this.#showFailure(report.failure);
      return report;
    } finally {
      this.#arrivals = null;
    }
    const remounted = this.#holders.filter(({ component, holds }) =>
      replaced.ran.some(({ id, makes }) =>
        id === component || makes && holds.some((start) => id.startsWith(start))
      )
    );

    const updatedFamilies = new Set<Family>();
    const staleFamilies = new Set<Family>();
    for (const [family, was] of before) {
      const isRemounted = remounted.some(({ component }) =>
        family.id.startsWith(`${component} `)
      );
      const hooks = this.#hooksOf(family.type);
      const isUnchanged = family.type === was.type && !isRemounted &&
        !was.hasFailed &&
        hooks.functions.length === was.hooks.functions.length &&
        hooks.functions.every((hook, at) => hook === was.hooks.functions[at]);
      if (isUnchanged) continue;
      const losesState = isRemounted || hooks.reset || isClass(family.type) ||
        isClass(was.type) || hooks.key !== was.hooks.key;
      // An earlier version runs on this one's state only with the same hooks.
      family.lastGood = losesState
        ? null
        : was.hasFailed
        ? was.lastGood
        : was.type as Component;
      if (family.type === was.type) this.#shield(family);
      (losesState ? staleFamilies : updatedFamilies).add(family);
    }

    const edition = this.#edition;
    if (replaced.changesValues) this.#edition++;
    const attempt: Attempt = {
      failure: null,
      undo: () => {
        replaced.undo();
        this.#edition = edition;
        for (const [family, { hooks: _, ...was }] of before) {
          Object.assign(family, was);
        }
      },
    };
    this.#attempt = attempt;
    try {
      this.#render(updatedFamilies, staleFamilies);
    } finally {
      this.#attempt = null;
    }

    report.failure = attempt.failure;
    this.#showFailure(attempt.failure);
    report.ran = replaced.ran.map(({ id }) => id);
    report.refreshed = [...updatedFamilies].map((family) => family.id);
    report.remounted = [...staleFamilies].map((family) => family.id);
    report.recomputed = replaced.changesValues;
    return report;
  }

  #render(updatedFamilies: Set<Family>, staleFamilies: Set<Family>): void {
    for (const [root, { element, reconciler }] of this.#roots) {
      reconciler.updateContainerSync(this.#provide(element), root, null, null);
      this.#internals!.scheduleRefresh(root, {
        updatedFamilies,
        staleFamilies,
      });
      reconciler.flushSyncWork();
      // Now, so an effect that throws is this update's failure.
      reconciler.flushPassiveEffects();
    }
  }

  #describe(thrown: unknown, component: string | null = null): UpdateFailure {
    const error = thrown instanceof Error ? thrown : new Error(String(thrown));
    return {
      message: `${error.name}: ${error.message}`,
      stack: this.#readStack(error.stack ?? ""),
      component,
    };
  }

  #showFailure(failure: UpdateFailure | null): void {
    if (failure === this.#failure) return;
    this.#failure = failure;
    // A component may have thrown just now, and React takes no other's update
    // while it renders one.
    queueMicrotask(() => {
      for (const listener of [...this.#failureListeners]) listener();
    });
  }

  // ---- What the compiled modules report ----

  #registerAll(type: unknown, id: string): void {
    if (!isObject(type) || this.#idOf.has(type)) return;
    this.#idOf.set(type, id);
    if (this.#arrivals) this.#arrivals.push([type, id]);
    else this.#adopt(type, id);
    const wrapped = type as {
      $$typeof?: symbol;
      type?: unknown;
      render?: unknown;
    };
    if (wrapped.$$typeof === MEMO_TYPE) {
      this.#registerAll(wrapped.type, `${id}$type`);
    } else if (wrapped.$$typeof === FORWARD_REF_TYPE) {
      this.#registerAll(wrapped.render, `${id}$render`);
    }
  }

  /** Makes `type` its family's version. */
  #adopt(type: object, id: string): void {
    let family = this.#families.get(id);
    if (!family) {
      family = { id, type, current: type, lastGood: null, hasFailed: false };
      this.#families.set(id, family);
    }
    family.type = type;
    this.#familyOf.set(type, family);
    this.#shield(family);
  }

  /**
   * What a function that calls hooks is given: called with nothing as it
   * renders, and with the function and its hooks when its module runs.
   */
  #sign() {
    return (
      type?: unknown,
      key?: unknown,
      reset?: unknown,
      hooks?: unknown,
    ) => {
      if (typeof key !== "string") {
        this.#followEdition();
        return type;
      }
      if (isObject(type) && !this.#signatures.has(type)) {
        this.#signatures.set(type, {
          key,
          reset: reset === true,
          hooks: typeof hooks === "function"
            ? hooks as () => unknown[]
            : () => [],
        });
      }
      return type;
    };
  }

  #hooksOf(type: unknown): HooksUsed {
    const used: HooksUsed = { key: "", reset: false, functions: [] };
    const visit = (caller: unknown) => {
      const signature = isObject(caller) && this.#signatures.get(caller);
      if (!signature) return;
      used.key += `${signature.key};`;
      used.reset ||= signature.reset;
      let hooks: unknown[] = [];
      try {
        hooks = signature.hooks();
      } catch {
        // A hook on an object that is made only later: there is no telling
        // whether it changed.
        used.reset = true;
      }
      for (const hook of hooks) {
        used.functions.push(hook);
        visit(hook);
      }
    };
    visit(type);
    return used;
  }

  // ---- What React is given ----

  /**
   * Gives a family a new version for React to render, one that cannot take the
   * screen down with it. If it throws as an update renders, the update is
   * taken back: React renders once more from what was last on screen before it
   * turns to an error boundary. If it throws later, its last good version
   * renders in its place, on the same state, until the next update.
   */
  #shield(family: Family): void {
    const { type } = family;
    family.hasFailed = false;
    if (typeof type !== "function" || isClass(type)) {
      family.current = type;
      return;
    }
    const component = type as Component;
    const { useReducer } = this.#react;
    const Shield: Component = (props, ref) => {
      // A component that updates itself as it renders is called again from
      // its first hook.
      const [, renderAgain] = useReducer((count) => count + 1, 0);
      const { hasFailed, lastGood } = family;
      try {
        return (hasFailed ? lastGood! : component)(props, ref);
      } catch (error) {
        if (isSuspension(error)) throw error;
        const failure = this.#describe(error, component.name);
        if (this.#attempt) {
          if (!this.#attempt.failure) {
            this.#attempt.failure = failure;
            this.#attempt.undo();
          }
          throw error;
        }
        if (hasFailed || !lastGood) throw error;
        family.hasFailed = true;
        this.#showFailure(failure);
        console.error(tellFailure(failure));
        renderAgain();
        return null;
      }
    };
    Object.defineProperty(Shield, "name", { value: component.name });
    this.#familyOf.set(Shield, family);
    family.current = Shield;
  }

  /** The reconciler package, its roots known and its internals in hand. */
  #follow(createReconciler: (config: unknown) => Reconciler) {
    return (config: unknown): Reconciler => {
      const reconciler = createReconciler(config);
      // The only door React leaves to scheduleRefresh.
      Object.assign(globalThis, {
        __REACT_DEVTOOLS_GLOBAL_HOOK__: {
          supportsFiber: true,
          inject: (internals: ReconcilerInternals) => {
            this.#internals = internals;
            internals.setRefreshHandler((type) =>
              isObject(type) ? this.#familyOf.get(type) : undefined
            );
            return 1;
          },
        },
      });
      reconciler.injectIntoDevTools();
      const follow =
        (update: UpdateContainer): UpdateContainer =>
        (element, root, ...rest) => {
          if (element === null) this.#roots.delete(root);
          else this.#roots.set(root, { element, reconciler });
          return update(this.#provide(element), root, ...rest);
        };
      return {
        ...reconciler,
        updateContainer: follow(reconciler.updateContainer),
        updateContainerSync: follow(reconciler.updateContainerSync),
      };
    };
  }

  #provide(element: unknown): unknown {
    if (element === null) return null;
    return this.#react.createElement(
      this.#editionContext,
      { value: this.#edition },
      element,
    );
  }

  /** Has the component being rendered render again in the next edition. */
  #followEdition(): void {
    try {
      this.#react.use(this.#editionContext);
    } catch {
      // Not in a render: a function whose name only reads like a hook's.
    }
  }

  #forgetMemosOfOldEditions(compiler: CompilerRuntime): void {
    const { useMemo: memoize } = this.#react;
    this.#react.useMemo = (create, deps) =>
      memoize(create, deps && [...deps, this.#edition]);
    const { c } = compiler;
    compiler.c = (size) => {
      this.#followEdition();
      const cache = c(size + 1);
      if (cache[size] !== this.#edition) {
        cache.fill(MEMO_CACHE_SENTINEL);
        cache[size] = this.#edition;
      }
      return cache;
    };
  }

  /** An effect that throws in an update is reported, and the screen stays. */
  #guardEffects(): void {
    const effects = ["useEffect", "useLayoutEffect", "useInsertionEffect"];
    for (const name of effects as Array<"useEffect">) {
      const schedule = this.#react[name];
      this.#react[name] = (create, deps) =>
        schedule(() => {
          const attempt = this.#attempt;
          if (!attempt) return create();
          try {
            return create();
          } catch (error) {
            attempt.failure ??= this.#describe(error);
          }
        }, deps);
    }
  }
}
