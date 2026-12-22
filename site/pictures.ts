/**
 * Draws the website's pictures with Bureau itself (`deno task site:pictures`):
 * bundles the gallery's TSX, builds the renderer (site/specimens/render.mm)
 * and runs every specimen through it into build/site/pictures/.
 *
 *   deno task site:pictures                    every specimen
 *   deno task site:pictures --group controls   one section's, from its file alone
 *   deno task site:pictures button select      these, by id
 *
 * The renderer draws through Metal, so this runs on a Mac. A section's file
 * bundles on its own with --group, so one that does not compile yet holds up
 * only its own pictures.
 */
import { basename, dirname, fromFileUrl, join, relative } from "@std/path";
import {
  manifestOf,
  type Specimen,
  type SpecimenGroup,
} from "./specimens/specimen.ts";

const ROOT = fromFileUrl(new URL("..", import.meta.url));
const BUILD = join(ROOT, "build");
const OUT = join(BUILD, "site");

async function run(command: string, args: string[], cwd = ROOT) {
  const { success } = await new Deno.Command(command, {
    args,
    cwd,
    stdout: "inherit",
    stderr: "inherit",
  }).spawn().status;
  if (!success) throw new Error(`${command} ${args.join(" ")} failed`);
}

async function modified(path: string): Promise<number | undefined> {
  try {
    return (await Deno.stat(path)).mtime?.getTime();
  } catch {
    return undefined;
  }
}

/** The renderer and the tokens, built unless they are newer than their sources. */
/** Builds the renderer and the token table; ninja does only what changed. */
async function buildRenderer() {
  if (await modified(join(BUILD, "build.ninja")) === undefined) {
    await run("cmake", ["-S", ".", "-B", "build", "-G", "Ninja"]);
  }
  await run("cmake", [
    "--build",
    "build",
    "--target",
    "bureau_specimens",
    "bureau_tokens",
  ]);
}

function isGroup(value: unknown): value is SpecimenGroup {
  return typeof value === "object" && value !== null &&
    Array.isArray((value as SpecimenGroup).specimens);
}

const args = [...Deno.args];
const groupAt = args.indexOf("--group");
const groupName = groupAt >= 0 ? args.splice(groupAt, 2)[1] : undefined;
const ids = new Set(args);

let specimens: Specimen[];
let entry: string;
if (groupName) {
  const file = join(ROOT, "site/specimens", `${groupName}.tsx`);
  const module = await import(`file://${file}`) as Record<string, unknown>;
  const [name, group] = Object.entries(module).find(([, value]) =>
    isGroup(value)
  ) ?? [];
  if (!name || !isGroup(group)) throw new Error(`${file} exports no section`);
  specimens = group.specimens;
  entry = join(OUT, "entries", `${groupName}.tsx`);
  await Deno.mkdir(dirname(entry), { recursive: true });
  const from = (path: string) => relative(dirname(entry), path);
  await Deno.writeTextFile(
    entry,
    `import { mount } from "${
      from(join(ROOT, "site/specimens/mount.tsx"))
    }";\n` +
      `import { ${name} } from "${from(file)}";\n\n` +
      `mount(${name}.specimens);\n`,
  );
} else {
  const { EVERY_SPECIMEN } = await import("./specimens/groups.ts");
  specimens = EVERY_SPECIMEN;
  entry = join(ROOT, "site/specimens/main.tsx");
}
if (ids.size > 0) {
  specimens = specimens.filter((specimen) => ids.has(specimen.id));
  const missing = [...ids].filter((id) =>
    !specimens.some((specimen) => specimen.id === id)
  );
  if (missing.length > 0) throw new Error(`no specimen ${missing.join(", ")}`);
}

const seen = new Set<string>();
for (const specimen of specimens) {
  if (seen.has(specimen.id)) {
    throw new Error(`two specimens are ${specimen.id}`);
  }
  seen.add(specimen.id);
}

await buildRenderer();

const pictures = join(OUT, "pictures");
await Deno.mkdir(pictures, { recursive: true });
// What the specimens read: Bureau's own assets, and the site's art beside them,
// its fonts among Bureau's, where a game's own would be.
const assets = join(OUT, "assets");
await Deno.remove(assets, { recursive: true }).catch(() => {});
await Deno.mkdir(join(assets, "fonts"), { recursive: true });
for (
  const [from, to] of [
    ["assets", "."],
    ["assets/fonts", "fonts"],
    ["site/art/fonts", "fonts"],
  ] as const
) {
  for (const { name } of Deno.readDirSync(join(ROOT, from))) {
    if (from === "assets" && name === "fonts") continue;
    await Deno.symlink(join(ROOT, from, name), join(assets, to, name));
  }
}
await Deno.symlink(join(ROOT, "site/art"), join(assets, "art"));

/** The kit bundled for the renderer, in a file of a game's own looks if any. */
async function bundled(looks?: string): Promise<string> {
  const name = looks ? basename(looks, ".ts") : groupName ?? "all";
  const bundle = join(OUT, "bundles", name);
  await run(Deno.execPath(), [
    "run",
    "-A",
    "tools/bundle.ts",
    entry,
    bundle,
    ...(looks ? ["--looks", looks] : []),
  ]);
  return bundle;
}

/** The JSON of a file of a game's own looks, written as the game would. */
async function tokensWith(looks: string): Promise<string> {
  const path = join(OUT, `tokens-${basename(looks, ".ts")}.json`);
  await run(Deno.execPath(), [
    "run",
    "-A",
    "tools/tokens.ts",
    path,
    "--looks",
    looks,
  ]);
  return path;
}

// The renderer reads one bundle and one token document, and spends most of
// each picture waiting for it to hold still, so the pictures are dealt out to
// several of it, each with pictures in the same looks.
const RENDERERS = Math.max(1, Math.min(6, navigator.hardwareConcurrency - 1));
const share = Math.ceil(specimens.length / RENDERERS);
const batches = (await Promise.all(
  [...Map.groupBy(specimens, ({ looks }) => looks)].map(
    async ([looks, drawn]) => {
      const [bundle, tokens] = await Promise.all([
        bundled(looks),
        looks ? tokensWith(looks) : join(BUILD, "tokens.json"),
      ]);
      const count = Math.ceil(drawn.length / share);
      return Array.from({ length: count }, (_, first) => ({
        bundle,
        tokens,
        specimens: drawn.filter((_, index) => index % count === first),
      }));
    },
  ),
)).flat();
const waiting = [...batches.entries()];
async function renderer() {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const [index, batch] = next;
    const manifest = join(
      OUT,
      `specimens-${groupName ?? "all"}-${index}.json`,
    );
    await Deno.writeTextFile(
      manifest,
      JSON.stringify(batch.specimens.map(manifestOf), null, 2),
    );
    await run(join(BUILD, "bureau_specimens"), [
      join(batch.bundle, "bundle.hbc"),
      batch.tokens,
      assets,
      manifest,
      pictures,
    ]);
  }
}
await Promise.all(Array.from({ length: RENDERERS }, renderer));
console.log(`${specimens.length} pictures in ${pictures}`);
