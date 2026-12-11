#!/usr/bin/env python3
"""Asset pipeline: responsive WebP images + subset WOFF2 fonts.

Usage:  python3 scripts/assets.py
Reads   assets-src/img/*.jpg, assets-src/fonts/*.ttf
Writes  docs/assets/img/*.webp|jpg, docs/assets/fonts/*.woff2, src/image-manifest.json
"""
import json
import pathlib
import shutil

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC_IMG = ROOT / "assets-src" / "img"
SRC_FONT = ROOT / "assets-src" / "fonts"
OUT_IMG = ROOT / "docs" / "assets" / "img"
OUT_FONT = ROOT / "docs" / "assets" / "fonts"
MANIFEST = ROOT / "src" / "image-manifest.json"

WIDTHS = [480, 800, 1200, 1600]
QUALITY = 78


def build_images():
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for src in sorted(p for p in SRC_IMG.glob("*.jpg") if p.stem not in ("favicon-src", "og-original")):
        name = src.stem
        im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        w, h = im.size
        widths = [x for x in WIDTHS if x < w] + [min(w, WIDTHS[-1])]
        widths = sorted(set(widths))
        for tw in widths:
            th = round(h * tw / w)
            out = OUT_IMG / f"{name}-{tw}.webp"
            im.resize((tw, th), Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
        manifest[name] = {"w": w, "h": h, "widths": widths}
    # Social preview image (JPEG for maximum crawler compatibility)
    og = Image.open(SRC_IMG / "og-original.jpg").convert("RGB")
    og.save(OUT_IMG / "og.jpg", "JPEG", quality=85, optimize=True, progressive=True)
    shutil.copy(SRC_IMG / "logo.svg", OUT_IMG / "logo.svg")
    fav = Image.open(SRC_IMG / "favicon-src.jpg").convert("RGB")
    fav.resize((180, 180), Image.LANCZOS).save(ROOT / "docs" / "apple-touch-icon.png", optimize=True)
    fav.crop((40, 30, 230, 220)).resize((32, 32), Image.LANCZOS).save(ROOT / "docs" / "favicon-32.png", optimize=True)
    MANIFEST.write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    print(f"images: {len(manifest)} sources")


def build_fonts():
    from fontTools import subset

    OUT_FONT.mkdir(parents=True, exist_ok=True)
    # Basic Latin, Latin-1, Cyrillic, general punctuation, hryvnia sign, arrows, NBSP etc.
    unicodes = "U+0020-007E,U+00A0-00FF,U+0400-045F,U+0490-0491,U+2010-2027,U+2030-203A,U+20B4,U+2116,U+2122,U+2190-2193"
    for weight in ["light", "regular", "medium", "semibold"]:
        src = SRC_FONT / f"gilroy-{weight}.ttf"
        out = OUT_FONT / f"gilroy-{weight}.woff2"
        subset.main([
            str(src), f"--unicodes={unicodes}", "--flavor=woff2", f"--output-file={out}",
            "--layout-features=kern,liga,calt,tnum,lnum", "--no-hinting", "--desubroutinize",
        ])
        print(f"font: {out.name} {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    build_images()
    build_fonts()
