/**
 * The kit's looks as the JSON bureau::Ui reads (Options::tokens):
 *
 *   deno run --allow-read --allow-write tools/tokens.ts ui/tokens.json
 *       [--looks ui/looks.ts]
 *
 * --looks names what a game changes of them (kit/looks.ts); give
 * tools/bundle.ts the same file.
 */
import { fromFileUrl, resolve, toFileUrl } from "@std/path";
import { BUREAU_TOKENS } from "../kit/tokens.ts";

type Json = Record<string, unknown>;

/** What the view's typeStyleOf (src/style/tokens.cpp) takes when a type style
 * leaves the member out. */
const TYPE_STYLE_DEFAULTS: Record<string, unknown> = {
  face: "Rathaus",
  letterSpacing: 0,
  wordSpacing: 0,
  weight: 400,
  italic: false,
  case: "none",
  figures: "proportional",
  halo: null,
  shadow: null,
  underline: null,
};

/**
 * The document as the view reads it (Tokens::load): a language whose type
 * styles are English's is left to Tokens::type's fallback to English; a type
 * style keeps what differs from typeStyleOf's defaults; of the metrics only the
 * stipple flag is read.
 */
export function shippedTokens(tokens: Json): Json {
  const typography = tokens.typography as Record<string, Record<string, Json>>;
  const english = JSON.stringify(typography.en);
  const languages: Record<string, Record<string, Json>> = {};
  for (const [language, styles] of Object.entries(typography)) {
    if (language !== "en" && JSON.stringify(styles) === english) continue;
    const kept: Record<string, Json> = {};
    for (const [name, style] of Object.entries(styles)) {
      kept[name] = Object.fromEntries(
        Object.entries(style).filter(([member, value]) =>
          !(member in TYPE_STYLE_DEFAULTS) ||
          JSON.stringify(value ?? null) !==
            JSON.stringify(TYPE_STYLE_DEFAULTS[member])
        ),
      );
    }
    languages[language] = kept;
  }
  const metrics: Record<string, Json> = {};
  for (const [name, metric] of Object.entries(tokens.metrics as Json)) {
    if ((metric as Json).stipple === true) metrics[name] = { stipple: true };
  }
  return { ...tokens, typography: languages, metrics };
}

/** Writes them with a game's looks: this program again, in an import map where
 * `bureau/looks` is the game's file, as the bundler's alias makes it. */
async function writeWithLooks(output: string, looks: string) {
  const root = new URL("../", import.meta.url);
  const config = JSON.parse(
    await Deno.readTextFile(new URL("deno.json", root)),
  );
  const imports: Record<string, string> = {};
  for (const [name, target] of Object.entries<string>(config.imports)) {
    imports[name] = target.startsWith("./")
      ? new URL(target, root).href
      : target;
  }
  imports["bureau/looks"] = toFileUrl(resolve(looks)).href;
  const map = `data:application/json,${
    encodeURIComponent(JSON.stringify({ imports }))
  }`;
  const { success } = await new Deno.Command(Deno.execPath(), {
    args: [
      "run",
      "--allow-read",
      "--allow-write",
      "--no-config",
      "--import-map",
      map,
      fromFileUrl(import.meta.url),
      output,
    ],
  }).spawn().status;
  if (!success) throw new Error(`no tokens written with ${looks}`);
}

if (import.meta.main) {
  const args = [...Deno.args];
  const looksAt = args.indexOf("--looks");
  const looks = looksAt < 0 ? undefined : args.splice(looksAt, 2)[1];
  const output = args[0];
  if (!output) throw new Error("tokens.ts <output.json> [--looks <looks.ts>]");
  if (looks) {
    await writeWithLooks(output, looks);
    Deno.exit();
  }
  const document = JSON.parse(JSON.stringify(BUREAU_TOKENS)) as Json;
  await Deno.writeTextFile(output, JSON.stringify(shippedTokens(document)));
}
