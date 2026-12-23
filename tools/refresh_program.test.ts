/** A program edited as it runs: the script a developer bundle holds, with
 * React and the kit's reconciler, drawing into memory. */
import { assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import { dirname, fromFileUrl, join } from "@std/path";
import { createContext, runInContext } from "node:vm";
import { RefreshBundle } from "./refresh_bundle.ts";
import { type Refreshed, refreshProgram } from "./refresh_program.ts";

const BUREAU = fromFileUrl(new URL("../", import.meta.url));

const PROGRAM = {
  "app/platform.ts": "export const platform = { timers: globalThis };",
  "app/entry.tsx": `
import { createNativeRoot, nativeNodes } from "../kit/primitives/reconciler.ts";
import { Counter } from "./Counter.tsx";
const root = createNativeRoot(() => {});
root.renderSync(<Counter />);
Object.assign(globalThis, {
  screen: () => nativeNodes().map((node) => node.text ?? "").join(""),
  press: () => {
    const button = nativeNodes().find((node) => node.props.onPress);
    root.dispatch(button.id, "onPress");
  },
});
`,
  "app/unit.ts": `export const UNIT = "cars";`,
  "app/tally.ts": `
let total = 0;
export const add = () => ++total;
`,
  "app/Counter.tsx": `
import { useEffect, useState } from "react";
import { add } from "./tally.ts";
import { UNIT } from "./unit.ts";
const LABEL = UNIT + "!";
export function Counter() {
  const [{ count }, show] = useState({ count: 0 });
  return <bureau-box onPress={() => show({ count: add() })}>{count} {LABEL}</bureau-box>;
}
`,
};

type Sources = Record<string, string>;

class RunningProgram {
  readonly #bundle = new RefreshBundle({
    root: BUREAU,
    entry: "app/entry.tsx",
    holders: [],
    isFixed: (id) => id === "app/entry.tsx",
    resolve(specifier, importer) {
      if (specifier === "platform") return join(BUREAU, "app/platform.ts");
      return specifier.startsWith(".")
        ? join(dirname(importer), specifier)
        : specifier;
    },
    define: { "process.env.NODE_ENV": '"development"' },
    env: {},
  });
  readonly #context = createContext({
    console,
    // React's turns, none of which outlives the test.
    setTimeout: (turn: () => void) => queueMicrotask(turn),
    clearTimeout() {},
  });

  async start(sources: Sources = {}): Promise<void> {
    await this.#bundle.read({ ...PROGRAM, ...sources });
    const { code } = await this.#bundle.link(BUREAU);
    runInContext(code, this.#context);
  }

  // deno-lint-ignore no-explicit-any
  ask(source: string): any {
    return JSON.parse(
      runInContext(`JSON.stringify(${source}) ?? "null"`, this.#context),
    );
  }

  /** The box pressed, and what that changed drawn. */
  async press(): Promise<void> {
    this.ask("press()");
    await new Promise((resolve) => setTimeout(resolve));
  }

  edit(sources: Sources): Promise<Refreshed> {
    return refreshProgram(
      this.#bundle,
      (source) => Promise.resolve(this.ask(source)),
      { ...PROGRAM, ...sources },
    );
  }
}

/** A program whose counter was pressed twice. */
async function countedToTwo(): Promise<RunningProgram> {
  const program = new RunningProgram();
  await program.start();
  await program.press();
  await program.press();
  assertEquals(program.ask("screen()"), "2 cars!");
  return program;
}

const counterWith = (before: string, after: string): Sources => ({
  "app/Counter.tsx": PROGRAM["app/Counter.tsx"].replace(before, after),
});

Deno.test("an edited component changes on screen and keeps its state", async () => {
  const program = await countedToTwo();
  const { kind } = await program.edit(counterWith("{count} ", "{count} red "));
  assertEquals([kind, program.ask("screen()")], ["updated", "2 red cars!"]);
});

Deno.test("a component that the React Compiler gives up on keeps its state", async () => {
  const program = await countedToTwo();
  await program.edit(
    counterWith("  return", "  globalThis.peeked = count;\n  return"),
  );
  assertEquals(program.ask("[peeked, screen()]"), [2, "2 cars!"]);
});

Deno.test("a component whose hooks changed starts over", async () => {
  const program = await countedToTwo();
  await program.edit(
    counterWith("  return", '  useState("another");\n  return'),
  );
  assertEquals(program.ask("screen()"), "0 cars!");
});

Deno.test("an edited constant reaches what was computed from it", async () => {
  const program = await countedToTwo();
  await program.edit({ "app/unit.ts": 'export const UNIT = "buses";' });
  assertEquals(program.ask("screen()"), "2 buses!");
});

Deno.test("an edited module keeps the variables it holds", async () => {
  const program = await countedToTwo();
  await program.edit({
    "app/tally.ts": "let total = 0;\nexport const add = () => total += 10;",
  });
  await program.press();
  assertEquals(program.ask("screen()"), "12 cars!");
});

Deno.test("a component that throws leaves the last version up and says where", async () => {
  const program = await countedToTwo();
  const failed = await program.edit(
    counterWith("  return", '  throw new Error("no cars");\n  return'),
  );
  assertEquals(failed, {
    kind: "failed",
    message:
      "Counter threw Error: no cars\n    at Counter (app/Counter.tsx:8:9)",
  });
  assertEquals(program.ask("screen()"), "2 cars!");
});

Deno.test("a component that throws after its update says so too", async () => {
  const program = await countedToTwo();
  await program.edit(
    counterWith(
      "  return",
      '  if (count > 2) throw new Error("full");\n  return',
    ),
  );
  await program.press();
  assertEquals(program.ask("screen()"), "3 cars!");
  assertEquals(program.ask("__refresh.failure()"), {
    component: "Counter",
    message: "Error: full",
    stack: "    at Counter (app/Counter.tsx:8:24)",
  });
});

Deno.test("an effect that breaks its component fails the update", async () => {
  const program = await countedToTwo();
  await program.edit(
    counterWith(
      "  return",
      "  useEffect(() => show({ count: 7 }), []);\n  return",
    ),
  );
  assertEquals(program.ask("screen()"), "7 cars!");
  const failed = await program.edit(
    counterWith(
      "  return",
      `  useEffect(() => show({ count: 9 }), []);
  if (count > 8) throw new Error("full");
  return`,
    ),
  );
  assertEquals(failed, {
    kind: "failed",
    message: "Counter threw Error: full\n    at Counter (app/Counter.tsx:9:24)",
  });
  assertEquals(program.ask("screen()"), "9 cars!");
});

Deno.test("source that does not compile leaves the program alone until the next edit", async () => {
  const program = await countedToTwo();
  const failed = await program.edit({
    "app/unit.ts": 'export const UNIT = "cars" + ;',
  });
  assertEquals(failed, {
    kind: "failed",
    message:
      'app/unit.ts:1:30: Unexpected token\nexport const UNIT = "cars" + ;',
  });
  assertEquals(program.ask("screen()"), "2 cars!");
  await program.edit({ "app/unit.ts": 'export const UNIT = "vans";' });
  assertEquals(program.ask("screen()"), "2 vans!");
});

Deno.test("what a running program cannot replace asks for a restart", async () => {
  const program = await countedToTwo();
  assertEquals(
    await program.edit({
      "app/entry.tsx": `${PROGRAM["app/entry.tsx"]}globalThis.edited = true;`,
    }),
    { kind: "restart", because: "app/entry.tsx" },
  );
});

/** The counter with its label from a file of its own. */
const titled = (file: string, theme: string): Sources => ({
  "app/Counter.tsx": PROGRAM["app/Counter.tsx"]
    .replace(
      'import { UNIT } from "./unit.ts"',
      `import { TITLE } from "./${file}"`,
    )
    .replace('UNIT + "!"', "TITLE"),
  "app/theme.ts": `export const THEME = { ${theme}: "cars" };`,
  [`app/${file}`]:
    `import { THEME } from "./theme.ts";\nexport const TITLE = THEME.${theme}.toUpperCase();`,
});

Deno.test("a renamed file's old module does not stand in the way of an edit", async () => {
  const program = new RunningProgram();
  await program.start(titled("title.ts", "name"));
  assertEquals(program.ask("screen()"), "0 CARS");
  await program.edit(titled("heading.ts", "name"));
  // The old module would throw: the name it reads is no longer there.
  const { kind } = await program.edit(titled("heading.ts", "label"));
  assertEquals([kind, program.ask("screen()")], ["updated", "0 CARS"]);
});

Deno.test("a program that threw as it started starts over once it is mended", async () => {
  const program = new RunningProgram();
  await assertRejects(() =>
    program.start({ "app/unit.ts": 'throw new Error("no unit");' })
  );
  assertEquals(await program.edit({}), {
    kind: "restart",
    because: "app/entry.tsx",
  });
});

Deno.test("a package that is not installed fails the update, and says who wants it", async () => {
  const program = await countedToTwo();
  const message = "app/unit.ts imports reactt, which does not resolve";
  assertEquals(
    await program.edit({
      "app/unit.ts": 'import "reactt";\nexport const UNIT = "cars";',
    }),
    { kind: "failed", message },
  );
  assertEquals(program.ask("__refresh.failure().message"), message);
  assertEquals(program.ask("screen()"), "2 cars!");
  const { kind } = await program.edit({
    "app/unit.ts": 'export const UNIT = "vans";',
  });
  assertEquals([kind, program.ask("screen()")], ["updated", "2 vans!"]);
});

Deno.test("code that only the engine refuses fails the update, and names its file", async () => {
  const program = await countedToTwo();
  const refused = await program.edit({
    "app/unit.ts": 'export const UNIT = "cars".replace(/(/, "");',
  });
  assertEquals(refused.kind, "failed");
  assertStringIncludes(
    program.ask("__refresh.failure().message"),
    "app/unit.ts: Invalid regular expression",
  );
  assertEquals(program.ask("screen()"), "2 cars!");
});

Deno.test("what a handler throws after an edit is told by the file's lines", async () => {
  const program = new RunningProgram();
  const entry = {
    "app/entry.tsx": `${PROGRAM["app/entry.tsx"]}
globalThis.__nativeDispatch = () => globalThis.press();
`,
  };
  await program.start(entry);
  const { kind } = await program.edit({
    ...entry,
    ...counterWith("show({ count: add() })", '{ throw new Error("shut"); }'),
  });
  assertEquals(kind, "updated");
  const stack = program.ask(
    "(() => { try { __nativeDispatch(); } catch (error) { return error.stack; } })()",
  );
  assertStringIncludes(stack, "(app/Counter.tsx:8:");
});

Deno.test("what the program reports itself is told by the file's lines", async () => {
  const program = new RunningProgram();
  await program.start();
  await program.edit(
    counterWith("show({ count: add() })", '{ throw new Error("shut"); }'),
  );
  const stack = program.ask(
    "(() => { try { press(); } catch (error) { return __refresh.readError(error).stack; } })()",
  );
  assertStringIncludes(stack, "(app/Counter.tsx:8:");
});

Deno.test("what the program reports and is no error stays as it is", async () => {
  const program = new RunningProgram();
  await program.start();
  assertEquals(program.ask('__refresh.readError("shut")'), "shut");
});
