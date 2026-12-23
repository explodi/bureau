/** A game that vendors Bureau, in a folder of its own. */
import { assertEquals, assertStringIncludes } from "@std/assert";
import { dirname, join } from "@std/path";
import { RefreshBundle } from "./refresh_bundle.ts";

/** A game's folder with these files, gone when the test is done. */
async function withGame(
  files: Record<string, string>,
  test: (root: string) => Promise<void>,
): Promise<void> {
  const root = await Deno.makeTempDir({ prefix: "bureau-game-" }) + "/";
  try {
    for (const [name, text] of Object.entries(files)) {
      await Deno.mkdir(dirname(join(root, name)), { recursive: true });
      await Deno.writeTextFile(join(root, name), text);
    }
    await test(root);
  } finally {
    await Deno.remove(root, { recursive: true });
  }
}

/** @param names What the game's import names lead to, from its folder. */
const bundleOf = (root: string, names: Record<string, string> = {}) =>
  new RefreshBundle({
    root,
    entry: "ui/main.ts",
    holders: [],
    isFixed: () => false,
    resolve(specifier, importer) {
      if (specifier.startsWith(".")) return join(dirname(importer), specifier);
      const path = names[specifier];
      return path ? join(root, path) : specifier;
    },
    define: { "process.env.NODE_ENV": '"development"' },
    env: {},
  });

const HOOK = 'import { useState } from "react";\nglobalThis.hook = useState;\n';

Deno.test("a game's bundle takes React from Bureau's folder when it has none", async () => {
  await withGame({ "ui/main.ts": HOOK }, async (root) => {
    const bundle = bundleOf(root);
    await bundle.read();
    assertEquals([...bundle.modules.keys()], ["ui/main.ts"]);
    const { code } = await bundle.link(join(root, "build"));
    assertStringIncludes(code, "react.memo_cache_sentinel");
  });
});

Deno.test("a game with a React of its own still gets one, which is Bureau's", async () => {
  await withGame({
    "ui/main.ts": HOOK,
    "node_modules/react/package.json":
      '{ "name": "react", "version": "19.0.0", "main": "index.js" }',
    "node_modules/react/index.js": 'exports.useState = "the game\'s React";',
  }, async (root) => {
    const bundle = bundleOf(root);
    await bundle.read();
    const { code } = await bundle.link(join(root, "build"));
    assertEquals(code.includes("the game's React"), false);
    assertStringIncludes(code, "react.memo_cache_sentinel");
  });
});

Deno.test("an import name led elsewhere is not answered from the cache", async () => {
  // Not in the machine's cache from an earlier run.
  const main = `import "bureau/looks";\n// ${crypto.randomUUID()}\n`;
  await withGame({
    "ui/main.ts": main,
    "ui/default.ts": "export default {};",
    "ui/looks.ts": "export default {};",
  }, async (root) => {
    await bundleOf(root, { "bureau/looks": "ui/default.ts" }).read();
    const bundle = bundleOf(root, { "bureau/looks": "ui/looks.ts" });
    await bundle.read();
    assertEquals([...bundle.modules.keys()], ["ui/looks.ts", "ui/main.ts"]);
  });
});

Deno.test("a glob sees the files that come and go", async () => {
  await withGame({
    "ui/main.ts":
      'globalThis.pages = import.meta.glob<unknown>("./pages/*.ts", { eager: true });',
    "ui/pages/a.ts": "export default 1;",
  }, async (root) => {
    const bundle = bundleOf(root);
    await bundle.read();
    await Deno.writeTextFile(join(root, "ui/pages/b.ts"), "export default 2;");
    await bundle.read();
    assertEquals([...bundle.modules.keys()], [
      "ui/main.ts",
      "ui/pages/a.ts",
      "ui/pages/b.ts",
    ]);
    await Deno.remove(join(root, "ui/pages/a.ts"));
    await bundle.read();
    assertEquals([...bundle.modules.keys()], ["ui/main.ts", "ui/pages/b.ts"]);
  });
});
