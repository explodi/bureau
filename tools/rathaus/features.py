"""Substitutions, kerning and the attachment of marks, as OpenType features."""

from unicodedata import normalize

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

from marks import BOTTOM, TOP, X_HEIGHT, foot, over, under
from shapes import UNIT

# Beside capitals and figures these move up by so many grid units.
RAISED = {":": 3, "¡": 6, "¿": 6}
NO_BREAK = "\u00a0"
# Where a second mark starts over a first, which leaves it under the ascent.
STACK = X_HEIGHT + 5.9
# Fullwidth marks bring half a cell of white with them. Two in a row need one.
SQUEEZE = 435
CLOSING, OPENING = "」』）】》〉", "「『（【《〈"
# Each region puts its marks at the left of their cells or in the middle.
LEFT = {"": "、。，；", ".KR": "、。，", ".SC": "：！？"}
MIDDLE = {"": "：！？", ".KR": "！？", ".TC": "、。，；"}

# Letters whose right sides, or left sides, are alike share their kerning.
# Accented letters follow their base unless they are named somewhere here.
AFTER = {
    "T": "TТ", "F": "F", "Г": "ГҐ", "P": "PР", "Y": "Y", "У": "У", "V": "VW", "A": "AА",
    "L": "LŁ", "O": "OØDĐQBSRGXОВБЭЮХЗ", "K": "KК", "E": "CEÆŒZСЕ", "H": "HIMNŊJUИЛМНПЧШЫЯІ",
    "Д": "ДЦЩ", "Ь": "ЬЪ", "З": "ФЄ",
    "o": "oøơbpþßceæœsоерсєэюфбвз", "n": "ahmnŋuаяийлмнпчшы", "g": "gqąųįạặ", "i": "iıі",
    "l": "l", "v": "vwyу", "k": "kxкх", "z": "z", "ж": "ж", "д": "дцщ", "ь": "ьъ", "r": "r",
    "f": "f", "t": "t", "г": "гґт",
    ".": ".,…‚„", "’": "’”ʼ'\"", "‘": "‘“", "-": "-‐‑–—", "«": "«‹", "»": "»›", "(": "([{", "/": "/",
    "7": "7", "0": "012345689"
}  # fmt: skip
BEFORE = {
    "T": "TТ", "Y": "Y", "У": "У", "V": "VW", "A": "AÆА", "J": "J", "Ч": "Ч", "Л": "ЛД", "Ъ": "Ъ",
    "O": "OØŒQCGSZXОСХЯЄ", "З": "ЗЭФ",
    "h": "bhþ", "k": "k", "o": "oøơœcdđegqsðосеєэфз", "a": "aæая", "n": "mnŋpruưıврьгґийкмнпцшщыю", "i": "iі",
    "v": "vwyxzухч", "т": "тъ", "ж": "ж", "л": "лд", "t": "t", "f": "f", "j": "j", "б": "б",
    ".": ".,…‚„", ":": ":;", "’": "’”ʼ'\"", "‘": "‘“", "-": "-‐‑–—", "«": "«‹", "»": "»›",
    ")": ")]}", "/": "/", "1": "1", "4": "4", "7": "7", "°": "°",
}  # fmt: skip
# Marks that lean into the neighbour, so that their letter takes no kerning.
LOOSE = "Ľďľť"
KERNING = {
    "T": {
        "T": -15, "A": -45, "O": -25, "J": -60, "Л": -60, "З": -20, "o": -60, "a": -60, "n": -40,
        "i": -20, "v": -45, "т": -25, "ж": -30, "л": -65, "t": -15, "f": -25, "j": -30, "б": -20,
        ".": -90, ":": -30, "-": -60, "«": -45, "»": -30, "/": -45,
    },
    "F": {"A": -45, "O": -15, "J": -60, "o": -25, "a": -35, "n": -15, "v": -15, ".": -90, "/": -30},
    "Г": {
        "A": -40, "O": -25, "Л": -55, "o": -35, "a": -40, "n": -35, "i": -20, "v": -40,
        "т": -20, "ж": -25, "л": -60, "б": -15, ".": -100, ":": -35, "-": -55, "«": -45, "»": -35,
        "/": -40,
    },
    "P": {
        "T": -20, "A": -30, "J": -40, "Л": -35, "o": -15, "a": -20, "л": -40, ".": -105, "-": -15,
        "/": -30,
    },
    "Y": {
        "A": -35, "O": -20, "J": -55, "o": -30, "a": -35, "n": -20, "v": -15, "j": -30, ".": -90,
        ":": -20, "-": -40, "«": -40, "»": -20, "/": -35,
    },
    "У": {
        "A": -30, "O": -15, "Л": -40, "o": -25, "a": -30, "n": -15, "v": -15, "л": -35, ".": -90,
        ":": -20, "-": -30, "«": -30, "»": -15, "/": -30,
    },
    "V": {
        "T": -15, "A": -25, "O": -20, "J": -30, "Л": -30, "a": -20, "o": -15, ".": -75, "-": -15,
        "«": -15, "/": -30,
    },
    "A": {
        "T": -45, "Y": -30, "У": -25, "V": -25, "O": -15, "Ч": -30, "Ъ": -20, "v": -15, "т": -15,
        "’": -50, "‘": -50,
    },
    "L": {
        "T": -90, "Y": -80, "V": -55, "O": -25, "v": -45, "t": -30, "o": -15, "a": -15, "’": -90,
        "‘": -90, "-": -40, "«": -20,
    },
    "O": {
        "T": -25, "Y": -20, "V": -20, "A": -15, "O": -15, "Л": -15, "J": -15, "Ч": -20, "т": -15,
        ".": -15, "/": -15,
    },
    "K": {"T": -25, "V": -20, "O": -25, "o": -20, "a": -15, "v": -25, "т": -20, "-": -35, "«": -20},
    "E": {"T": -20, "Y": -15, "V": -25, "A": -20, "O": -20, "Ч": -20, "v": -20, "т": -15},
    "H": {"T": -20, "J": -15, "Ч": -20},
    "Д": {
        "T": -60, "Ч": -50, "Ъ": -40, "O": -15, "V": -25, "т": -35, "v": -20, "’": -60, "‘": -60,
    },
    "Ь": {"T": -60, "Ч": -45, "Ъ": -45, "т": -30, "’": -60, "‘": -60},
    "З": {"T": -20},
    "o": {
        "T": -50, "Y": -25, "V": -20, "v": -15, "j": -30, "’": -25, "‘": -20, ")": -20,
        "/": -15,
    },
    "n": {"T": -40, "Y": -20, "v": -15, "j": -30, "т": -15, "’": -25, "‘": -20, ")": -15},
    "g": {"v": -15, "т": -15, "’": -25, "‘": -20},
    "i": {"v": -15, "j": -30, "т": -15, "i": -15, "’": -20},
    "l": {"v": -15, "f": -20, "’": -50, "‘": -50},
    "v": {
        "T": -45, "v": -35, "j": -30, "т": -15, "o": -20, "a": -25, "n": -15, "i": -15, "л": -35,
        "f": -15, "h": -15, "k": -15, "ж": -20, ".": -60, "/": -30, ")": -25, "-": -15,
    },
    "k": {
        "T": -50, "v": -35, "j": -35, "т": -20, "o": -30, "a": -30, "n": -20, "i": -20, "л": -20,
        "f": -15, "h": -20, "k": -20, "t": -15, "-": -30, "«": -25, ")": -25, "’": -20,
        "‘": -20,
    },
    "z": {
        "T": -45, "v": -30, "j": -30, "o": -20, "a": -20, "n": -15, "i": -15, "h": -15, "k": -15,
        "-": -15, ")": -20,
    },
    "ж": {"v": -20, "т": -15},
    "д": {"т": -45, "v": -25, "’": -55, "‘": -55},
    "ь": {"т": -50, "v": -25, "’": -55, "‘": -55},
    "r": {
        "o": -20, "a": -20, "v": -25, "i": -15, "k": -15, "j": -15, ".": -90, "-": -35, "«": -25, "/": -20,
    },
    "f": {"j": -20, ".": -60, "/": -20},
    "t": {"v": -15, "j": -20, "’": -15},
    "г": {"v": -15, "л": -40, ".": -85, "-": -45, "«": -25, "/": -25},
    ".": {
        "T": -90, "Y": -85, "V": -80, "O": -15, "Ч": -50, "v": -35, "т": -40, "t": -20, "1": -45,
        "7": -55, "’": -80, "‘": -80,
    },
    "’": {"A": -50, "Л": -50, "J": -60, "o": -35, "a": -30, "л": -45, "4": -40, ".": -80},
    "‘": {"A": -50, "Л": -50, "J": -60, "o": -30, "a": -30, "л": -45, "4": -40},
    "-": {
        "T": -60, "Y": -40, "У": -20, "V": -15, "J": -45, "Ч": -30, "Л": -20, "л": -20, "v": -15,
        "т": -40, "1": -20, "7": -40,
    },
    "«": {"T": -30, "Y": -20, "Ч": -15},
    "»": {"T": -45, "Y": -40, "V": -15, "Ч": -25},
    "(": {"o": -25, "a": -25, "n": -15, "v": -20, "л": -15, "4": -20, "J": -20},
    "/": {
        "A": -45, "Л": -45, "J": -50, "O": -20, "o": -35, "a": -35, "n": -20, "v": -15, "л": -45,
        "4": -45, "/": -60,
    },
    "7": {"4": -30, ".": -70, ":": -15, "-": -40, "/": -45},
    "0": {"°": -25, "/": -15},
}  # fmt: skip
# The marks of these reach both edges of the cell. Її, one of the commonest words
# in Ukrainian, needs room for four dots, so they keep out of the classes above.
WIDE = "їЇïÏîÎ"
PAIRS = [
    (WIDE, WIDE, 55), ("іi", WIDE, 30), (WIDE, "іi", 30), ("гґтfFГҐ", WIDE, 30), ("đĐ", WIDE + "bhkl", 30),
    ("ʼ’", "їЇ", 30), ("їЇ", "ʼ’”", 15), ("ïî", "lł", 20), ("FfđĐ", "í", 20), ("T", "í", -5),
    ("rŕř", "ı", -15), ("°", "CС", -20), ("“‘", ".,", -80),
]  # fmt: skip


def classes(groups, drawings, name, skip=""):
    """Complete each group with the accented letters of its members."""
    named = {char: key for key, chars in groups.items() for char in chars}
    result = {key: [] for key in groups}
    for char in sorted(drawings):
        if len(char) == 1 and char not in skip:
            key = named.get(char) or named.get(normalize("NFD", char)[0])
            if key:
                result[key].append(name(char))
    return result


def kerning(name, drawings, known):
    after = classes(AFTER, drawings, name, skip=LOOSE + WIDE)
    before = classes(BEFORE, drawings, name, skip=WIDE)
    for groups in (after, before):
        groups[":"] = [*groups.get(":", []), "colon.case"]
    before["j"].append("j.acute")
    before["J"].append("J.acute")
    lines, left, right = [], {}, {}
    for refs, side, groups in ((left, "L", after), (right, "R", before)):
        for i, (key, names) in enumerate(groups.items()):
            refs[key] = f"@{side}{i}"
            lines.append(f"@{side}{i} = [{' '.join(names)}];")
    # An accent of its own between two letters does not change their distance.
    lines += ["feature kern {", "lookupflag IgnoreMarks;"]
    for a, b, v in PAIRS:
        a, b = (" ".join(map(name, chars)) for chars in (a, b))
        lines.append(f"enum pos [{a}] [{b}] {v};")
    lines.extend(squeezing(name, known))
    for a, row in KERNING.items():
        lines.extend(f"pos {left[a]} {right[b]} {v};" for b, v in row.items())
    return "\n".join([*lines, "} kern;"])


def squeezing(name, known):
    """Pairs of fullwidth marks, whose empty halves add up to a hole."""

    def glyphs(forms):
        named = [name(c) + region for region, chars in forms.items() for c in chars]
        return [n for n in named if n in known]

    middle, closing, opening = (
        glyphs(MIDDLE),
        glyphs({"": CLOSING}),
        glyphs({"": OPENING}),
    )
    # The question mark is wide and brings less white than the others.
    question = glyphs({".SC": "？"})
    left = [n for n in glyphs(LEFT) if n not in question]
    stops = glyphs({".TC": "、。，；"})
    pairs = [
        (closing + left, opening, SQUEEZE),
        (closing + left, [*closing, "quotedblright"], SQUEEZE),
        (closing, left + middle, SQUEEZE),
        (closing + left, ["quotedblleft"], 200),
        (question, [*opening, *closing, "quotedblright"], 340),
        (closing, question, 340),
        (question, ["quotedblleft"], 100),
        (["quotedblright"], opening, 200),
        (opening, opening, SQUEEZE),
        (middle, opening, 290),
        (stops, closing, 180),
    ]
    return [
        f"enum pos [{' '.join(a)}] [{' '.join(b)}] {-v};"
        for a, b, v in pairs
        if a and b
    ]


def attachment(name, drawings):
    """Marks are drawn for a lowercase letter, and a tall one lifts them."""
    lines = [f"markClass {name(m)} <anchor 0 {X_HEIGHT * UNIT}> @OVER;" for m in TOP]
    for mark in BOTTOM:
        group = "OGONEK" if mark == "\u0328" else "UNDER"
        lines.append(f"markClass {name(mark)} <anchor 0 0> @{group};")
    lines.append("feature mkmk {")
    lines += [
        f"pos mark {name(m)} <anchor 0 {round(STACK * UNIT)}> mark @OVER;" for m in TOP
    ]
    lines.append("} mkmk;")
    lines.append("feature mark {")
    for char, (_, shape) in sorted(drawings.items()):
        if len(char) > 1 or not char.isalpha():
            continue
        x, y = over(char, shape)
        low, tail = under(char, shape), foot(char, shape)
        lines.append(
            f"pos base {name(char)}"
            f" <anchor {round(x * UNIT)} {y * UNIT}> mark @OVER"
            f" <anchor {round(low * UNIT)} 0> mark @UNDER"
            f" <anchor {round(tail * UNIT)} 0> mark @OGONEK;"
        )
    return "\n".join([*lines, "} mark;"])


def substitution(name, drawings, regional):
    figures = [name(c) for c in "0123456789"]
    columns = [n + ".tf" for n in figures]
    capitals = " ".join(
        name(c) for c in sorted(drawings) if len(c) == 1 and c.isupper()
    )
    raised = [name(c) for c in RAISED]
    lines = [
        f"@FIGURE = [{' '.join(figures)}];",
        f"@COLUMN = [{' '.join(columns)}];",
        f"@CAPITAL = [{capitals}];",
        f"@PLAIN = [{' '.join(raised)}];",
        f"@RAISED = [{' '.join(n + '.case' for n in raised)}];",
        "lookup dotless {",
        *(f"sub {name(a)} by {name(b)};" for a, b in ("iı", "іı", "jȷ")),
        "} dotless;",
        "lookup raise { sub @PLAIN by @RAISED; } raise;",
        "feature ccmp {",
        "lookupflag UseMarkFilteringSet @OVER;",
        f"sub [i j {name('і')}]' lookup dotless @OVER;",
        "lookupflag 0;",
        # Two dashes are one long one in Chinese and Japanese, without a seam.
        "sub emdash emdash by emdash_emdash;",
        "} ccmp;",
        *(
            f"lookup {language} {{"
            + "".join(f"sub {a} by {b};" for a, b in sorted(forms.items()))
            + f"}} {language};"
            for language, forms in sorted(regional.items())
        ),
        "feature locl {",
        "script latn;",
        "language NLD; sub iacute j' by j.acute;",
        # The J may bring an accent of its own.
        "ignore sub Iacute J' acutecomb; sub Iacute J' by J.acute;",
        "language ROM;",
        "lookup comma {",
        *(f"sub {name(a)} by {name(b)};" for a, b in ("ŞȘ", "şș", "ŢȚ", "ţț")),
        "} comma;",
        "language MOL; lookup comma;",
        "language CAT; sub [l L] periodcentered' [l L] by periodcentered.ela;",
    ]
    # Punctuation between a foreign word and Han text is shaped with the word.
    for script in ("DFLT", "latn", "cyrl"):
        lines.append(f"script {script};")
        lines.extend(f"language {x}; lookup {x};" for x in sorted(regional))
    lines += [
        "} locl;",
        "feature ordn {",
        "sub [@FIGURE @COLUMN period] [A a]' by ordfeminine;",
        "sub [@FIGURE @COLUMN period] [O o]' by ordmasculine;",
        "} ordn;",
        "feature tnum { sub @FIGURE by @COLUMN; } tnum;",
        "feature pnum { sub @COLUMN by @FIGURE; } pnum;",
        "feature case { lookup raise; } case;",
        # Required, since Korean text turns the ordinary contextual forms off.
        "feature rclt {",
        "sub [@FIGURE @COLUMN] colon' lookup raise [@FIGURE @COLUMN];",
        # ¡GOL!, ¡A JUGAR!, ¡¿QUÉ?! and ¡¿Y TÚ?!, but not ¡A jugar!
        *(
            f"sub [exclamdown questiondown]' lookup raise"
            f" {inverted} {word} @CAPITAL @CAPITAL;"
            for inverted in ("", "[exclamdown questiondown]")
            for word in ("", f"@CAPITAL [space {name(NO_BREAK)}]")
        ),
        "} rclt;",
    ]
    return "\n".join(lines)


def install(font, name, drawings, regional=None):
    """Compile every feature into the font. Regional maps an OpenType language
    to its own glyphs, by the glyph they replace."""
    regional = regional or {}
    systems = [f"DFLT {x}" for x in ("dflt", *sorted(regional))]
    systems += [f"latn {x}" for x in ("dflt", "NLD", "ROM", "MOL", "CAT")]
    systems += [f"latn {x}" for x in sorted(regional)]
    systems += [f"cyrl {x}" for x in ("dflt", *sorted(regional))]
    font.getReverseGlyphMap(rebuild=True)
    code = [f"languagesystem {s};" for s in systems]
    # Marks first: the substitutions refer to their classes.
    code.append(attachment(name, drawings))
    code.append(substitution(name, drawings, regional))
    code.append(kerning(name, drawings, set(font.getGlyphOrder())))
    addOpenTypeFeaturesFromString(font, "\n".join(code))
