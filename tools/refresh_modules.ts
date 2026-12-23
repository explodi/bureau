/**
 * One source file as a module that a running program can replace
 * (kit/refresh/modules.ts): compiled on its own, its imports left as reads
 * through `require`, and lowered to what Hermes runs.
 */
import {
  type NodePath,
  type PluginObj,
  transformAsync,
  transformFromAstAsync,
  types as t,
} from "@babel/core";
import { createHash } from "node:crypto";
import commonjs from "@babel/plugin-transform-modules-commonjs";
import reactCompiler from "babel-plugin-react-compiler";
import { rolldown } from "rolldown";
import { viteImportGlobPlugin } from "rolldown/experimental";
import { transform } from "rolldown/utils";
import type { SourceMap } from "./source_maps.ts";
import { DESTRUCTURING, LOWERING } from "./lower.ts";

export interface CompiledModule {
  /** The file's path inside the program's folder. */
  id: string;
  /** The names it exports. */
  names: string[];
  /** The modules it imports, by id. */
  imports: string[];
  /** The npm packages it imports, by name. */
  packages: string[];
  /** A function expression, called as kit/refresh/modules.ts's ModuleCode.
   * `map` counts from its second line, the first after the function's head. */
  code: string;
  map: SourceMap | null;
  /** Whether something may hold an object it made: an instance keeps the
   * methods of the class it was made from, and a closure its code. */
  makes: "classes" | "closures" | null;
  /** Whether the React Compiler could compile anything in it. */
  isMemoized: boolean;
}

export interface ModuleCompiler {
  /** The program's folder, absolute and ending in a slash. */
  root: string;
  /** What an import names: an absolute path, or an npm package. */
  resolve(specifier: string, importer: string): string;
  /** Code that stands for a name, as Vite's `define`. */
  define: Record<string, string>;
  /** What `import.meta.env` is. */
  env: Record<string, unknown>;
}

const isTypeScript = (file: string) => /\.tsx?$/.test(file);

/** Whether a component or a hook may be in a file. */
const mayMemoize = (source: string, file: string) =>
  file.endsWith("x") || /\buse[A-Z]/.test(source);

/** What the React Compiler makes of a file, or null when it can compile
 * nothing in it. */
async function memoize(source: string, file: string) {
  let isMemoized = false;
  const compiled = await transformAsync(source, {
    filename: file,
    babelrc: false,
    configFile: false,
    sourceMaps: true,
    parserOpts: {
      plugins: ["typescript", ...(file.endsWith("x") ? ["jsx" as const] : [])],
    },
    plugins: [[reactCompiler, {
      logger: {
        logEvent(_: string | null, { kind }: { kind: string }) {
          isMemoized ||= kind === "CompileSuccess";
        },
      },
    }]],
  });
  // Babel prints a file its own way, and the text of a component's hooks
  // tells the refresh whether they changed.
  if (!isMemoized) return null;
  return { code: compiled!.code!, map: JSON.stringify(compiled!.map) };
}

const JSX = {
  runtime: "automatic",
  development: false,
  refresh: { emitFullSignatures: true },
} as const;

/** The hooks that a component calls, as its signature lists them. */
const HOOKS = /"use[A-Z]\w*\{(?:[^"\\]|\\.)*"/g;

/** Has each signature in what the React Compiler made of a file list the
 * hooks as the file writes them. The compiler puts its own variables in their
 * calls, numbered as they come, so an edit anywhere above would pass for one
 * to the hooks. */
async function signAsWritten(code: string, source: string, file: string) {
  const plain = await transform(file, source, { jsx: JSX });
  const written = plain.code.match(HOOKS) ?? [];
  const compiled = code.match(HOOKS) ?? [];
  // It leaves out a useMemo, and a signature that listed nothing else: there
  // is no telling which.
  if (written.length !== compiled.length) return code;
  return code.replace(HOOKS, () => written.shift()!);
}

/** The file as JavaScript, each import naming the module it leads to. */
async function toJavaScript(
  source: string,
  file: string,
  { root, resolve, define }: ModuleCompiler,
  memoizes: boolean,
) {
  const packages = new Set<string>();
  let isMemoized = false;
  const bundle = await rolldown({
    input: file,
    treeshake: false,
    logLevel: "silent",
    plugins: [
      {
        name: "module",
        resolveId: {
          order: "pre",
          handler(specifier, importer) {
            if (importer === undefined) return specifier;
            const target = resolve(specifier, importer);
            if (target.startsWith(root)) {
              return { id: target.slice(root.length), external: true };
            }
            packages.add(target);
            return { id: target, external: true };
          },
        },
        load: () => source,
      },
      viteImportGlobPlugin({ root }),
      memoizes && mayMemoize(source, file) && {
        name: "react-compiler",
        async transform(code, id) {
          const memoized = await memoize(code, id);
          isMemoized = memoized !== null;
          return memoized;
        },
      },
    ],
    transform: {
      define,
      jsx: JSX,
    },
  });
  try {
    const { output: [chunk] } = await bundle.generate({
      format: "esm",
      sourcemap: true,
    });
    // Without the imports that only named types.
    const imports = [...chunk.imports, ...chunk.dynamicImports];
    return {
      ...chunk,
      code: isMemoized
        ? await signAsWritten(chunk.code, source, file)
        : chunk.code,
      imports: imports.filter((id) => !packages.has(id)),
      packages: imports.filter((id) => packages.has(id)),
      isMemoized,
    };
  } finally {
    await bundle.close();
  }
}

type Visit = (this: unknown, path: NodePath, state: unknown) => void;

/**
 * Takes patterns apart, as lower.ts does, in a pass of its own. Babel's plugin
 * crawls the whole enclosing scope again after each one: seven seconds in a
 * component of a few thousand lines. No pattern here needs what the crawl for
 * another found, and the next pass makes its own.
 */
function destructure(...args: unknown[]): PluginObj {
  const [module] = DESTRUCTURING;
  const make = (module as { default?: unknown }).default ?? module;
  const plugin = (make as (...args: unknown[]) => PluginObj)(...args);
  const visitor = Object.fromEntries(
    Object.entries(plugin.visitor).map(([type, visit]) => [
      type,
      function (this: unknown, path: NodePath, state: unknown) {
        const scope = path.scope as { crawl?: () => void };
        scope.crawl = () => {};
        try {
          (visit as Visit).call(this, path, state);
        } finally {
          delete scope.crawl;
        }
      },
    ]),
  );
  return { ...plugin, visitor };
}

const MUTATORS = /^(?:add|delete|clear|push|pop|shift|unshift|splice)$/;

/** Whether code run later changes what a module-level constant holds. */
function isMutatedLater(references: NodePath[]): boolean {
  return references.some((reference) => {
    const member = reference.parentPath;
    if (!reference.getFunctionParent() || !member?.isMemberExpression()) {
      return false;
    }
    if (member.node.object !== reference.node) return false;
    const use = member.parentPath;
    const { property } = member.node;
    if (use?.isCallExpression() && use.node.callee === member.node) {
      return t.isIdentifier(property) && MUTATORS.test(property.name);
    }
    return Boolean(
      use?.isUpdateExpression() ||
        use?.isAssignmentExpression() && use.node.left === member.node,
    );
  });
}

/**
 * State a module holds at its top level, which a replacement takes over
 * (ModuleScope.keep): a `let` that a function assigns, a set, list or record
 * that one changes, and a context, whose identity React compares. A Map is
 * left out: nearly every one is a cache of what the edited code computes.
 */
function isState(
  init: t.Node | null | undefined,
  assignments: NodePath[],
  references: NodePath[],
): boolean {
  if (assignments.some((path) => path.getFunctionParent())) return true;
  if (t.isCallExpression(init)) {
    const { callee } = init;
    const name = t.isMemberExpression(callee) ? callee.property : callee;
    return t.isIdentifier(name, { name: "createContext" });
  }
  const isCollection = t.isArrayExpression(init) ||
    t.isObjectExpression(init) ||
    t.isNewExpression(init) && t.isIdentifier(init.callee, { name: "Set" });
  return isCollection && isMutatedLater(references);
}

/** `let x = init` as `let x = $scope.keep("x <hash>", () => x, () => init)`,
 * the hash that of `init`: a changed one starts the state afresh. */
function keepState(): PluginObj {
  return {
    visitor: {
      Program(program) {
        for (const [name, binding] of Object.entries(program.scope.bindings)) {
          const { path, constantViolations, referencePaths } = binding;
          if (!path.isVariableDeclarator() || !t.isIdentifier(path.node.id)) {
            continue;
          }
          const { init } = path.node;
          if (!isState(init, constantViolations, referencePaths)) continue;
          const written = init ? path.get("init").toString() : "";
          const hash = createHash("sha256").update(written).digest("hex");
          path.node.init = t.callExpression(
            t.memberExpression(t.identifier("$scope"), t.identifier("keep")),
            [
              t.stringLiteral(`${name} ${hash.slice(0, 12)}`),
              t.arrowFunctionExpression([], t.identifier(name)),
              t.arrowFunctionExpression([], init ?? t.identifier("undefined")),
            ],
          );
        }
      },
    },
  };
}

const isFunction = (node: t.Node | null | undefined) =>
  t.isArrowFunctionExpression(node) || t.isFunctionExpression(node);

/** Whether code outlives a call that returned this: a closure, or a record
 * with one. */
const holdsCode = (node: t.Node | null | undefined): boolean =>
  isFunction(node) ||
  t.isObjectExpression(node) &&
    node.properties.some((property) =>
      t.isObjectMethod(property) ||
      t.isObjectProperty(property) && isFunction(property.value)
    );

function nameOf({ node, parent }: NodePath): string {
  const { id } = node as { id?: t.Node | null };
  if (t.isIdentifier(id)) return id.name;
  return t.isVariableDeclarator(parent) && t.isIdentifier(parent.id)
    ? parent.id.name
    : "";
}

/** Whether a module makes objects that outlive a replacement of its code. */
function findMade(found: (made: "classes" | "closures") => void): PluginObj {
  return {
    visitor: {
      // On entry, before another plugin changes what the author wrote.
      Program(program) {
        program.traverse({
          Class({ node: { superClass } }) {
            const parent = t.isMemberExpression(superClass)
              ? superClass.property
              : superClass;
            const isComponentOrError = t.isIdentifier(parent) &&
              /(?:Component|Error)$/.test(parent.name);
            if (!isComponentOrError) found("classes");
          },
          Function(path) {
            // The module's own functions; React runs its own again whenever
            // they change.
            if (path.getFunctionParent()) return;
            if (/^(?:use)?[A-Z]/.test(nameOf(path))) return;
            if (t.isExpression(path.node.body) && holdsCode(path.node.body)) {
              found("closures");
            }
            path.traverse({
              Function: (inner) => inner.skip(),
              ReturnStatement({ node }) {
                if (holdsCode(node.argument)) found("closures");
              },
            });
          },
        });
      },
    },
  };
}

/** What only the bundler answers: `import.meta`, and `import()`. */
function answerImports(env: Record<string, unknown>): PluginObj {
  return {
    visitor: {
      MetaProperty(path) {
        path.replaceWith(t.valueToNode({ env }));
      },
      CallExpression(path) {
        const { callee, arguments: [target] } = path.node;
        if (!t.isImport(callee)) return;
        path.replaceWithSourceString(
          `Promise.resolve().then(() => require(${
            JSON.stringify((target as t.StringLiteral).value)
          }))`,
        );
      },
    },
  };
}

/** @param memoizes Whether to try the React Compiler: it takes over a second
 * to find that it cannot compile the largest components. */
export async function compileModule(
  source: string,
  file: string,
  compiler: ModuleCompiler,
  memoizes = true,
): Promise<CompiledModule> {
  const id = file.slice(compiler.root.length);
  if (file.endsWith(".json")) {
    JSON.parse(source);
    return {
      id,
      names: ["default"],
      imports: [],
      packages: [],
      code: `function (require, exports) {exports.default = ${source.trim()};}`,
      map: null,
      makes: null,
      isMemoized: false,
    };
  }
  if (!isTypeScript(file)) throw new Error(`${id}: not a TypeScript module`);

  const { imports, packages, exports, isMemoized, ...script } =
    await toJavaScript(source, file, compiler, memoizes);
  let makes: CompiledModule["makes"] = null;
  const shared = { babelrc: false, configFile: false, compact: false } as const;
  const { ast } = (await transformAsync(script.code, {
    ...shared,
    sourceType: "module",
    code: false,
    ast: true,
    plugins: [
      findMade((made) => makes = makes === "classes" ? makes : made),
      keepState,
      answerImports(compiler.env),
      [destructure, DESTRUCTURING[1]],
    ],
  }))!;
  const lowered = (await transformFromAstAsync(ast!, script.code, {
    ...shared,
    sourceType: "module",
    cloneInputAst: false,
    comments: false,
    sourceMaps: true,
    inputSourceMap: script.map ?? undefined,
    plugins: [
      ...LOWERING.filter((plugin) => plugin !== DESTRUCTURING),
      [commonjs, { importInterop: "none", strictMode: false }],
    ],
  }))!;
  return {
    id,
    names: exports,
    imports,
    packages,
    code: `function (require, exports, $scope) {"use strict";` +
      `var $RefreshReg$ = $scope.register, $RefreshSig$ = $scope.sign;\n` +
      `${lowered.code}\n}`,
    map: { ...lowered.map as SourceMap, sources: [id] },
    makes,
    isMemoized,
  };
}
