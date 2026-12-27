/**
 * The guide's script (docs/integrating.md, "Edit it while the game runs"), word
 * for word, beside a game that runs (game.cpp) as its interface is edited.
 *
 *   cmake -S . -B build/live -G Ninja -DBUREAU_INSPECTOR=ON
 *   cmake --build build/live --target bureau_live_game
 *   ctest --test-dir build/live -R bureau_live_tests
 */
import { assert, assertEquals } from "@std/assert";
import { fromFileUrl, join } from "@std/path";

const BUREAU = fromFileUrl(new URL("../../", import.meta.url));
const GAME = Deno.env.get("BUREAU_LIVE_GAME")!;
/** Only ctest builds the game first, and names it. */
const NEEDS_GAME = { ignore: !GAME };

/** Long enough for a slow machine that has compiled none of the kit yet. */
const PATIENCE_MS = 120_000;

const MENU = `import { useState } from "react";
import { Box, Text } from "bureau/primitives";
import { Button } from "bureau/kit/Bureau.tsx";

export function Menu() {
  const [presses, setPresses] = useState(0);
  return (
    <Box direction="column">
      <Text id="label">{\`Pressed \${presses}\`}</Text>
      <Button id="press" onPress={() => setPresses(presses + 1)}>Press</Button>
    </Box>
  );
}
`;

/** The guide's code for a file, which starts with the file's name. */
async function fromGuide(file: string): Promise<string> {
  const guide = await Deno.readTextFile(join(BUREAU, "docs/integrating.md"));
  const blocks = guide.replaceAll("\r\n", "\n").split(/^```\w*\n/m);
  const code = blocks.findLast((block) => block.startsWith(`// ${file}\n`));
  return code!;
}

/** What a program printed so far, and a wait for the next of something. */
class Output {
  #text = "";
  #read = 0;
  #open = 0;

  constructor(...streams: ReadableStream<Uint8Array<ArrayBuffer>>[]) {
    for (const stream of streams) this.#follow(stream);
  }

  async #follow(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
    this.#open++;
    for await (const text of stream.pipeThrough(new TextDecoderStream())) {
      this.#text += text;
    }
    this.#open--;
  }

  /** Waits until all of these were printed, in any order, since the last thing
   * waited for: the script and the game print each in its own time. */
  async next(...words: string[]): Promise<void> {
    const started = Date.now();
    for (;;) {
      const mayCome = this.#open > 0 && Date.now() - started < PATIENCE_MS;
      const ends = words.map((line) => {
        const at = this.#text.indexOf(line, this.#read);
        return at < 0 ? Infinity : at + line.length;
      });
      const end = Math.max(...ends);
      if (end < Infinity) {
        this.#read = end;
        return;
      }
      if (!mayCome) throw new Error(`No "${words}" in:\n${this.#text}`);
      await new Promise((later) => setTimeout(later, 20));
    }
  }
}

Deno.test(
  "a component changes in the game that shows it, by the guide's script",
  NEEDS_GAME,
  async () => {
    // Its real path: a Mac's temporary folder is a link.
    const root = await Deno.realPath(
      await Deno.makeTempDir({ prefix: "bureau-live-" }),
    );
    const save = (file: string, text: string) =>
      Deno.writeTextFile(join(root, file), text);
    await Deno.mkdir(join(root, "ui"));
    await Deno.mkdir(join(root, "third_party"));
    await Deno.symlink(BUREAU, join(root, "third_party/bureau"), {
      type: "junction",
    });
    const entry = await fromGuide("ui/main.tsx");
    const script = await fromGuide("ui/dev.ts");
    const launched = script.replace(
      'join(ROOT, "build/game")',
      () => JSON.stringify(GAME),
    );
    assert(launched !== script);
    await save("ui/main.tsx", entry);
    await save("ui/Menu.tsx", MENU);
    await save("ui/dev.ts", launched);

    const config = join(root, "third_party/bureau/deno.json");
    const beside = new Deno.Command(Deno.execPath(), {
      args: ["run", "-A", "--config", config, "ui/dev.ts"],
      cwd: root,
      stdin: "piped",
      stdout: "piped",
      stderr: "piped",
    }).spawn();
    try {
      const printed = new Output(beside.stdout, beside.stderr);
      await printed.next("on screen: Pressed 0");
      await printed.next("on screen: Pressed 1");

      // A component's edit keeps its state.
      const edited = MENU.replace("Pressed", "Pushed");
      await save("ui/Menu.tsx", edited);
      await printed.next("on screen: Pushed 1", "updated ui/Menu.tsx");

      // One that does not compile leaves the screen alone, and says where.
      await save("ui/Menu.tsx", edited.replace("</Box>", "</Bix>"));
      await printed.next("ui/Menu.tsx:11:");
      await save("ui/Menu.tsx", edited.replace("Pushed", "Prodded"));
      await printed.next("on screen: Prodded 1");

      // The entry starts the interface over, in the same game.
      await save("ui/main.tsx", `${entry}\nconsole.log("over");\n`);
      await printed.next(
        "on screen: Prodded 0",
        "started the UI over for ui/main.tsx",
      );
      await save("ui/Menu.tsx", edited);
      await printed.next("on screen: Pushed 0");

      await beside.stdin.close();
      const { code } = await beside.status;
      assertEquals(code, 0);
    } finally {
      // The game ends with its input, and the script with the game.
      await beside.stdin.close().catch(() => {});
      await beside.status;
      await Deno.remove(root, { recursive: true });
    }
  },
);
