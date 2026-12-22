import { assertEquals } from "@std/assert";
import { fromFileUrl } from "@std/path";

const TOOL = fromFileUrl(new URL("tokens.ts", import.meta.url));

Deno.test("a game's looks reach the document the view reads", async () => {
  const folder = await Deno.makeTempDir();
  const looks = `${folder}/looks.ts`;
  const output = `${folder}/tokens.json`;
  await Deno.writeTextFile(
    looks,
    `export default {
      palette: { red: "#c1121f" },
      controls: { standard: { height: 40 } },
      faces: [{ family: "Jacquard", source: "/fonts/Jacquard.ttf" }],
      fonts: { default: { ui: ["Jacquard"] } },
    };`,
  );

  const { success } = await new Deno.Command(Deno.execPath(), {
    args: ["run", "-A", TOOL, output, "--looks", looks],
  }).output();

  assertEquals(success, true);
  const tokens = JSON.parse(await Deno.readTextFile(output));
  assertEquals(tokens.palette.red, "#c1121f");
  assertEquals(tokens.palette.black, "#000000");
  assertEquals(tokens.effects.field.rangeHeight, 40);
  assertEquals(tokens.faces.at(-1).family, "Jacquard");
  assertEquals(tokens.typography.en["ui-18-solid"].face, "Jacquard");
});
