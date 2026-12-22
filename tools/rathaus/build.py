# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.69.1"]
# ///
"""Build Rathaus Regular from its vector drawings and regional Noto Sans sources."""

import argparse
import json
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen

from curves import latin
from fontTools import subset
from fontTools.otlLib.builder import buildLookup, buildSingleSubstSubtable
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot
from fontTools.varLib.instancer import instantiateVariableFont
from lettering import FONTS, base
from metrics import refine

HERE = Path(__file__).resolve().parent
REV = "f8656d9819bfc7754f09a597410c58825a5efcfc"
SOURCES = {
    "JP": "c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f",
    "SC": "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da",
    "TC": "864727d210d54f2537bbe23b3a839436c3992af72de9322af5270897246bd44f",
    "KR": "194018e6b2b293a7964f037b25c0249ce1418bc9ab3c971060a03aa57861e252",
}
REGIONS = [
    ("ja", "JP", "JAN "),
    ("zh", "SC", "ZHS "),
    ("zh-TW", "TC", "ZHT "),
    ("ko", "KR", "KOR "),
]
X_SCALE = 0.848
SIDE = 11


def source_font(region, characters, directory):
    name = f"NotoSans{region}"
    if directory:
        data = (directory / (name + ".ttf")).read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/google/fonts/{REV}/ofl/{name.lower()}/{name}%5Bwght%5D.ttf"
        with urlopen(url, timeout=90) as response:
            data = response.read()
    if sha256(data).hexdigest() != SOURCES[region]:
        raise ValueError(f"Unexpected {name} source")
    font = TTFont(BytesIO(data), recalcTimestamp=False)
    missing = set(map(ord, characters)) - font.getBestCmap().keys()
    if missing:
        raise ValueError(
            f"Add drawings for {name}: {''.join(map(chr, sorted(missing)))}"
        )
    keep = subset.Subsetter()
    keep.populate(unicodes=map(ord, characters))
    keep.subset(font)
    # Dense ideographs need more air between horizontals than Hangul blocks.
    weight = 780 if region == "KR" else 710
    instantiateVariableFont(font, {"wght": weight}, inplace=True)
    return font


def east_asian(char, font, source, drawings):
    # Hangul uses 920 units in the source, ideographs 1000. Scale each with its ink.
    source_name = source.getBestCmap()[ord(char)]
    advance = round(source["hmtx"][source_name][0] * X_SCALE) + 2 * SIDE
    # Keep Latin baselines and figures even when the keyboard requests a full cell.
    if char.isalnum() and "０" <= char <= "ｚ":
        name = font.getBestCmap()[ord(char) - 0xFEE0]
        glyph = deepcopy(font["glyf"][name])
        glyph.coordinates.translate(((advance - font["hmtx"][name][0]) // 2, 0))
        return glyph, advance
    pen = TTGlyphPen(None)
    glyph = drawings[source_name]
    glyph.draw(TransformPen(pen, (X_SCALE, 0, 0, 0.84, SIDE, 54)))
    result = pen.glyph()
    result.recalcBounds(None)
    # Some calligraphic strokes overhang their source advance (notably 绎).
    if result.xMin < 0 or result.xMax > advance:
        shift = (advance - result.xMax - result.xMin) // 2
        result.coordinates.translate((shift, 0))
    return result, advance


def install(font, char, glyph, advance, tag=""):
    code = ord(char)
    name = f"uni{code:04X}" if code <= 0xFFFF else f"u{code:X}"
    if tag:
        name += "." + tag
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (advance, glyph.xMin)
    font["GDEF"].table.GlyphClassDef.classDefs[name] = 1
    if not tag:
        for table in font["cmap"].tables:
            if code <= 0xFFFF or table.format == 12:
                table.cmap[code] = name
    return name


def regional_forms(font, forms):
    # Insert locl next to the existing localized forms. Keep all inherited lookup indices.
    gsub = font["GSUB"].table
    lookups = gsub.LookupList
    features = gsub.FeatureList
    scripts = gsub.ScriptList
    index = next(
        i for i, f in enumerate(features.FeatureRecord) if f.FeatureTag > "locl"
    )
    for entry in scripts.ScriptRecord:
        script = entry.Script
        for lang in [script.DefaultLangSys, *(r.LangSys for r in script.LangSysRecord)]:
            if lang:
                lang.FeatureIndex = [
                    i + len(forms) if i >= index else i for i in lang.FeatureIndex
                ]
    record = ot.ScriptRecord()
    record.ScriptTag = "hani"
    record.Script = ot.Script()
    record.Script.DefaultLangSys = None
    record.Script.LangSysRecord = []
    for lang, changes in sorted(forms.items()):
        feature = ot.FeatureRecord()
        feature.FeatureTag = "locl"
        feature.Feature = ot.Feature()
        feature.Feature.FeatureParams = None
        feature.Feature.LookupListIndex = [len(lookups.Lookup)]
        feature.Feature.LookupCount = 1
        lookups.Lookup.append(buildLookup([buildSingleSubstSubtable(changes)]))
        features.FeatureRecord.insert(index, feature)
        entry = ot.LangSysRecord()
        entry.LangSysTag = lang
        entry.LangSys = ot.LangSys()
        entry.LangSys.LookupOrder = None
        entry.LangSys.ReqFeatureIndex = 0xFFFF
        entry.LangSys.FeatureIndex = [index]
        entry.LangSys.FeatureCount = 1
        record.Script.LangSysRecord.append(entry)
        index += 1
    record.Script.LangSysCount = len(forms)
    scripts.ScriptRecord.append(record)
    scripts.ScriptRecord.sort(key=lambda r: r.ScriptTag)
    scripts.ScriptCount = len(scripts.ScriptRecord)
    features.FeatureCount = len(features.FeatureRecord)
    lookups.LookupCount = len(lookups.Lookup)


def add_characters(font, inventory, directory):
    core = set(map(chr, font.getBestCmap()))
    required = set("".join(inventory.values()))
    variants = {}
    alternates = {}
    for language, region, tag in REGIONS:
        wanted = set(inventory[language]) - core
        source = source_font(region, wanted, directory)
        drawings = source.getGlyphSet()
        mappings = font.getBestCmap()
        changes = {}
        for char in sorted(wanted):
            glyph, advance = east_asian(char, font, source, drawings)
            default = mappings.get(ord(char))
            if default is None:
                install(font, char, glyph, advance)
                continue
            glyf = font["glyf"]
            outline = glyph.getCoordinates(glyf)
            if glyf[default].getCoordinates(glyf) == outline:
                continue
            # Multiple locales can share a second drawing of one code point.
            names = alternates.setdefault(char, [])
            match = next(
                (n for n in names if glyf[n].getCoordinates(glyf) == outline), None
            )
            if match is None:
                match = install(font, char, glyph, advance, region)
                names.append(match)
            changes[default] = match
        if changes:
            variants[tag] = changes
        print(
            region,
            len(wanted),
            "characters,",
            len(changes),
            "localized forms",
            flush=True,
        )
    regional_forms(font, variants)
    missing = required - set(map(chr, font.getBestCmap()))
    if missing:
        raise ValueError(f"Add drawings for {''.join(sorted(missing))}")
    font["OS/2"].recalcUnicodeRanges(font)
    font["OS/2"].recalcCodePageRanges(font)


def name_font(font, notice):
    names = {
        0: notice,
        1: "Rathaus",
        2: "Regular",
        3: "0.200;Rathaus-Regular",
        4: "Rathaus Regular",
        5: "Version 0.200",
        6: "Rathaus-Regular",
        9: "Soft Type, New Jersey 25 and Rathaus Project Authors, Adobe",
        10: "Based on Jersey 25, New Jersey 25 and the Japanese, Simplified Chinese, Traditional Chinese and Korean editions of Noto Sans.",
        11: "https://github.com/explodi/bureau",
    }
    for key, value in names.items():
        font["name"].setName(value, key, 3, 1, 0x409)
    font["head"].fontRevision = 0.200


def verify(data, inventory):
    font = TTFont(BytesIO(data))
    cm = font.getBestCmap()
    glyf = font["glyf"]
    for name in font.getGlyphOrder():
        drawing = glyf[name]
        if not drawing.numberOfContours:
            continue
        width, bearing = font["hmtx"][name]
        outside = width and (drawing.xMin < 0 or drawing.xMax > width)
        clipped = (
            drawing.yMin < font["hhea"].descent or drawing.yMax > font["hhea"].ascent
        )
        if outside or clipped or bearing != drawing.xMin:
            raise ValueError(f"{name} exceeds its cell or has a stale bearing")
    for code, original in base.getBestCmap().items():
        if code not in cm or font["hmtx"][cm[code]][0] != base["hmtx"][original][0]:
            raise ValueError(f"Check inherited spacing for U+{code:04X}")
    for letter in "ıȷ":
        if glyf[cm[ord(letter)]].yMax != font["OS/2"].sxHeight:
            raise ValueError(f"Check x-height of {letter}")
    if glyf[cm[ord("l")]].coordinates == glyf[cm[ord("I")]].coordinates:
        raise ValueError("Lowercase l needs a distinct foot")
    for code, name in cm.items():
        hangul = 0xAC00 <= code <= 0xD7A3 or 0x3131 <= code <= 0x3163
        if hangul and font["hmtx"][name][0] != 802:
            raise ValueError(f"Check Hangul spacing for {chr(code)}")
    required = set("".join(inventory.values()))
    for c in required:
        if ord(c) not in cm or font.getGlyphID(cm[ord(c)]) == 0:
            raise ValueError(f"Missing U+{ord(c):04X} {c}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--sources",
        type=Path,
        help="Directory of pinned NotoSans{JP,SC,TC,KR}.ttf files",
    )
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    inventory = json.loads((HERE / "characters.json").read_text(encoding="utf-8"))
    font = latin()
    refine(font)
    add_characters(font, inventory, args.sources)
    notice = (FONTS / "Rathaus-OFL.txt").read_text(encoding="utf-8").split("\n\n")[0]
    name_font(font, notice)
    data = BytesIO()
    font.save(data)
    verify(data.getvalue(), inventory)
    output = FONTS / "Rathaus-Regular.ttf"
    if args.check:
        if output.read_bytes() != data.getvalue():
            raise ValueError(f"Rebuild {output}")
    else:
        output.write_bytes(data.getvalue())
    print(len(font.getBestCmap()), "characters,", len(font.getGlyphOrder()), "glyphs")


if __name__ == "__main__":
    main()
