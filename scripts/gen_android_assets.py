#!/usr/bin/env python3
"""Generate Aamoza (عاموزا) Android launcher icons and splash assets.

Brand rule (user request 2026-12-14):
  the launcher icon shows the letter «ع» — first letter of عاموزا —
  with NO decorative ring/circle and never the letter «آ»
  (آ renders as alef + madda dot, which read as "الف و یک دایره").

Outputs (under aamoza/android/app/src/main/res/):
  drawable/ic_launcher_bg.png           adaptive-icon background (hero art, dimmed)
  mipmap-*/ic_launcher_foreground.png   adaptive foreground (gradient ع, no ring)
  mipmap-*/ic_launcher.png              legacy icon (emerald tile + gradient ع)
  mipmap-*/ic_launcher_round.png        round icon (same mark, circular mask)
  drawable/splash.png                   flat #071B18 (theme background)
  drawable/splash_logo.png              centered brand logo for launch_screen
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
from pathlib import Path

ROOT = Path('/home/z/my-project/aamoza')
RES = ROOT / 'android/app/src/main/res'
HERO = ROOT / 'public/game-assets/images/ic_launcher_background.jpg'
FONT = ROOT / 'public/game-assets/fonts/vazirmatn_black.ttf'

DARK_BG = (7, 27, 24)         # #071B18
EMERALD = (11, 43, 38)        # #0B2B26
EMERALD_HI = (16, 58, 50)     # lighter emerald (tile top)
EMERALD_DEEP = (5, 18, 16)    # darker emerald (tile bottom)
GOLD = (245, 196, 81)         # #F5C451
GOLD_LIGHT = (255, 241, 193)  # #FFF1C1
INK = (9, 15, 13)             # near-black outline

LEGACY = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
ADAPTIVE = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}


def square_crop(img, size):
    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    return img.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)


def circular_mask(size):
    mask = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def gradient_band(w, h, top, bottom):
    """Vertical gradient RGB image (top -> bottom)."""
    band = Image.new('RGB', (1, max(2, h)))
    for y in range(max(2, h)):
        t = y / (max(2, h) - 1)
        band.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return band.resize((max(1, w), max(1, h)), Image.LANCZOS)


def letter_mark(size, letter_ratio=0.62, stroke_ratio=0.055):
    """Transparent RGBA canvas with a centered gold-gradient «ع» and dark outline."""
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    px = int(size * letter_ratio)
    stroke = max(1, int(size * stroke_ratio))
    font = ImageFont.truetype(str(FONT), px)
    probe = ImageDraw.Draw(canvas)
    bbox = probe.textbbox((0, 0), 'ع', font=font, stroke_width=stroke)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = (size - tw) // 2 - bbox[0]
    y = (size - th) // 2 - bbox[1]

    # dark outline body first (slightly padded so the gradient fill never covers it)
    probe.text((x, y), 'ع', font=font, fill=INK + (255,),
               stroke_width=stroke, stroke_fill=INK + (255,))
    # gradient fill clipped to the glyph interior
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).text((x, y), 'ع', font=font, fill=255)
    grad = gradient_band(size, size, GOLD_LIGHT, GOLD).convert('RGBA')
    canvas.paste(grad, (0, 0), mask)
    return canvas


def emerald_tile(size, radius_ratio=0.24, border=None):
    """Rounded-square emerald tile with a soft vertical gradient and gold border."""
    tile = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    radius = max(2, int(size * radius_ratio))
    grad_mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(grad_mask).rounded_rectangle(
        (0, 0, size - 1, size - 1), radius=radius, fill=255)
    grad = gradient_band(size, size, EMERALD_HI, EMERALD_DEEP).convert('RGBA')
    tile.paste(grad, (0, 0), grad_mask)
    if border:
        bw = max(1, int(size * border))
        inset = bw // 2
        ImageDraw.Draw(tile).rounded_rectangle(
            (inset, inset, size - 1 - inset, size - 1 - inset),
            radius=max(2, radius - inset), outline=GOLD + (235,), width=bw)
    return tile


def brand_icon(size, border=None):
    """Full brand mark: emerald tile + gradient «ع» (no ring, no «آ»)."""
    icon = emerald_tile(size, border=border)
    icon.alpha_composite(letter_mark(size, letter_ratio=0.60))
    return icon


def main():
    hero = Image.open(HERO).convert('RGB')
    (RES / 'drawable').mkdir(parents=True, exist_ok=True)

    # ---- adaptive icon background (dimmed hero art) ----
    for density, size in ADAPTIVE.items():
        bg = square_crop(hero, size)
        bg = ImageEnhance.Brightness(bg).enhance(0.62)   # darker so the letter pops
        out = RES / f'mipmap-{density}'
        out.mkdir(parents=True, exist_ok=True)
        if density == 'xxxhdpi':
            bg.save(RES / 'drawable/ic_launcher_bg.png')

    # ---- adaptive foreground: gradient «ع» only (no ring!) ----
    for density, size in ADAPTIVE.items():
        letter_mark(size, letter_ratio=0.44, stroke_ratio=0.045).save(
            RES / f'mipmap-{density}/ic_launcher_foreground.png')

    # ---- legacy + round icons: emerald tile brand mark ----
    for density, size in LEGACY.items():
        out = RES / f'mipmap-{density}'
        out.mkdir(parents=True, exist_ok=True)
        brand_icon(size, border=0.05).save(out / 'ic_launcher.png')
        tile = brand_icon(size, border=0.05)
        round_img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        round_img.paste(tile, (0, 0), circular_mask(size))
        round_img.save(out / 'ic_launcher_round.png')

    # ---- splash: flat theme background + brand logo ----
    Image.new('RGB', (64, 64), DARK_BG).save(RES / 'drawable/splash.png')

    W, H = 900, 1200
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    tile_w, tile_h = 320, 320
    tx, ty = (W - tile_w) // 2, 210
    gd.rounded_rectangle((tx, ty, tx + tile_w, ty + tile_h), radius=74,
                         fill=(26, 182, 173, 55))
    glow = glow.filter(ImageFilter.GaussianBlur(30))

    logo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    logo.alpha_composite(glow)
    logo.alpha_composite(brand_icon(tile_w, border=0.045), (tx, ty))

    d = ImageDraw.Draw(logo)
    wm_font = ImageFont.truetype(str(FONT), 128)
    bbox = d.textbbox((0, 0), 'عاموزا', font=wm_font)
    tw = bbox[2] - bbox[0]
    d.text((W // 2 - tw / 2 - bbox[0], ty + tile_h + 92), 'عاموزا',
           font=wm_font, fill=GOLD_LIGHT + (255,))
    tag_font = ImageFont.truetype(str(FONT), 42)
    bbox = d.textbbox((0, 0), 'بازی کلمه‌سازی فارسی', font=tag_font)
    tw = bbox[2] - bbox[0]
    d.text((W // 2 - tw / 2 - bbox[0], ty + tile_h + 250), 'بازی کلمه‌سازی فارسی',
           font=tag_font, fill=(189, 211, 204, 255))
    logo.save(RES / 'drawable/splash_logo.png')

    print('icons + splash assets generated OK (brand mark: ع, no ring)')


if __name__ == '__main__':
    main()
