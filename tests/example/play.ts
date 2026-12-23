/**
 * Plays the example game (examples/liquid_assets/) by a short script, and fails unless it
 * drew the town with the interface over it. The game is site/film's, which does what
 * driver.cpp there reads:
 *
 *   cmake -S site/film -B build/film -DBUREAU_INSPECTOR=ON
 *   cmake --build build/film --config Release
 *   deno run -A tests/example/play.ts build/film
 *
 * The picture it judges is town.png, in the build folder.
 */
import { fromFileUrl, join, resolve } from "@std/path";
import looks from "../../examples/liquid_assets/ui/looks.ts";

const ROOT = fromFileUrl(new URL("../../", import.meta.url));
const build = resolve(Deno.args[0] ?? join(ROOT, "build/film"));
const picture = join(build, "town.png");
const pixels = join(build, "town.raw");

function fail(why: string): never {
  console.error(why);
  Deno.exit(1);
}

for (const old of [picture, pixels]) await Deno.remove(old).catch(() => {});

const game = new Deno.Command(Deno.execPath(), {
  args: ["run", "-A", "examples/liquid_assets/ui/dev.ts", build],
  cwd: ROOT,
  stdin: "piped",
  stdout: "piped",
  signal: AbortSignal.timeout(180_000),
}).spawn();

const script = game.stdin.getWriter();
await script.write(new TextEncoder().encode(`
wait 3
type Quack
key Enter
wait 5
shot ${picture}
shot ${pixels}
`));
await script.close(); // which ends the game, once it has done all that

const [shown, read] = game.stdout.tee();
shown.pipeTo(Deno.stdout.writable, { preventClose: true });
const said = new Response(read).text();
const { code } = await game.status;
if (code !== 0) fail(`The game ended with ${code}`);
if (/^error/m.test(await said)) fail("The game did not do all it was told");

// The same picture again as four bytes a pixel, which nothing needs to unpack.
const all = new Uint32Array((await Deno.readFile(pixels)).buffer);
const colours = new Map<number, number>();
for (const pixel of all) colours.set(pixel, (colours.get(pixel) ?? 0) + 1);

// The town has tens of thousands of colours, and the interface alone a few thousand. The
// face of its windows is a colour of its own (ui/looks.ts), and the shop's is open.
const [red, green, blue] = looks.chromes.light.inks.face.match(/[0-9a-f]{2}/g)!
  .map((channel) => parseInt(channel, 16));
const face = new Uint32Array(
  Uint8Array.of(red!, green!, blue!, 255).buffer,
)[0]!;
const share = Math.round((colours.get(face) ?? 0) / all.length * 100);
console.log(`${colours.size} colours, and ${share}% is the interface's face`);
if (colours.size < 20_000) fail("The town was not drawn");
if (share < 5) fail("The interface was not drawn");
