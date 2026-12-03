/**
 * The game the home page's hero sits over: a harbour town seen from above,
 * in DawnBringer's palette, drawn the same way every time from one seed.
 *
 *   deno run --allow-write site/art/world.ts
 *
 * writes site/art/world.png, 520 by 320 pixels of art, which the hero draws
 * at twice that (`pixelScale={2}`), each art pixel a square of whole device
 * pixels. It is a picture of a game, not a game: nothing reads it but the
 * hero's specimen.
 */

const DB32 = {
  black: [0x00, 0x00, 0x00],
  valhalla: [0x22, 0x20, 0x34],
  purpleDark: [0x45, 0x28, 0x3c],
  chocolate: [0x66, 0x39, 0x31],
  brown: [0x8f, 0x56, 0x3b],
  orange: [0xdf, 0x71, 0x26],
  tan: [0xd9, 0xa0, 0x66],
  skin: [0xee, 0xc3, 0x9a],
  yellow: [0xfb, 0xf2, 0x36],
  lime: [0x99, 0xe5, 0x50],
  green: [0x6a, 0xbe, 0x30],
  teal: [0x37, 0x94, 0x6e],
  olive: [0x4b, 0x69, 0x2f],
  grayOlive: [0x52, 0x4b, 0x24],
  slate: [0x32, 0x3c, 0x39],
  navy: [0x3f, 0x3f, 0x74],
  blueSlate: [0x30, 0x60, 0x82],
  violet: [0x5b, 0x6e, 0xe1],
  sky: [0x63, 0x9b, 0xff],
  cyan: [0x5f, 0xcd, 0xe4],
  ice: [0xcb, 0xdb, 0xfc],
  white: [0xff, 0xff, 0xff],
  grayLight: [0x9b, 0xad, 0xb7],
  grayMedium: [0x84, 0x7e, 0x87],
  gray: [0x69, 0x6a, 0x6a],
  grayDark: [0x59, 0x56, 0x52],
  purple: [0x76, 0x42, 0x8a],
  red: [0xac, 0x32, 0x32],
  redPink: [0xd9, 0x57, 0x63],
  pink: [0xd7, 0x7b, 0xba],
  moss: [0x8f, 0x97, 0x4a],
  gold: [0x8a, 0x6f, 0x30],
} as const;
type Ink = keyof typeof DB32;

const WIDTH = 520;
const HEIGHT = 320;
const SCALE = 1;

/** mulberry32: a small seeded generator, so the town is the same each time. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = random(1979);

/** Smooth value noise over a lattice, for the coast and the woods. */
function noiseField(
  cell: number,
  seed: number,
): (x: number, y: number) => number {
  const r = random(seed);
  const columns = Math.ceil(WIDTH / cell) + 2;
  const rows = Math.ceil(HEIGHT / cell) + 2;
  const lattice = Array.from({ length: columns * rows }, () => r());
  const at = (i: number, j: number) => lattice[j * columns + i]!;
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cell;
    const fy = y / cell;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = fade(fx - i);
    const v = fade(fy - j);
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
    const bottom = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}

const coarse = noiseField(70, 11);
const fine = noiseField(18, 23);
const grain = noiseField(5, 37);

const pixels: Ink[] = new Array(WIDTH * HEIGHT).fill("blueSlate");
const set = (x: number, y: number, ink: Ink) => {
  if (x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT) pixels[y * WIDTH + x] = ink;
};
const get = (x: number, y: number): Ink =>
  pixels[
    Math.max(0, Math.min(HEIGHT - 1, y)) * WIDTH +
    Math.max(0, Math.min(WIDTH - 1, x))
  ]!;

/** Land rises to the north and west; the sea opens to the south-east. The
 * town's ground stands above it, so its harbour is its southern edge. */
function height(x: number, y: number): number {
  const slope = 1.34 - (y / HEIGHT) * 0.9 - (x / WIDTH) * 0.45;
  const h = slope + (coarse(x, y) - 0.5) * 0.32 + (fine(x, y) - 0.5) * 0.12;
  return inTown(x, y) && y < TOWN.y1 - 6 ? Math.max(h, SEA + 0.08) : h;
}

const SEA = 0.5;
const TOWN = { x0: 248, y0: 34, x1: 378, y1: 190, block: 26, street: 4 };
function inTown(x: number, y: number): boolean {
  return x >= TOWN.x0 && x < TOWN.x1 && y >= TOWN.y0 && y < TOWN.y1;
}
const kind: ("sea" | "shore" | "sand" | "land")[] = [];
for (let y = 0; y < HEIGHT; y += 1) {
  for (let x = 0; x < WIDTH; x += 1) {
    const h = height(x, y);
    kind.push(
      h < SEA - 0.06
        ? "sea"
        : h < SEA
        ? "shore"
        : h < SEA + 0.025
        ? "sand"
        : "land",
    );
  }
}
const kindAt = (x: number, y: number) =>
  kind[
    Math.max(0, Math.min(HEIGHT - 1, y)) * WIDTH +
    Math.max(0, Math.min(WIDTH - 1, x))
  ]!;

// Water, shallows, sand and grass, with a grain of lighter and darker pixels.
for (let y = 0; y < HEIGHT; y += 1) {
  for (let x = 0; x < WIDTH; x += 1) {
    const g = grain(x, y);
    const here = kindAt(x, y);
    if (here === "sea") {
      set(x, y, height(x, y) < SEA - 0.2 ? "navy" : "blueSlate");
      if (g > 0.86 && (x + y * 3) % 7 === 0) set(x, y, "sky");
    } else if (here === "shore") {
      set(x, y, "cyan");
      if (g < 0.3) set(x, y, "sky");
    } else if (here === "sand") {
      set(x, y, g > 0.6 ? "skin" : "tan");
    } else {
      set(x, y, g > 0.8 ? "lime" : g < 0.1 ? "olive" : "green");
    }
  }
}

// Woods on the high ground: round crowns, lit from the top left.
const woods = noiseField(40, 51);
for (let i = 0; i < 1400; i += 1) {
  const x = Math.floor(rand() * WIDTH);
  const y = Math.floor(rand() * HEIGHT);
  if (kindAt(x, y) !== "land" || woods(x, y) < 0.55) continue;
  if (inTown(x - 6, y - 6) || inTown(x + 6, y + 6)) continue;
  const r = 3 + Math.floor(rand() * 2);
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      if (dx * dx + dy * dy > r * r) continue;
      if (kindAt(x + dx, y + dy) !== "land") continue;
      const lit = dx + dy < -r / 2;
      const shaded = dx + dy > r / 2;
      set(x + dx, y + dy, lit ? "green" : shaded ? "olive" : "teal");
    }
  }
  set(x + r, y + r, "slate");
}

// Fields to the north-west, ploughed in stripes.
for (let field = 0; field < 9; field += 1) {
  const fx = 10 + Math.floor(rand() * 140);
  const fy = 8 + Math.floor(rand() * 120);
  const w = 26 + Math.floor(rand() * 20);
  const h = 18 + Math.floor(rand() * 14);
  const ink: Ink = rand() < 0.5 ? "moss" : "gold";
  for (let y = fy; y < fy + h; y += 1) {
    for (let x = fx; x < fx + w; x += 1) {
      if (kindAt(x, y) !== "land") continue;
      set(x, y, (y - fy) % 4 === 0 ? "grayOlive" : ink);
    }
  }
}

// The town: a grid of streets above the harbour, blocks of houses between.
const onStreet = (x: number, y: number) =>
  (x - TOWN.x0) % TOWN.block < TOWN.street ||
  (y - TOWN.y0) % TOWN.block < TOWN.street;

for (let y = TOWN.y0; y < TOWN.y1; y += 1) {
  for (let x = TOWN.x0; x < TOWN.x1; x += 1) {
    if (kindAt(x, y) !== "land" && kindAt(x, y) !== "sand") continue;
    if (onStreet(x, y)) {
      set(x, y, "grayMedium");
      if ((x + y) % 2 === 0 && grain(x, y) > 0.55) set(x, y, "gray");
    } else {
      set(x, y, "grayLight");
    }
  }
}

const ROOFS: [Ink, Ink, Ink][] = [
  ["red", "redPink", "chocolate"],
  ["brown", "tan", "chocolate"],
  ["orange", "skin", "brown"],
  ["navy", "violet", "valhalla"],
  ["grayDark", "grayMedium", "slate"],
  ["purple", "pink", "purpleDark"],
];

function house(x: number, y: number, w: number, h: number) {
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) {
      const k = kindAt(x + dx, y + dy);
      if (k !== "land" && k !== "sand") return;
    }
  }
  const [roof, light, dark] = ROOFS[Math.floor(rand() * ROOFS.length)]!;
  // A shadow falls to the south-east.
  for (let dy = 1; dy <= h; dy += 1) set(x + w, y + dy, "slate");
  for (let dx = 1; dx <= w; dx += 1) set(x + dx, y + h, "slate");
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) {
      const edge = dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1;
      const ridge = w >= h
        ? dy === Math.floor(h / 2)
        : dx === Math.floor(w / 2);
      const lit = w >= h ? dy < h / 2 : dx < w / 2;
      set(x + dx, y + dy, edge ? "black" : ridge ? dark : lit ? light : roof);
    }
  }
}

for (let by = TOWN.y0; by < TOWN.y1; by += TOWN.block) {
  for (let bx = TOWN.x0; bx < TOWN.x1; bx += TOWN.block) {
    const x0 = bx + TOWN.street + 1;
    const y0 = by + TOWN.street + 1;
    const span = TOWN.block - TOWN.street - 2;
    if (rand() < 0.12) {
      // A square with a fountain.
      for (let y = y0; y < y0 + span; y += 1) {
        for (let x = x0; x < x0 + span; x += 1) {
          if (kindAt(x, y) === "land") {
            set(x, y, (x + y) % 2 ? "green" : "lime");
          }
        }
      }
      const c = Math.floor(span / 2);
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (Math.abs(dx) + Math.abs(dy) <= 3) {
            set(x0 + c + dx, y0 + c + dy, "ice");
          }
        }
      }
      set(x0 + c, y0 + c, "sky");
      continue;
    }
    let y = y0;
    while (y < y0 + span - 5) {
      const h = 6 + Math.floor(rand() * 5);
      let x = x0;
      while (x < x0 + span - 5) {
        const w = 6 + Math.floor(rand() * 6);
        if (x + w <= x0 + span && y + h <= y0 + span) house(x, y, w, h);
        x += w + 1;
      }
      y += h + 1;
    }
  }
}

// Piers into the harbour, plank by plank, with boats tied up.
for (let pier = 0; pier < 5; pier += 1) {
  const x = TOWN.x0 + 20 + pier * 26;
  let y = TOWN.y1 - 20;
  while (y < HEIGHT && kindAt(x, y) !== "shore" && kindAt(x, y) !== "sea") {
    y += 1;
  }
  const length = 26 + Math.floor(rand() * 16);
  for (let dy = 0; dy < length; dy += 1) {
    for (let dx = 0; dx < 3; dx += 1) {
      set(x + dx, y + dy, dy % 3 === 0 ? "chocolate" : "brown");
    }
  }
  for (let boat = 0; boat < 2; boat += 1) {
    const by = y + 6 + boat * 12;
    const side = boat % 2 === 0 ? 4 : -9;
    for (let dy = 0; dy < 5; dy += 1) {
      for (let dx = 0; dx < 6; dx += 1) {
        const hull = dy === 0 || dy === 4 || dx === 0 || dx === 5;
        set(x + side + dx, by + dy, hull ? "chocolate" : "white");
      }
    }
  }
}

// Wakes behind boats out at sea.
for (let i = 0; i < 7; i += 1) {
  const x = 300 + Math.floor(rand() * 170);
  const y = 200 + Math.floor(rand() * 90);
  if (kindAt(x, y) !== "sea") continue;
  for (let dx = 0; dx < 7; dx += 1) {
    for (let dy = 0; dy < 4; dy += 1) {
      const hull = dy === 0 || dy === 3 || dx === 0 || dx === 6;
      set(x + dx, y + dy, hull ? "black" : dx < 3 ? "red" : "white");
    }
  }
  for (let t = 1; t < 16; t += 1) {
    set(x - t, y + 1 + (t % 3 === 0 ? 0 : 1), t % 2 ? "ice" : "cyan");
  }
}

// A road out of town to the fields.
for (let y = 0; y < TOWN.y0; y += 1) {
  for (let w = 0; w < 4; w += 1) {
    const x = TOWN.x0 + 52 + w + Math.round(Math.sin(y / 14) * 6);
    if (kindAt(x, y) === "land") set(x, y, "grayMedium");
  }
}

// The PNG: one row of RGB per line of pixels, each art pixel SCALE times over.
const outWidth = WIDTH * SCALE;
const outHeight = HEIGHT * SCALE;
const raw = new Uint8Array((outWidth * 3 + 1) * outHeight);
for (let y = 0; y < outHeight; y += 1) {
  const row = y * (outWidth * 3 + 1);
  raw[row] = 0;
  for (let x = 0; x < outWidth; x += 1) {
    const [r, g, b] = DB32[get(Math.floor(x / SCALE), Math.floor(y / SCALE))];
    raw.set([r, g, b], row + 1 + x * 3);
  }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

const header = new Uint8Array(13);
const headerView = new DataView(header.buffer);
headerView.setUint32(0, outWidth);
headerView.setUint32(4, outHeight);
header.set([8, 2, 0, 0, 0], 8);
const compressed = new Uint8Array(
  await new Response(
    new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate")),
  ).arrayBuffer(),
);
const parts = [
  new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", header),
  chunk("IDAT", compressed),
  chunk("IEND", new Uint8Array()),
];
const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
parts.reduce((at, part) => (png.set(part, at), at + part.length), 0);
const out = new URL("./world.png", import.meta.url);
await Deno.writeFile(out, png);
console.log(out.pathname);
