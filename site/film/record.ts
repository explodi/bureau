/**
 * Films the home page's loop: Liquid Assets, played as its ui/Shop.tsx is saved piece by
 * piece (film.ts) and changes in it.
 *
 *   cmake -S site/film -B build/film -G Ninja -DBUREAU_INSPECTOR=ON
 *   cmake --build build/film
 *   deno run -A site/film/record.ts
 *
 * It writes film.mp4, poster.jpg and film.json beside itself, and leaves ui/Shop.tsx as
 * it was. It needs ffmpeg, and on a Mac a display that is awake. Look at what it made: a
 * letter may have come, and a busy machine shows an edit late.
 */
import { fromFileUrl, join } from "@std/path";
import film from "./film.json" with { type: "json" };
import { SHOP, versions } from "./film.ts";
import { typing } from "./typing.ts";

const HERE = fromFileUrl(new URL("./", import.meta.url));
const ROOT = join(HERE, "../..");
const RAW = join(ROOT, "build/film/raw.mp4");

/** The game's window, in points: at a scale of 2, twice this in pixels. */
const SIZE = "800 500";
/** How long the last frames take to become the first ones. */
const DISSOLVE = 0.5;
/** From the last key to the save. */
const SAVES_AFTER = 0.15;

/** A company whose basin is filling, with days enough behind it for a chart. */
const BEFORE = [
  "wait 1",
  `resize ${SIZE}`,
  "wait 0.3",
  "key Enter", // open for business, under the name it suggests
  "wait 0.5",
  "key 2", // the works, where the key at the foot builds a bigger one
  "wait 0.6",
  "move 620 286",
  "press",
  "release",
  "wait 0.3",
  "key 3", // the shop, for a dearer duck
  "wait 0.4",
  "move 159 180",
  "press",
  "release",
  "key Escape",
  "move 773 20", // three times as fast
  "press",
  "release",
  // The clock stops for a letter: no to each that comes.
  ...Array(7).fill(["wait 1.5", "key Escape"]).flat(),
  "move 737 20", // and back
  "press",
  "release",
  "key 3",
  "move 430 450",
  "pointer on",
];
/** Where an advert's key is, for the pointer to press as the next piece is typed. */
const PRESSES = [
  "move 219 268 0.5",
  "wait 0.55",
  "press",
  "wait 0.1",
  "release",
];
const RESTS = ["wait 0.35", "move 430 450 0.6"];

/** The game, through ui/dev.ts and driver.cpp. */
class Game {
  #said = "";
  #child = new Deno.Command(Deno.execPath(), {
    args: ["run", "-A", "examples/liquid_assets/ui/dev.ts", "build/film"],
    cwd: ROOT,
    stdin: "piped",
    stdout: "piped",
  }).spawn();
  #input = this.#child.stdin.getWriter();
  #output = this.#child.stdout.pipeThrough(new TextDecoderStream())
    .getReader();

  /** The next line that has `words` in it, which are not long in coming. */
  async hear(words: string): Promise<string> {
    const late = setTimeout(() => this.#child.kill(), 40_000);
    for (;;) {
      const lines = this.#said.split("\n");
      const at = lines.slice(0, -1).findIndex((line) => line.includes(words));
      if (at >= 0) {
        clearTimeout(late);
        this.#said = lines.slice(at + 1).join("\n");
        return lines[at]!;
      }
      const { value, done } = await this.#output.read();
      if (done) throw new Error(`Never heard "${words}", but:\n${this.#said}`);
      this.#said += value;
    }
  }
  async tell(...commands: string[]) {
    for (const command of commands) {
      await this.#input.write(new TextEncoder().encode(command + "\n"));
    }
  }
  /** Tells it, and waits until it is done: its answer to the last one. */
  async do(...commands: string[]): Promise<string> {
    await this.tell(...commands);
    let answer = "";
    // After the number of a film's frame, or a dash where none is running.
    for (const command of commands) answer = await this.hear(` ${command}`);
    return answer;
  }
  async end() {
    await this.#input.close();
    await this.#child.status;
  }
}

const [opening, ...saves] = versions();
const finished = Deno.readTextFileSync(SHOP);
const putBack = () => Deno.writeTextFileSync(SHOP, finished);
Deno.addSignalListener("SIGINT", () => {
  putBack();
  Deno.exit(1);
});

const game = new Game();
/** The film's own clock, in seconds: a frame's number says what time it is. */
const time = async () => parseInt(await game.do("mark")) / 60;
const until = async (seconds: number) => {
  const now = await time();
  if (seconds > now) {
    await game.do(`wait ${(seconds - now).toFixed(3)}`, "mark");
  }
};
/** Saves the file; answers when, and when the game showed it. */
async function save(text: string) {
  const saved = await time();
  Deno.writeTextFileSync(SHOP, text);
  await game.hear("updated");
  return { saved, shown: await time() };
}

const steps: { starts: number; saved: number; shown: number }[] = [];
let undone = 0;
try {
  await game.hear("ready");
  await game.do(...BEFORE);
  // The first edit of a session is the slowest, so it is made before the film.
  Deno.writeTextFileSync(SHOP, opening!);
  await game.hear("updated");
  await game.do("wait 0.5", `film ${RAW}`);

  let text = opening!;
  let starts = 0.6;
  for (const [index, next] of saves.entries()) {
    const typed = typing(text, next).at(-1)!.ms / 1000;
    await until(starts + typed + SAVES_AFTER);
    const step = { starts, ...await save(next) };
    steps.push(step);
    if (index === 1) await game.tell("wait 0.25", ...PRESSES, ...RESTS);
    text = next;
    starts = step.shown + (index === 1 ? 1.2 : 0.9);
  }
  await until(steps.at(-1)!.shown + 1.3);
  undone = (await save(opening!)).shown;
  await until(undone + 0.45 + DISSOLVE + 0.2);
  await game.tell("film stop");
  console.log(await game.hear("film stop"));
  await game.end();
} finally {
  putBack();
}

const seconds = undone + 0.45;
const round = (value: number) => Math.round(value * 1000) / 1000;
await Deno.writeTextFile(
  join(HERE, "film.json"),
  JSON.stringify(
    {
      seconds: round(seconds),
      steps: steps.map(({ starts, saved, shown }) => ({
        starts: round(starts),
        saved: round(saved),
        shown: round(shown),
      })),
      undone: round(undone),
    } satisfies typeof film,
    null,
    2,
  ) + "\n",
);

async function ffmpeg(...args: string[]) {
  const { success } = await new Deno.Command("ffmpeg", {
    args: ["-nostdin", "-loglevel", "error", "-y", ...args],
  }).spawn().status;
  if (!success) throw new Error("ffmpeg failed");
}

// Its end dissolves into its beginning: the interface is the same in both, and only the
// ducks are further on.
const loop = [
  `[0]trim=0:${seconds},setpts=PTS-STARTPTS[film]`,
  `[0]trim=${seconds}:${seconds + DISSOLVE},setpts=PTS-STARTPTS[after]`,
  `[after][film]xfade=duration=${DISSOLVE}:offset=0,format=yuv420p`,
].join(";");
const video = join(HERE, "film.mp4");
// deno-fmt-ignore
await ffmpeg("-i", RAW, "-filter_complex", loop, "-an",
  "-c:v", "libx264", "-crf", "21", "-preset", "slow", "-tune", "animation",
  "-movflags", "+faststart", video);
// What stands there until the video plays is its first frame.
await ffmpeg(
  "-i",
  video,
  "-frames:v",
  "1",
  "-q:v",
  "3",
  join(HERE, "poster.jpg"),
);
for (const { saved, shown } of steps) {
  console.log(`saved at ${saved.toFixed(2)}, on screen ${shown.toFixed(2)}`);
}
console.log(`${seconds.toFixed(1)} seconds`);
