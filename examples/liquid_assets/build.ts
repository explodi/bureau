/**
 * Builds the game, from a fresh checkout on:
 *
 *   deno task example:build               what a player gets, in build/player/game
 *   deno task example:build --developer   what ui/dev.ts plays, in build/game
 *
 * It needs what docs/integrating.md lists: CMake, a C++ compiler and, except on a Mac,
 * what builds Hermes.
 */
import { fromFileUrl, join } from "@std/path";

const HERE = fromFileUrl(new URL("./", import.meta.url));
const BUREAU = join(HERE, "../..");

const isDeveloper = Deno.args.includes("--developer");
const build = join(HERE, isDeveloper ? "build" : "build/player");

async function run(command: string, ...args: string[]) {
  const { code } = await new Deno.Command(command, {
    args,
    cwd: BUREAU,
    env: {
      // Visual Studio's compiler takes one file at a time unless told.
      CL: "/MP",
      CMAKE_BUILD_PARALLEL_LEVEL: String(navigator.hardwareConcurrency),
      ...Deno.env.toObject(),
    },
  }).spawn().status;
  if (code !== 0) Deno.exit(code);
}
const task = (...args: string[]) => run(Deno.execPath(), "task", ...args);

await task("hermes"); // fetches or builds it once
const inspector = `-DBUREAU_INSPECTOR=${isDeveloper ? "ON" : "OFF"}`;
await run("cmake", "-S", HERE, "-B", build, inspector);
await run("cmake", "--build", build, "--config", "Release");

if (!isDeveloper) {
  const looks = ["--looks", join(HERE, "ui/looks.ts")];
  const game = join(build, "game");
  // The bundler's source maps, which read a stack in a player's errors.txt, stay behind.
  await task("bundle", join(HERE, "ui/main.tsx"), join(build, "ui"), ...looks);
  await Deno.mkdir(join(game, "ui"), { recursive: true });
  await Deno.copyFile(
    join(build, "ui/bundle.hbc"),
    join(game, "ui/bundle.hbc"),
  );
  await task("tokens", join(game, "tokens.json"), ...looks);
  console.log(`The game is in ${game}`);
}
