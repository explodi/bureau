/**
 * Colours for the code on the website: TSX, C++, CMake and shell, each read
 * by one regular expression whose named groups say what a run is. A run the
 * expression does not name stays plain.
 */
import { escape, type Html, raw } from "./html.ts";

const TS_KEYWORDS = [
  "as",
  "async",
  "await",
  "break",
  "case",
  "catch",
  "const",
  "continue",
  "default",
  "else",
  "export",
  "extends",
  "false",
  "for",
  "from",
  "function",
  "if",
  "import",
  "in",
  "interface",
  "let",
  "new",
  "null",
  "of",
  "return",
  "satisfies",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "type",
  "typeof",
  "undefined",
  "while",
];

const CPP_KEYWORDS = [
  "auto",
  "bool",
  "break",
  "case",
  "class",
  "const",
  "constexpr",
  "continue",
  "double",
  "else",
  "false",
  "float",
  "for",
  "if",
  "int",
  "namespace",
  "nullptr",
  "return",
  "size_t",
  "static",
  "struct",
  "switch",
  "true",
  "using",
  "void",
  "while",
];

const SHELL_KEYWORDS = [
  "cd",
  "cmake",
  "cp",
  "curl",
  "deno",
  "git",
  "mkdir",
  "tar",
];

const CMAKE_KEYWORDS = [
  "add_subdirectory",
  "target_link_libraries",
  "set_target_properties",
  "set",
  "set_property",
  "bureau_hermes_by_sdk",
];

function words(list: string[]): string {
  return `\\b(?:${list.join("|")})\\b`;
}

const STRING = String
  .raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60`;

const GRAMMARS: Record<string, RegExp> = {
  tsx: new RegExp(
    [
      String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)`,
      `(?<string>${STRING})`,
      String.raw`(?<tag>(?<=<\/?)[A-Za-z][\w.]*)`,
      String.raw`(?<attribute>\b[a-zA-Z][\w-]*(?==[{"]))`,
      `(?<keyword>${words(TS_KEYWORDS)})`,
      String.raw`(?<number>\b\d[\d_.]*\b)`,
      String.raw`(?<type>\b[A-Z][A-Za-z0-9]*\b)`,
    ].join("|"),
    "g",
  ),
  cpp: new RegExp(
    [
      String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)`,
      String.raw`(?<preprocessor>^[ \t]*#\w+[^\n]*)`,
      `(?<string>${STRING})`,
      `(?<keyword>${words(CPP_KEYWORDS)})`,
      String.raw`(?<number>\b\d[\d_.]*f?\b)`,
      String
        .raw`(?<type>\b(?:bureau|std|facebook|jsi)\b|\b[A-Z][A-Za-z0-9]*\b)`,
    ].join("|"),
    "gm",
  ),
  sh: new RegExp(
    [
      String.raw`(?<comment>#[^\n]*)`,
      `(?<string>${STRING})`,
      String.raw`(?<keyword>(?<=^|\|\s*|&&\s*)(?:${
        SHELL_KEYWORDS.join("|")
      })\b)`,
      String.raw`(?<attribute>(?<=\s)--?[a-zA-Z][\w-]*)`,
    ].join("|"),
    "gm",
  ),
  cmake: new RegExp(
    [
      String.raw`(?<comment>#[^\n]*)`,
      `(?<string>${STRING})`,
      `(?<keyword>${words(CMAKE_KEYWORDS)})`,
      String.raw`(?<type>\b[A-Z][A-Z_]{2,}\b|\$\{[^}]*\})`,
    ].join("|"),
    "g",
  ),
};

const ALIASES: Record<string, string> = {
  ts: "tsx",
  typescript: "tsx",
  jsx: "tsx",
  js: "tsx",
  "c++": "cpp",
  cc: "cpp",
  h: "cpp",
  objcpp: "cpp",
  shell: "sh",
  bash: "sh",
  zsh: "sh",
};

/** The code's runs, each in a span named for what it is. */
export function highlight(code: string, language: string): Html {
  const grammar = GRAMMARS[ALIASES[language] ?? language];
  if (!grammar) return raw(escape(code));
  let out = "";
  let at = 0;
  for (const match of code.matchAll(grammar)) {
    const kind = Object.entries(match.groups ?? {}).find(([, value]) =>
      value !== undefined
    )?.[0];
    if (!kind || match[0] === "") continue;
    out += escape(code.slice(at, match.index));
    out += `<span class="hl-${kind}">${escape(match[0])}</span>`;
    at = match.index! + match[0].length;
  }
  out += escape(code.slice(at));
  return raw(out);
}
