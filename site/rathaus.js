// The Rathaus page: the desk words are set on, and the explorer, which reads
// the font file itself so it can show a character's outline, its measures and
// which languages ask for it.
"use strict";

const $ = (selector, root = document) => root.querySelector(selector);

/* ── The font file ───────────────────────────────────────────────────── */

/** A TrueType font, as far as a character's outline needs reading. */
class Font {
  constructor(buffer) {
    this.view = new DataView(buffer);
    this.tables = {};
    const count = this.view.getUint16(4);
    for (let index = 0; index < count; index += 1) {
      const at = 12 + index * 16;
      const tag = String.fromCharCode(
        ...[0, 1, 2, 3].map((byte) => this.view.getUint8(at + byte)),
      );
      this.tables[tag] = this.view.getUint32(at + 8);
    }
    this.unitsPerEm = this.view.getUint16(this.tables.head + 18);
    this.longOffsets = this.view.getInt16(this.tables.head + 50) === 1;
    this.ascent = this.view.getInt16(this.tables.hhea + 4);
    this.descent = this.view.getInt16(this.tables.hhea + 6);
    this.metricCount = this.view.getUint16(this.tables.hhea + 34);
    this.xHeight = this.view.getInt16(this.tables["OS/2"] + 86);
    this.capHeight = this.view.getInt16(this.tables["OS/2"] + 88);
    this.glyphs = this.characterMap();
  }

  /** Every character and its glyph, from the format 12 or format 4 table. */
  characterMap() {
    const { view } = this;
    const map = new Map();
    const cmap = this.tables.cmap;
    let segments;
    for (let index = 0; index < view.getUint16(cmap + 2); index += 1) {
      const table = cmap + view.getUint32(cmap + 8 + index * 8);
      const format = view.getUint16(table);
      if (format === 12) {
        for (let group = 0; group < view.getUint32(table + 12); group += 1) {
          const at = table + 16 + group * 12;
          const first = view.getUint32(at);
          const last = view.getUint32(at + 4);
          const glyph = view.getUint32(at + 8);
          for (let code = first; code <= last; code += 1) {
            map.set(code, glyph + code - first);
          }
        }
        return map;
      }
      if (format === 4) segments = table;
    }
    const doubled = view.getUint16(segments + 6);
    for (let index = 0; index < doubled; index += 2) {
      const last = view.getUint16(segments + 14 + index);
      const first = view.getUint16(segments + 16 + doubled + index);
      const delta = view.getUint16(segments + 16 + doubled * 2 + index);
      const rangeAt = segments + 16 + doubled * 3 + index;
      const range = view.getUint16(rangeAt);
      for (let code = first; code <= last && code < 0xffff; code += 1) {
        let glyph = code;
        if (range) glyph = view.getUint16(rangeAt + range + (code - first) * 2);
        if (glyph || !range) glyph = (glyph + delta) & 0xffff;
        if (glyph) map.set(code, glyph);
      }
    }
    return map;
  }

  advance(glyph) {
    const index = Math.min(glyph, this.metricCount - 1);
    return this.view.getUint16(this.tables.hmtx + index * 4);
  }

  /** A glyph's contours: lists of points, `on` the curve or controlling it. */
  contours(glyph, depth = 0) {
    const { view } = this;
    const offset = (index) =>
      this.longOffsets
        ? view.getUint32(this.tables.loca + index * 4)
        : view.getUint16(this.tables.loca + index * 2) * 2;
    if (offset(glyph) === offset(glyph + 1) || depth > 5) return [];
    let at = this.tables.glyf + offset(glyph);
    const count = view.getInt16(at);
    at += 10;
    if (count < 0) return this.composite(at, depth);

    const ends = [];
    for (let index = 0; index < count; index += 1, at += 2) {
      ends.push(view.getUint16(at));
    }
    at += 2 + view.getUint16(at);
    const total = ends[ends.length - 1] + 1;
    const flags = [];
    while (flags.length < total) {
      const flag = view.getUint8(at++);
      flags.push(flag);
      if (flag & 8) {
        for (let left = view.getUint8(at++); left > 0; left -= 1) {
          flags.push(flag);
        }
      }
    }
    const axis = (short, same) => {
      let value = 0;
      return flags.map((flag) => {
        if (flag & short) {
          const step = view.getUint8(at++);
          value += flag & same ? step : -step;
        } else if (!(flag & same)) {
          value += view.getInt16(at);
          at += 2;
        }
        return value;
      });
    };
    const xs = axis(2, 16);
    const ys = axis(4, 32);
    let start = 0;
    return ends.map((end) => {
      const contour = [];
      for (let index = start; index <= end; index += 1) {
        contour.push({
          x: xs[index],
          y: ys[index],
          on: (flags[index] & 1) === 1,
        });
      }
      start = end + 1;
      return contour;
    });
  }

  composite(from, depth) {
    const { view } = this;
    const contours = [];
    let at = from;
    let flags;
    do {
      flags = view.getUint16(at);
      const glyph = view.getUint16(at + 2);
      at += 4;
      const words = flags & 1;
      const dx = words ? view.getInt16(at) : view.getInt8(at);
      const dy = words ? view.getInt16(at + 2) : view.getInt8(at + 1);
      at += words ? 4 : 2;
      const fixed = () => {
        const value = view.getInt16(at) / 16384;
        at += 2;
        return value;
      };
      let [a, b, c, d] = [1, 0, 0, 1];
      if (flags & 8) a = d = fixed();
      else if (flags & 64) [a, d] = [fixed(), fixed()];
      else if (flags & 128) [a, b, c, d] = [fixed(), fixed(), fixed(), fixed()];
      for (const contour of this.contours(glyph, depth + 1)) {
        contours.push(contour.map(({ x, y, on }) => ({
          x: a * x + c * y + dx,
          y: b * x + d * y + dy,
          on,
        })));
      }
    } while (flags & 32);
    return contours;
  }
}

/** A contour as an SVG path, y down. */
function pathOf(contour) {
  const middle = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const point = ({ x, y }) => `${x} ${-y}`;
  const first = contour.findIndex((each) => each.on);
  const turned = first < 0
    ? contour
    : [...contour.slice(first), ...contour.slice(0, first)];
  const start = first < 0
    ? middle(contour[contour.length - 1], contour[0])
    : turned[0];
  let path = `M${point(start)}`;
  const rest = first < 0 ? turned : turned.slice(1);
  rest.forEach((each, index) => {
    if (each.on) {
      const before = index === 0 ? start : rest[index - 1];
      if (index === 0 || before.on) path += `L${point(each)}`;
      return;
    }
    const after = rest[index + 1] ?? start;
    const end = after.on || after === start ? after : middle(each, after);
    path += `Q${point(each)} ${point(end)}`;
  });
  return `${path}Z`;
}

/* ── The desk ────────────────────────────────────────────────────────── */

function desk(root) {
  const paper = $("[data-paper]", root);
  const size = $("[data-size]", root);
  const leading = $("[data-leading]", root);
  const show = () => {
    paper.style.fontSize = `${size.value}px`;
    paper.style.lineHeight = String(leading.value / 100);
    $("[data-size-out]", root).textContent = `${size.value} px`;
    $("[data-leading-out]", root).textContent = (leading.value / 100).toFixed(
      2,
    );
    paper.lang = $("[data-language]", root).value;
    paper.classList.toggle("capitals", $("[data-capitals]", root).checked);
    paper.classList.toggle("tabular", $("[data-tabular]", root).checked);
    paper.classList.toggle("on-dark", $("[data-dark]", root).checked);
  };
  root.addEventListener("input", (event) => {
    show();
    if (event.target === paper) complete();
  });
  // Pasted words come in as words, without the look they had elsewhere.
  paper.addEventListener("paste", (event) => {
    event.preventDefault();
    document.execCommand(
      "insertText",
      false,
      event.clipboardData.getData("text/plain"),
    );
  });
  $("[data-samples]", root).addEventListener("click", (event) => {
    const sample = event.target.closest("[data-text]");
    if (!sample) return;
    paper.textContent = sample.dataset.text;
    $("[data-language]", root).value = sample.dataset.lang;
    show();
  });
  if (matchMedia("(max-width: 700px)").matches) size.value = 52;
  show();
}

/* ── The explorer ────────────────────────────────────────────────────── */

const SCRIPTS = {
  all: () => true,
  latin: (text, code) => /\p{Script=Latin}/u.test(text) && code < 0xff00,
  cyrillic: (text) => /\p{Script=Cyrillic}/u.test(text),
  figures: (text, code) => /\p{N}/u.test(text) && code < 0xff00,
  marks: (text, code) =>
    /[\p{P}\p{S}\p{M}\p{Z}\p{Cf}]/u.test(text) && code < 0xff00,
  fullwidth: (_, code) => code >= 0xff00 && code < 0xfff0,
  kana: (_, code) => code >= 0x3040 && code < 0x3100,
  hangul: (text) => /\p{Script=Hangul}/u.test(text),
  han: (text) => /\p{Script=Han}/u.test(text),
};

const textOf = (code) => String.fromCodePoint(code);
const hexOf = (code) => code.toString(16).toUpperCase().padStart(4, "0");

/** What a character with nothing to see is called on its cell. */
const UNSEEN = { 0x20: "space", 0xa0: "nbsp", 0xad: "shy" };
const cellText = (code) =>
  UNSEEN[code] ??
    (/^[\p{Z}\p{Cf}\p{Mn}]$/u.test(textOf(code))
      ? /\p{Mn}/u.test(textOf(code)) ? `◌${textOf(code)}` : hexOf(code)
      : textOf(code));

let whole;
/** The whole font, fetched once: a face for the page and a file to read. */
function complete() {
  whole ??= (async () => {
    const root = $("[data-explorer]");
    let bytes;
    if ("DecompressionStream" in window) {
      const packed = await fetch(root.dataset.font);
      if (!packed.ok) throw new Error(`${packed.status} ${root.dataset.font}`);
      const packedBytes = new Uint8Array(await packed.arrayBuffer());
      // A server that names the encoding has already had it undone.
      bytes = packedBytes[0] === 0x1f && packedBytes[1] === 0x8b
        ? await new Response(
          new Blob([packedBytes]).stream()
            .pipeThrough(new DecompressionStream("gzip")),
        ).arrayBuffer()
        : packedBytes.buffer;
    } else {
      bytes = await (await fetch(root.dataset.ttf)).arrayBuffer();
    }
    const face = new FontFace("Rathaus Complete", bytes);
    await face.load();
    document.fonts.add(face);
    return new Font(bytes);
  })();
  return whole;
}

function element(name, attributes = {}, ...children) {
  const node = name === "svg" || SVG.has(name)
    ? document.createElementNS("http://www.w3.org/2000/svg", name)
    : document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}
const SVG = new Set(["path", "line", "rect", "circle", "text", "g"]);

async function explorer(root) {
  const count = $("[data-count]", root);
  $("[data-tools]", root).hidden = false;
  $("[data-body]", root).hidden = false;
  count.textContent = "Opening the font…";
  let font;
  let data;
  try {
    [font, data] = await Promise.all([
      complete(),
      fetch("rathaus.json").then((response) => response.json()),
    ]);
  } catch (error) {
    count.textContent =
      "The font did not arrive. Reload the page to try again.";
    throw error;
  }
  const every = [...font.glyphs.keys()].filter((code) => code >= 0x20)
    .sort((a, b) => a - b);
  const asked = Object.entries(data.inventories).map((
    [language, { name, characters }],
  ) => ({ language, name, characters: new Set(characters) }));

  const sheet = $("[data-sheet]", root);
  const room = $("[data-room]", root);
  const script = $("[data-script]", root);
  const inventory = $("[data-inventory]", root);
  const find = $("[data-find]", root);
  let shown = every;
  let chosen = 0x52;
  let columns = 1;
  let cell = 56;

  /* The sheet draws only the rows in view: twelve thousand cells would not
   * scroll. */
  const draw = () => {
    const width = room.clientWidth;
    columns = Math.max(4, Math.floor(width / 56));
    cell = width / columns;
    const rows = Math.ceil(shown.length / columns);
    room.style.height = `${rows * cell}px`;
    const first = Math.max(0, Math.floor(sheet.scrollTop / cell) - 2);
    const last = Math.min(
      rows,
      Math.ceil((sheet.scrollTop + sheet.clientHeight) / cell) + 2,
    );
    const cells = [];
    for (
      let index = first * columns;
      index < Math.min(last * columns, shown.length);
      index += 1
    ) {
      const code = shown[index];
      const text = cellText(code);
      const node = element("div", {
        class: `cell${text.length > 2 ? " cell-named" : ""}`,
        role: "option",
        id: `cell-${code}`,
        "aria-selected": String(code === chosen),
        "aria-label": nameOf(code),
        "data-code": code,
        style: `left:${(index % columns) * cell}px;top:${
          Math.floor(index / columns) * cell
        }px;width:${cell}px;height:${cell}px`,
      }, text);
      cells.push(node);
    }
    room.replaceChildren(...cells);
    if (shown.includes(chosen)) {
      sheet.setAttribute("aria-activedescendant", `cell-${chosen}`);
    }
  };

  const nameOf = (code) => {
    const named = data.names[hexOf(code)];
    if (named) return named;
    return code >= 0xac00 && code <= 0xd7a3
      ? `Hangul syllable ${textOf(code)}`
      : `Han character ${textOf(code)}`;
  };

  const inspect = (code) => {
    const text = textOf(code);
    const glyph = font.glyphs.get(code);
    const contours = font.contours(glyph);
    const advance = font.advance(glyph);
    const points = contours.flat();
    const span = (key) =>
      points.length
        ? [
          Math.min(...points.map((point) => point[key])),
          Math.max(...points.map((point) => point[key])),
        ]
        : [0, 0];
    const [left, right] = span("x");
    const [bottom, top] = span("y");

    const drawing = $("[data-drawing]", root);
    const showPoints = $("[data-points]", root).checked;
    const showLines = $("[data-lines]", root).checked;
    const side = Math.max(1300, advance + 340);
    const x = (advance - side) / 2;
    drawing.setAttribute(
      "viewBox",
      `${x} ${-(font.ascent + 20)} ${side} ${font.ascent - font.descent + 40}`,
    );
    drawing.setAttribute("aria-label", `The outline of ${nameOf(code)}`);
    const parts = [];
    if (showLines) {
      for (
        const [height, label] of [
          [font.capHeight, "750 capitals"],
          [font.xHeight, "570 lowercase"],
          [0, "0 baseline"],
          [font.descent, `${font.descent} descender`],
        ]
      ) {
        parts.push(
          element("line", {
            class: height === 0 ? "rule rule-base" : "rule",
            x1: x,
            x2: x + side,
            y1: -height,
            y2: -height,
          }),
          element(
            "text",
            { class: "rule-name", x: x + 12, y: -height - 8 },
            label,
          ),
        );
      }
      for (const edge of [0, advance]) {
        parts.push(element("line", {
          class: "rule rule-side",
          x1: edge,
          x2: edge,
          y1: -font.ascent,
          y2: -font.descent,
        }));
      }
    }
    parts.push(element("path", {
      class: showPoints ? "outline outline-open" : "outline",
      d: contours.map(pathOf).join(""),
    }));
    if (showPoints) {
      for (const contour of contours) {
        contour.forEach((point, index) => {
          if (point.on) return;
          for (const step of [-1, 1]) {
            const near =
              contour[(index + step + contour.length) % contour.length];
            parts.push(element("line", {
              class: "handle",
              x1: point.x,
              y1: -point.y,
              x2: near.x,
              y2: -near.y,
            }));
          }
        });
      }
      for (const { x, y, on } of points) {
        parts.push(
          on
            ? element("rect", {
              class: "node",
              x: x - 7,
              y: -y - 7,
              width: 14,
              height: 14,
            })
            : element("circle", { class: "control", cx: x, cy: -y, r: 7 }),
        );
      }
    }
    drawing.replaceChildren(...parts);

    $("[data-name]", root).textContent = nameOf(code);
    const by = asked.filter(({ characters }) => characters.has(text));
    const facts = [
      ["Code point", `U+${hexOf(code)}`],
      ["In HTML", `&#x${hexOf(code)};`],
      ["Advance", `${advance} of ${font.unitsPerEm} units`],
      [
        "Side bearings",
        points.length
          ? `${Math.round(left)} and ${Math.round(advance - right)}`
          : "none, it is blank",
      ],
      ["Height", `${Math.round(bottom)} to ${Math.round(top)}`],
      [
        "Outline",
        `${contours.length} ${
          contours.length === 1 ? "contour" : "contours"
        }, ${points.length} points`,
      ],
      [
        "Asked for by",
        by.length === asked.length
          ? "every language"
          : by.map(({ name }) => name).join(", ") || "none of the games' texts",
      ],
    ];
    $("[data-facts]", root).replaceChildren(
      ...facts.flatMap(([term, value]) => [
        element("dt", {}, term),
        element("dd", {}, value),
      ]),
    );

    const regions = $("[data-regions]", root);
    regions.hidden = !/\p{Script=Han}/u.test(text);
    regions.replaceChildren(
      ...data.regions.map(({ language, name }) =>
        element(
          "figure",
          {},
          element("span", { lang: language }, text),
          element("figcaption", {}, name),
        )
      ),
    );
    const language = by[0]?.language ?? "en";
    $("[data-ladder]", root).replaceChildren(
      ...[72, 48, 32, 24, 18, 15, 13, 11, 9].map((size) =>
        element("span", {
          style: `font-size:${size}px`,
          lang: language,
          title: `${size} px`,
        }, text)
      ),
    );
    loupe($("[data-loupe]", root), text);
  };

  const choose = (code, { scroll = true, record = true } = {}) => {
    if (!font.glyphs.has(code)) {
      count.textContent = `Rathaus has no ${textOf(code)} (U+${hexOf(code)}).`;
      return;
    }
    chosen = code;
    if (!shown.includes(code)) {
      script.value = "all";
      inventory.value = "";
      filter();
    }
    if (scroll) {
      const row = Math.floor(shown.indexOf(code) / columns) * cell;
      const beyond = Math.max(
        sheet.scrollTop - row,
        row - sheet.scrollTop - sheet.clientHeight,
      );
      // A step keeps the sheet still; a jump lands near its top.
      if (beyond > cell * 3) sheet.scrollTop = row - cell * 4;
      else if (row < sheet.scrollTop) sheet.scrollTop = row;
      else if (row + cell > sheet.scrollTop + sheet.clientHeight) {
        sheet.scrollTop = row + cell - sheet.clientHeight;
      }
    }
    if (record) {
      history.replaceState(null, "", `#u+${hexOf(code).toLowerCase()}`);
    }
    tally();
    draw();
    inspect(code);
  };

  const tally = () => {
    count.textContent = `${shown.length.toLocaleString("en")} characters`;
  };
  const filter = () => {
    const inScript = SCRIPTS[script.value];
    const language = asked.find((each) => each.language === inventory.value);
    shown = every.filter((code) => {
      const text = textOf(code);
      return inScript(text, code) &&
        (!language || language.characters.has(text));
    });
    sheet.scrollTop = 0;
    tally();
    draw();
  };

  const step = (by) => {
    const at = shown.indexOf(chosen);
    const next = shown[Math.min(shown.length - 1, Math.max(0, at + by))];
    if (next !== undefined) choose(next);
  };

  sheet.addEventListener("scroll", () => requestAnimationFrame(draw), {
    passive: true,
  });
  sheet.addEventListener("click", (event) => {
    const node = event.target.closest("[data-code]");
    if (node) choose(Number(node.dataset.code), { scroll: false });
  });
  sheet.addEventListener("keydown", (event) => {
    const page = Math.max(1, Math.floor(sheet.clientHeight / cell) - 1);
    const by = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
      PageUp: -columns * page,
      PageDown: columns * page,
      Home: -Infinity,
      End: Infinity,
    }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    step(by);
  });
  $("[data-previous]", root).addEventListener("click", () => step(-1));
  $("[data-next]", root).addEventListener("click", () => step(1));
  for (const box of ["[data-points]", "[data-lines]"]) {
    $(box, root).addEventListener("change", () => inspect(chosen));
  }
  script.addEventListener("change", filter);
  inventory.addEventListener("change", filter);
  find.addEventListener("input", (event) => {
    if (event.isComposing) return;
    const typed = find.value.trim();
    if (!typed) return tally();
    const code = codeFrom(typed);
    if (code !== undefined) choose(code);
  });
  find.addEventListener("compositionend", () => {
    const code = codeFrom(find.value.trim());
    if (code !== undefined) choose(code);
  });
  addEventListener("hashchange", () => {
    const code = codeFrom(location.hash.slice(1));
    if (code !== undefined) {
      choose(code, { record: false });
      root.scrollIntoView();
    }
  });
  new ResizeObserver(draw).observe(sheet);

  const linked = codeFrom(location.hash.slice(1));
  tally();
  // The sheet takes its height before it can scroll to a linked character.
  draw();
  choose(linked !== undefined && font.glyphs.has(linked) ? linked : chosen, {
    record: false,
  });
}

/** The character meant by `市`, `U+5E02` or `u+5e02`. */
function codeFrom(typed) {
  const hex = /^(?:u\+|0x|&#x)([0-9a-f]{2,6});?$/i.exec(typed);
  if (hex) return Number.parseInt(hex[1], 16);
  if (/^characters$|^poem-/.test(typed)) return undefined;
  const letters = [...typed];
  return letters.length > 0
    ? letters[letters.length - 1].codePointAt(0)
    : undefined;
}

/** A character on whole pixels at the interface's sizes, enlarged. */
function loupe(root, text) {
  const zoom = 8;
  root.replaceChildren(...[10, 12, 14, 16, 20].map((size) => {
    const small = document.createElement("canvas");
    const pen = small.getContext("2d");
    const face = `${size}px "Rathaus", "Rathaus Complete"`;
    pen.font = face;
    small.width = Math.max(1, Math.ceil(pen.measureText(text).width)) + 2;
    small.height = Math.round(size * 1.25);
    pen.font = face;
    pen.fillText(text, 1, Math.round(size * 0.95));
    const large = document.createElement("canvas");
    large.width = small.width * zoom;
    large.height = small.height * zoom;
    const glass = large.getContext("2d");
    glass.imageSmoothingEnabled = false;
    glass.drawImage(small, 0, 0, large.width, large.height);
    large.style.width = `${large.width / 2}px`;
    large.setAttribute("role", "img");
    large.setAttribute("aria-label", `At ${size} pixels, enlarged`);
    large.title = `${size} px`;
    return large;
  }));
}

/* ── The page ────────────────────────────────────────────────────────── */

desk($("[data-desk]"));

const poemTools = $("[data-poem-tools]");
poemTools.hidden = false;
$("[data-poem-capitals]").addEventListener("change", (event) => {
  $(".poems").classList.toggle("capitals", event.target.checked);
});
// One poem at a time, chosen by its language; all of them to proofread.
{
  const links = [...$("[data-poem-index]").children];
  const all = $("[data-poem-all]");
  let open = links.find((link) => link.hash === location.hash) ?? links[0];
  const show = () => {
    for (const link of links) {
      $(link.hash).hidden = !all.checked && link !== open;
      if (link === open && !all.checked) {
        link.setAttribute("aria-current", "true");
      } else link.removeAttribute("aria-current");
    }
  };
  all.addEventListener("change", show);
  for (const link of links) {
    link.addEventListener("click", (event) => {
      if (all.checked) return;
      event.preventDefault();
      history.replaceState(null, "", link.hash);
      open = link;
      show();
    });
  }
  show();
}

{
  const root = $("[data-explorer]");
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    explorer(root);
  };
  // Three megabytes wait until the reader comes near them.
  const watcher = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      watcher.disconnect();
      open();
    }
  }, { rootMargin: "1200px" });
  watcher.observe(root);
  const toCharacter = () => {
    if (/^#u\+/i.test(location.hash)) {
      open();
      root.scrollIntoView();
    }
  };
  addEventListener("hashchange", toCharacter);
  toCharacter();
}
