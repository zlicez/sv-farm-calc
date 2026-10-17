#!/usr/bin/env python3
"""Convert the supplied Stardew Valley BMFont pixels into a local WOFF2.

Run from the repository root:
    python scripts/build-game-font.py --source-dir .qa/font-source

Requires Pillow, fontTools and brotli. A local .qa/font-runtime installation
is used when available. Input files remain external source material; this
script does not download fonts or create replacement letter designs.

The supplied Esperanto BMFont repacks the game's Russian BasicSmaller4Ext
bitmap and adds twelve Esperanto glyphs. Those additions are excluded. All
other glyph pixels, offsets, advances and the 12/15-pixel baseline are retained.
"""

from __future__ import annotations

import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import sys
import unicodedata
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
LOCAL_RUNTIME = ROOT / ".qa" / "font-runtime"
if LOCAL_RUNTIME.is_dir():
    sys.path.insert(0, str(LOCAL_RUNTIME))

from PIL import Image
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_a_s_p import table__g_a_s_p


PIXEL_UNITS = 64
ALPHA_THRESHOLD = 128
EXCLUDED_ADDITIONS = {
    0x0108, 0x0109, 0x011C, 0x011D, 0x0124, 0x0125,
    0x0134, 0x0135, 0x015C, 0x015D, 0x016C, 0x016D,
}
Point = tuple[int, int]
Edge = tuple[Point, Point]


def glyph_name(codepoint: int) -> str:
    return ".notdef" if codepoint < 0 else f"uni{codepoint:04X}"


def simplify(contour: list[Point]) -> list[Point]:
    """Keep only corners; every surviving edge follows a source-pixel edge."""
    corners = []
    for index, point in enumerate(contour):
        previous = contour[index - 1]
        following = contour[(index + 1) % len(contour)]
        if ((point[0] - previous[0]) * (following[1] - point[1])
                != (point[1] - previous[1]) * (following[0] - point[0])):
            corners.append(point)
    return corners


def pixel_contours(pixels: set[Point]) -> list[list[Point]]:
    """Trace the exact union of opaque pixels, including counters and holes.

    Clockwise boundary edges keep filled pixels on their right. At a diagonal
    touch, take the right turn so separate pixel regions retain separate paths.
    Adjacent pixels therefore never introduce overlapping rectangle edges.
    """
    edges: set[Edge] = set()
    for x, y in pixels:
        if (x, y + 1) not in pixels:
            edges.add(((x, y + 1), (x + 1, y + 1)))
        if (x + 1, y) not in pixels:
            edges.add(((x + 1, y + 1), (x + 1, y)))
        if (x, y - 1) not in pixels:
            edges.add(((x + 1, y), (x, y)))
        if (x - 1, y) not in pixels:
            edges.add(((x, y), (x, y + 1)))

    outgoing: dict[Point, set[Point]] = defaultdict(set)
    for start, end in edges:
        outgoing[start].add(end)
    directions = {(1, 0): 0, (0, -1): 1, (-1, 0): 2, (0, 1): 3}
    turn_order = {1: 0, 0: 1, 3: 2, 2: 3}
    contours = []

    while edges:
        start, end = min(edges)
        origin = start
        contour = [start]
        while True:
            edges.remove((start, end))
            outgoing[start].remove(end)
            if end == origin:
                break
            contour.append(end)
            incoming = directions[(end[0] - start[0], end[1] - start[1])]
            candidates = outgoing[end]
            if not candidates:
                raise ValueError("Source pixels produced an open contour")

            def turn_priority(candidate: Point) -> int:
                direction = directions[(candidate[0] - end[0], candidate[1] - end[1])]
                return turn_order[(direction - incoming) % 4]

            following = min(candidates, key=turn_priority)
            start, end = end, following
        contours.append(simplify(contour))
    return contours


def contains_pixel(contours: list[list[Point]], x: float, y: float) -> bool:
    """Sample outline interiors to verify that conversion preserves every pixel."""
    winding = 0
    for contour in contours:
        for index, start in enumerate(contour):
            end = contour[(index + 1) % len(contour)]
            if start[0] <= x:
                continue
            if start[0] == end[0]:
                if start[1] <= y < end[1]:
                    winding += 1
                elif end[1] <= y < start[1]:
                    winding -= 1
    return winding != 0


def source_pixels(alpha: Image.Image, char: dict[str, int], base: int) -> set[Point]:
    pixels = set()
    for y in range(char["height"]):
        for x in range(char["width"]):
            if alpha.getpixel((char["x"] + x, char["y"] + y)) >= ALPHA_THRESHOLD:
                pixels.add((char["xoffset"] + x, base - char["yoffset"] - y - 1))
    return pixels


def build(source_dir: Path, output: Path) -> dict:
    descriptor = source_dir / "Esperanto.fnt"
    atlas_path = source_dir / "Esperanto_0.png"
    source = ET.parse(descriptor).getroot()
    info, common = source.find("info"), source.find("common")
    if info is None or common is None:
        raise ValueError("BMFont info/common metrics are missing")
    size = abs(int(info.attrib["size"]))
    base = int(common.attrib["base"])
    line_height = int(common.attrib["lineHeight"])
    if size != 15 or base != 12 or line_height != 15:
        raise ValueError("Expected the source game's 15px font and 12px baseline")
    if source.findall("kernings/kerning"):
        raise ValueError("Unexpected source kerning; conversion needs explicit kerning support")

    atlas = Image.open(atlas_path).convert("RGBA")
    alpha = atlas.getchannel("A")
    if alpha.getextrema() != (0, 255):
        raise ValueError("Expected transparent background and opaque foreground pixels")
    if {value for value, count in enumerate(alpha.histogram()) if count} != {0, 255}:
        raise ValueError("Source contains antialiasing; exact binary-pixel conversion is required")

    all_chars = [{key: int(value) for key, value in char.attrib.items()}
                 for char in source.findall("chars/char")]
    source_ids = {char["id"] for char in all_chars}
    if len(source_ids) != len(all_chars):
        raise ValueError("The source has duplicate character IDs")
    if not EXCLUDED_ADDITIONS <= source_ids:
        raise ValueError("The supplied Esperanto source does not match the expected additions")
    chars = sorted((char for char in all_chars if char["id"] not in EXCLUDED_ADDITIONS),
                   key=lambda char: char["id"])
    if chars[0]["id"] != -1:
        raise ValueError("The source missing-glyph entry is absent")

    glyphs, metrics, originals = {}, {}, {}
    for char in chars:
        codepoint = char["id"]
        if char["page"] != 0:
            raise ValueError("Unexpected additional BMFont page")
        if char["x"] + char["width"] > atlas.width or char["y"] + char["height"] > atlas.height:
            raise ValueError(f"Glyph {codepoint} extends outside its atlas")
        pixels = source_pixels(alpha, char, base)
        contours = pixel_contours(pixels)
        for x in range(char["xoffset"] - 1, char["xoffset"] + char["width"] + 1):
            for y in range(base - char["yoffset"] - char["height"] - 1,
                           base - char["yoffset"] + 1):
                if contains_pixel(contours, x + 0.5, y + 0.5) != ((x, y) in pixels):
                    raise ValueError(f"Outline differs from source pixels for U+{codepoint:04X}")
        pen = TTGlyphPen(None)
        for contour in contours:
            pen.moveTo(tuple(value * PIXEL_UNITS for value in contour[0]))
            for point in contour[1:]:
                pen.lineTo(tuple(value * PIXEL_UNITS for value in point))
            pen.closePath()
        name = glyph_name(codepoint)
        glyphs[name] = pen.glyph()
        left_bearing = min((x for x, _ in pixels), default=char["xoffset"])
        metrics[name] = (char["xadvance"] * PIXEL_UNITS, left_bearing * PIXEL_UNITS)
        originals[name] = (char, pixels)

    cmap = {char["id"]: glyph_name(char["id"]) for char in chars if char["id"] >= 0}
    required = set(range(0x20, 0x7F)) | set(range(0x400, 0x500))
    if not required <= cmap.keys():
        raise ValueError("Source lacks required ASCII/Cyrillic characters")

    units_per_em = size * PIXEL_UNITS
    ascent, descent = base * PIXEL_UNITS, (base - line_height) * PIXEL_UNITS
    builder = FontBuilder(units_per_em, isTTF=True)
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics(metrics)
    builder.setupHorizontalHeader(ascent=ascent, descent=descent, lineGap=0)
    source_hash = hashlib.sha256(descriptor.read_bytes() + atlas_path.read_bytes()).hexdigest()
    builder.setupNameTable({
        "familyName": "Stardew Valley Game",
        "styleName": "Regular",
        "uniqueFontIdentifier": f"StardewValleyGame-PixelConversion-{source_hash[:16]}",
        "fullName": "Stardew Valley Game Regular",
        "psName": "StardewValleyGame-Regular",
        "version": "Version 1.000",
        "copyright": "Bitmap glyphs from Stardew Valley, ConcernedApe.",
        "description": (
            "Pixel-outline conversion of the Russian BasicSmaller4Ext 15px BMFont. "
            "Source: Jolesh's 2025 Esperanto atlas repack; its twelve added glyphs "
            "are excluded. Original source pixels, offsets and advances retained. "
            "This webfont is a conversion, not an untouched game font file."
        ),
    })
    builder.setupOS2(
        version=4,
        sTypoAscender=ascent, sTypoDescender=descent, sTypoLineGap=0,
        usWinAscent=ascent, usWinDescent=-descent,
        sxHeight=6 * PIXEL_UNITS, sCapHeight=10 * PIXEL_UNITS,
        fsSelection=0x00C0,
    )
    builder.setupPost()
    builder.setupMaxp()
    # Request grayscale rendering without grid fitting; source outlines stay exact.
    gasp = table__g_a_s_p()
    gasp.gaspRange = {65535: 2}
    builder.font["gasp"] = gasp
    builder.font["head"].created = 2082844800
    builder.font["head"].modified = 2082844800
    builder.font.recalcTimestamp = False
    builder.font.flavor = "woff2"
    output.parent.mkdir(parents=True, exist_ok=True)
    builder.font.save(output)

    compiled = TTFont(output)
    if compiled.getBestCmap() != cmap:
        raise ValueError("Compiled webfont character map differs from the source")
    if EXCLUDED_ADDITIONS & compiled.getBestCmap().keys():
        raise ValueError("Excluded Esperanto additions leaked into the font")
    zero_advance_marks = []
    for name, (char, pixels) in originals.items():
        glyph = compiled["glyf"][name]
        expected_advance, expected_bearing = metrics[name]
        if compiled["hmtx"][name] != (expected_advance, expected_bearing):
            raise ValueError(f"Compiled spacing differs for {name}")
        if char["id"] >= 0 and expected_advance <= 0:
            if not unicodedata.category(chr(char["id"])).startswith("M"):
                raise ValueError(f"Unexpected nonpositive advance for {name}")
            zero_advance_marks.append(f"U+{char['id']:04X}")
        if pixels:
            expected_bounds = (
                min(x for x, _ in pixels) * PIXEL_UNITS,
                min(y for _, y in pixels) * PIXEL_UNITS,
                (max(x for x, _ in pixels) + 1) * PIXEL_UNITS,
                (max(y for _, y in pixels) + 1) * PIXEL_UNITS,
            )
            if (glyph.xMin, glyph.yMin, glyph.xMax, glyph.yMax) != expected_bounds:
                raise ValueError(f"Compiled bounds differ for {name}")
            if any(coordinate % PIXEL_UNITS for point in glyph.coordinates for coordinate in point):
                raise ValueError(f"A contour left the source pixel grid for {name}")
        elif glyph.numberOfContours != 0:
            raise ValueError(f"Blank source glyph gained an outline: {name}")
    if compiled["glyf"][cmap[0x20]].numberOfContours != 0:
        raise ValueError("The space character must remain blank")
    if not 1024 <= output.stat().st_size <= 100000:
        raise ValueError("Unexpected WOFF2 size")
    return {
        "output": str(output.relative_to(ROOT)) if output.is_relative_to(ROOT) else str(output),
        "bytes": output.stat().st_size,
        "mapped_characters": len(cmap),
        "glyphs_including_notdef": len(glyphs),
        "ascii": "U+0020-U+007E",
        "cyrillic": "U+0400-U+04FF, including U+0401/U+0451 (Yo)",
        "excluded_esperanto_additions": len(EXCLUDED_ADDITIONS),
        "source_pixel_grid_verified": True,
        "units_per_em": units_per_em,
        "ascent": ascent,
        "descent": descent,
        "source_pixel_units": PIXEL_UNITS,
        "preserved_zero_advance_combining_marks": zero_advance_marks,
        "source_sha256": source_hash,
        "woff2_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=ROOT / ".qa" / "font-source")
    parser.add_argument("--output", type=Path,
                        default=ROOT / "public/assets/stardew/fonts/stardew-valley.woff2")
    args = parser.parse_args()
    print(json.dumps(build(args.source_dir.resolve(), args.output.resolve()), indent=2))


if __name__ == "__main__":
    main()
