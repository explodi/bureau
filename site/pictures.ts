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
// What the specimens read: Bureau's own assets, and the site's art beside them.
const assets = join(OUT, "assets");
await Deno.mkdir(assets, { recursive: true });
for (
  const [name, target] of [
    ...[...Deno.readDirSync(join(ROOT, "assets"))].map((entry) =>
      [entry.name, join(ROOT, "assets", entry.name)] as const
    ),
    ["art", join(ROOT, "site/art")] as const,
  ]
) {
  const link = join(assets, name);
  await Deno.remove(link).catch(() => {});
  await Deno.symlink(target, link);
}

/** Draws the specimens in one set of looks: the kit's, or a game's own. */
async function draw(drawn: Specimen[], looks?: string) {
  const name = looks ? basename(looks, ".ts") : groupName ?? "all";
  const options = looks ? ["--looks", looks] : [];
  const bundle = join(OUT, "bundles", name);
  const tokens = looks
    ? join(OUT, `tokens-${name}.json`)
    : join(BUILD, "tokens.json");
  await run(Deno.execPath(), [
    "run",
    "-A",
    "tools/bundle.ts",
    entry,
    bundle,
    ...options,
  ]);
  if (looks) {
    await run(Deno.execPath(), [
      "run",
      "-A",
      "tools/tokens.ts",
      tokens,
      ...options,
    ]);
  }
  const manifest = join(OUT, `specimens-${name}.json`);
  await Deno.writeTextFile(
    manifest,
    JSON.stringify(drawn.map(manifestOf), null, 2),
  );
  await run(join(BUILD, "bureau_specimens"), [
    join(bundle, "bundle.hbc"),
    tokens,
    assets,
    manifest,
    pictures,
  ]);
}

const byLooks = Map.groupBy(specimens, (specimen) => specimen.looks);
for (const [looks, drawn] of byLooks) await draw(drawn, looks);
console.log(`${specimens.length} pictures in ${pictures}`);
