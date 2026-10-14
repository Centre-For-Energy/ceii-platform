#!/usr/bin/env python3
"""
Builds the 1200x630 social cards in public/og/ from the site's own
photography, the CEII seal and Public Sans. Run: python3 scripts/og.py
(needs Pillow). Cards are static assets, so social previews never depend
on a runtime renderer.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'og'
OUT.mkdir(parents=True, exist_ok=True)
FONT = str(ROOT / 'scripts' / 'fonts' / 'PublicSans.ttf')
FIELD = (1, 42, 32)
ORANGE = (242, 133, 47)

def font(size, weight):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_axes([weight])
    return f

def wrap(draw, text, f, width):
    words, lines, line = text.split(), [], ''
    for w in words:
        t = (line + ' ' + w).strip()
        if draw.textlength(t, font=f) <= width: line = t
        else: lines.append(line); line = w
    lines.append(line)
    return lines

def card(slug, image, kicker, title):
    bg = Image.open(ROOT / 'public' / 'images' / f'{image}-1600.jpg').convert('RGB')
    r = max(1200 / bg.width, 630 / bg.height)
    bg = bg.resize((int(bg.width * r) + 1, int(bg.height * r) + 1), Image.LANCZOS)
    x0, y0 = (bg.width - 1200) // 2, (bg.height - 630) // 2
    im = bg.crop((x0, y0, x0 + 1200, y0 + 630))
    # green grade + left-to-right scrim
    shade = Image.new('RGB', im.size, FIELD)
    mask = Image.linear_gradient('L').rotate(90).resize(im.size)
    mask = mask.point(lambda v: int(250 - v * 0.62))
    im = Image.composite(shade, im, mask)
    d = ImageDraw.Draw(im)
    seal = Image.open(ROOT / 'public' / 'brand' / 'ceii-seal-192.png').convert('RGBA').resize((96, 96), Image.LANCZOS)
    im.paste(seal, (64, 60), seal)
    d.text((180, 78), 'Centre for Energy', font=font(28, 750), fill='white')
    d.text((180, 112), 'Investment and Innovation', font=font(26, 400), fill=(200, 220, 210))
    d.rounded_rectangle((64, 236, 124, 242), 3, fill=ORANGE)
    d.text((140, 222), kicker, font=font(28, 650), fill=ORANGE)
    f = font(72 if len(title) < 40 else 60, 820)
    y = 280
    for line in wrap(d, title, f, 1000)[:3]:
        d.text((62, y), line, font=f, fill='white'); y += int(f.size * 1.08)
    d.text((64, 572), 'centreforenergy.org', font=font(24, 600), fill=(200, 220, 210))
    for i in range(8):
        d.rectangle((1200 - 64 - i * 30 - 22, 588, 1200 - 64 - i * 30, 592), fill=ORANGE)
    im.save(OUT / f'{slug}.jpg', quality=86, optimize=True, progressive=True)

CARDS = [
    ('home', 'offshore-dusk', 'The Centre', 'Energy investment and innovation, led from Nigeria.'),
    ('countries', 'solar-karibib', '217 economies', 'Every country’s energy, in one place'),
    ('about', 'abuja-aso-rock', 'About CEII', 'Energy policy, investment and data, from Abuja.'),
    ('team', 'abuja-city', 'Leadership and team', 'The people behind the Centre'),
    ('terminal', 'abuja-grid', 'Prices, power and data', 'The CEII Energy Terminal'),
    ('news', 'abuja-grid', 'Newsroom', 'Today in energy'),
    ('transition', 'offshore-wind', 'Energy transition', 'The transition, framework by framework'),
    ('data', 'solar-karibib', 'Data catalogue', 'Energy data for every country'),
    ('intelligence', 'offshore-holstein', 'Markets', 'Prices across the energy system'),
    ('programmes', 'abuja-gate', 'Programmes', 'Advisory, capital and capability'),
    ('research', 'ptdf-abuja', 'Research', 'Analysis for energy decision-makers'),
    ('membership', 'abuja-city', 'Membership', 'Join the Centre'),
    ('contact', 'abuja-aso-rock', 'Contact', 'Talk to the Centre'),
]
for c in CARDS:
    card(*c)
    print('✓', c[0])
