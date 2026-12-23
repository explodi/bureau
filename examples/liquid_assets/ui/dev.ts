/**
 * Plays the game as you edit its interface: save a file in ui/, or in Bureau's kit/, and
 * the game changes as it runs.
 *
 *   deno run -A ui/dev.ts [build folder]
 *
 * It is the script in Bureau's docs/integrating.md, which says how it works. It differs
 * where Bureau lies outside this game's folder: in the two imports from tools/, BUREAU and
 * resolve(). Copy the guide's for a game that keeps Bureau in third_party/.
 */
import { dirname, fromFileUrl, join, relative, resolve } from "@std/path";
import { RefreshBundle } from "../../../tools/refresh_bundle.ts";
import { refreshProgram } from "../../../tools/refresh_program.ts";

const ROOT = fromFileUrl(new URL("../", import.meta.url));
const FOLDER = join(resolve(Deno.args[0] ?? join(ROOT, "build")), "game");
const GAME = join(
  FOLDER,
  Deno.build.os === "windows" ? "liquid_assets.exe" : "liquid_assets",
);
const OUTPUT = join(FOLDER, "ui");
const BUREAU = "../../"; // third_party/bureau/ in a game of your own
const KIT = `${BUREAU}kit/`;

/** What Bureau's import names lead to; a file of your own goes here too. */
const NAMES: Record<string, string> = {
  "platform": `${KIT}native_platform.ts`,
  "bureau/host": `${KIT}primitives/host.ts`,
  "bureau/primitives": `${KIT}primitives/primitives.ts`,
  "bureau/jsx-runtime": `${KIT}primitives/jsx-runtime.ts`,
  "bureau/pad_actions": `${KIT}input/pad_actions.ts`,
  "bureau/looks": "ui/looks.ts",
};

/** Files, or the start of their paths, that need the UI to start over: what runs
 * once as it starts, and the looks, which the view reads from tokens.json. */
const STARTS_OVER = [
  "ui/main.tsx",
  NAMES["bureau/looks"]!,
  `${KIT}tokens.ts`,
  `${KIT}native_`,
  `${KIT}platform.ts`,
  `${KIT}render.ts`,
  `${KIT}refresh/`,
  `${KIT}primitives/host.ts`,
  `${KIT}primitives/ops.ts`,
  `${KIT}primitives/reconciler.ts`,
];

const bundle = new RefreshBundle({
  root: ROOT,
  entry: "ui/main.tsx",
  resolve(specifier, importer) {
    let path = NAMES[specifier] ?? specifier.replace(/^bureau\/kit\//, KIT);
    if (specifier.startsWith(".")) {
      path = relative(ROOT, join(dirname(importer), specifier));
    }
    // A module goes by its path from ROOT, and Bureau is outside: `../../kit/…`.
    return path === specifier ? specifier : ROOT + path;
  },
  isFixed: (id) => STARTS_OVER.some((start) => id.startsWith(start)),
  holders: [],
  define: {
    "process.env.NODE_ENV": '"development"',
    "__DEVELOPER_BUILD__": "true",
  },
  env: {},
});

/** Writes the bundle and the looks, for a UI that starts. */
async function write() {
  await bundle.write(OUTPUT);
  const looks = join(ROOT, NAMES["bureau/looks"]!);
  const tokens = join(FOLDER, "tokens.json");
  await new Deno.Command(Deno.execPath(), {
    args: ["run", "-A", "tools/tokens.ts", tokens, "--looks", looks],
    cwd: join(ROOT, BUREAU),
  }).spawn().status;
}

await bundle.read();
await write();

// Port 0 is any free one. The game says which on stderr, so the edits can reach no
// other game that has a debugger open.
const game = new Deno.Command(GAME, {
  cwd: ROOT,
  env: { BUREAU_INSPECT_PORT: "0" },
  stderr: "piped",
}).spawn();
game.status.then(({ code }) => Deno.exit(code));
const [shown, read] = game.stderr.tee();
shown.pipeTo(Deno.stderr.writable);

async function debuggerAddress(): Promise<string> {
  let said = "";
  for await (const text of read.pipeThrough(new TextDecoderStream())) {
    said += text;
    const at = said.match(/\[Hermes DevTools\] http:\/\/(\S+)\/json\/list\s/);
    if (at) return `ws://${at[1]}/devtools/page/bureau`;
  }
  throw new Error("The game opened no debugger");
}
const socket = new WebSocket(await debuggerAddress());
await new Promise((open) => socket.onopen = open);

type Answer = {
  result: { result: { value: unknown }; exceptionDetails?: { text: string } };
  error?: { message: string };
};
const waiting = new Map<number, (answer: Answer) => void>();
socket.onmessage = ({ data }) => {
  const answer = JSON.parse(data);
  waiting.get(answer.id)?.(answer);
  waiting.delete(answer.id);
};

let lastId = 0;
/** Runs source in the game and answers its value. */
async function evaluate(source: string): Promise<unknown> {
  const id = ++lastId;
  // Hermes reads the message's characters beyond the BMP wrongly unless escaped.
  const expression = source.replace(
    /[\u0080-\uffff]/g,
    (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  const { result, error } = await new Promise<Answer>((answered) => {
    waiting.set(id, answered);
    const params = { expression, returnByValue: true };
    socket.send(JSON.stringify({ id, method: "Runtime.evaluate", params }));
  });
  const thrown = error?.message ?? result.exceptionDetails?.text;
  if (thrown) throw new Error(thrown);
  return result.result.value;
}

async function update() {
  const done = await refreshProgram(bundle, evaluate);
  if (done.kind === "failed") console.error(done.message);
  if (done.kind === "updated") {
    console.log("updated", done.modules.join(", ") || "the screen");
  }
  if (done.kind === "restart") {
    await write();
    await evaluate("(__native.reloadUi(), true)");
    // What is asked while the UI starts over is never answered: ask until it is.
    const later = () => new Promise((soon) => setTimeout(soon, 200));
    while (!await Promise.race([evaluate("true"), later()]));
    console.log("started the UI over for", done.because);
  }
}

let updated = Promise.resolve();
let saving: ReturnType<typeof setTimeout> | undefined;
for await (const _ of Deno.watchFs([join(ROOT, "ui"), join(ROOT, KIT)])) {
  // An editor's save is several events.
  clearTimeout(saving);
  saving = setTimeout(() => {
    updated = updated.then(update)
      .catch(({ message }) => console.error(message));
  }, 20);
}
