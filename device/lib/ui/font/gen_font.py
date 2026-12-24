#!/usr/bin/env python3
# Render the UI fonts into small glyph atlases (.tgf) the goggles read with no
# font engine. Run after changing sizes or glyphs; the outputs are committed:
#   python3 device/lib/ui/font/gen_font.py
# Needs Pillow. Fonts: Atkinson Hyperlegible and Atkinson Hyperlegible Mono (SIL OFL 1.1, see OFL.txt).
# CJK glyphs come from Noto Sans SC (SIL OFL 1.1, https://fonts.google.com/noto/specimen/Noto+Sans+SC),
# whose subset is read from device/runtime/common/tgc_i18n.txt. Point TG_CJK_FONT at a Noto Sans SC
# (variable or static) font file when it is not installed in a well-known place.
#
# .tgf (TGF2), little-endian:
#   "TGF2", u16 size_px, u16 line_h, u16 ascent, u16 count, u32 raw_len, u8 bits, u8 pad[3]
#   count x { u16 codepoint, u8 w, u8 h, i8 xoff, i8 yoff, u8 advance }
#   zlib stream of quantized coverage: bits=1 is one pixel/byte bit, bits=2 is two bits/pixel
#   (per glyph padded to a byte). Glyph data is in table order, so offsets are implicit and
#   raw_len is the packed byte count. TGF1 (the old 20-byte table with offsets) is still read.
# xoff/yoff place the glyph box relative to the pen position at the top of the line.
import os
import struct
import sys
import zlib
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
# face -> (file, variable-font instance or None)
FACES = {"regular": ("AtkinsonHyperlegible-Regular.ttf", None), "bold": ("AtkinsonHyperlegible-Bold.ttf", None),
         "mono": ("AtkinsonHyperlegibleMono.ttf", b"Regular")}
# name -> (face, size in px, bits per pixel); 1-bit title keeps the bundle within its size budget
FONTS = {"body": ("regular", 34, 2), "strong": ("bold", 34, 2), "small": ("regular", 26, 2),
         "title": ("bold", 52, 1), "mono": ("mono", 26, 2)}
EXTRA = "·…–—‹›°×"
BASE_CHARS = [chr(c) for c in range(32, 127)] + list(EXTRA)
# CJK + full-width punctuation that appears in the device UI translations
_CJK_SOURCES = [ROOT / "device/runtime/common/tgc_i18n.txt"]
_CJK_PATHS = [
    Path(os.environ.get("TG_CJK_FONT", "")) if os.environ.get("TG_CJK_FONT") else None,
    HERE / "NotoSansSC-VF.ttf",
    Path("C:/Windows/Fonts/NotoSansSC-VF.ttf"),
    Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
    Path("/usr/share/fonts/truetype/noto/NotoSansSC-Regular.ttf"),
]


def cjk_chars() -> list[str]:
    found: set[str] = set()
    for src in _CJK_SOURCES:
        if src.exists():
            for line in src.read_text(encoding="utf-8").splitlines():
                if line.startswith("#") or "\t" not in line:
                    continue
                found.update(ch for ch in line if ord(ch) > 127 and ch not in EXTRA)
    return sorted(found)


def cjk_font_path() -> str:
    for p in _CJK_PATHS:
        if p is not None and p.exists():
            return str(p)
    raise SystemExit("Noto Sans SC font not found; set TG_CJK_FONT to its .ttf/.otf/.ttc file")


def load_font(file: str, px: int, instance: bytes | None, cjk: bool = False):
    font = ImageFont.truetype(file, px)
    if instance:
        font.set_variation_by_name(instance)
    elif cjk:
        # NotoSansSC-VF defaults to Thin; the UI needs Regular for body and Bold for strong/title.
        names = font.get_variation_names()
        for want in (b"Regular", b"Bold"):
            if want in names:
                font.set_variation_by_name(want)
                break
    return font


def build(face: str, px: int, bits: int, chars: list[str], cjk_path: str) -> bytes:
    file, instance = FACES[face]
    font = load_font(str(HERE / file), px, instance)
    cjk = load_font(cjk_path, px, None, cjk=True)
    if face == "bold":
        try:
            names = cjk.get_variation_names()
            if b"Bold" in names:
                cjk.set_variation_by_name(b"Bold")
        except Exception:
            pass
    ascent, descent = font.getmetrics()
    table, pixels = [], []
    for ch in chars:
        f = font if ch in BASE_CHARS else cjk
        x0, y0, x1, y1 = f.getbbox(ch)
        w, h = max(0, x1 - x0), max(0, y1 - y0)
        adv = round(f.getlength(ch))
        img = Image.new("L", (max(w, 1), max(h, 1)), 0)
        if w and h:
            ImageDraw.Draw(img).text((-x0, -y0), ch, font=f, fill=255)
            pixels.append(img.tobytes())
        else:
            pixels.append(b"")
        table.append((ord(ch), w, h, x0, y0, adv))
    packed = bytearray()
    for raw in pixels:
        if bits == 1:
            for i in range(0, len(raw), 8):
                byte = 0
                for j, v in enumerate(raw[i:i + 8]):
                    if v >= 128:
                        byte |= 1 << j
                packed.append(byte)
        else:
            q = bytes(min(3, (v + 42) // 85) for v in raw)
            for i in range(0, len(q), 4):
                byte = 0
                for j, value in enumerate(q[i:i + 4]):
                    byte |= value << (j * 2)
                packed.append(byte)
    comp = zlib.compress(bytes(packed), 9)
    head = b"TGF2" + struct.pack("<HHHHI", px, ascent + descent + px // 6, ascent, len(table), len(packed))
    head += struct.pack("<BBBB", bits, 0, 0, 0)
    entries = []
    for cp, w, h, xo, yo, adv in table:
        if not (0 <= cp <= 0xFFFF and 0 <= w <= 255 and 0 <= h <= 255
                and -128 <= xo <= 127 and -128 <= yo <= 127 and 0 <= adv <= 255):
            raise SystemExit(f"glyph U+{cp:04X} does not fit the compact TGF2 table")
        entries.append(struct.pack("<HBBbbB", cp, w, h, xo, yo, adv))
    return head + b"".join(entries) + comp


def main() -> int:
    chars = BASE_CHARS + cjk_chars()
    cjk_path = cjk_font_path() if len(chars) > len(BASE_CHARS) else ""
    for name, (face, px, bits) in FONTS.items():
        out = HERE / f"{name}.tgf"
        blob = build(face, px, bits, chars, cjk_path)
        out.write_bytes(blob)
        print(f"{out.name}: {len(blob)} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
