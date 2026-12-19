# Tier-Atlas (z. B. Katze) aus 4x4-Sheet auf Grün: Reihe 0 unten, 1 oben, 2 rechts, 3 Stehen/Blinzeln
# Aufruf: python3 tools/build_cat.py sheet.png ausgabe_ohne_endung [Zielhöhe Vorderansicht]
import json, sys, numpy as np
from PIL import Image
src = open('/home/claude/mage/v2/cut.py').read(); g = {}; exec(src[:src.index('SCALE = 0.72')], g)
sheet, out = sys.argv[1], sys.argv[2]; TARGET = int(sys.argv[3]) if len(sys.argv) > 3 else 130
rows = g['frames'](g['key_green'](sheet), 4, 4)
tmp = {}
for j, row in enumerate(rows):
  for i, c in enumerate(row):
    x0, y0, x1, y1 = g['bbox'](c); m = c[..., 3] > 128
    if j == 2: cx = float(np.median(np.where(m)[1]))                  # Seitenansicht: Körpermitte
    else: band = m[y0:y0 + int((y1 - y0) * 0.4)]; cx = float(np.median(np.where(band)[1]))   # Kopf (Schwanz liegt tiefer)
    tmp[f'r{j}_{i}'] = (c, x0, y0, x1, y1, cx)
front = [v[4] - v[2] for k, v in tmp.items() if k[1] in '03']; sc = TARGET / float(np.median(front))
fr = {}
for k, (c, x0, y0, x1, y1, cx) in tmp.items():
  im = Image.fromarray(c[y0:y1, x0:x1].clip(0, 255).astype(np.uint8), 'RGBA')
  fr[k] = (im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS), (cx - x0) * sc)
W = 1600; x = y = rh = 0; meta = {}
for k, (im, ax) in fr.items():
  if x + im.width > W: x = 0; y += rh + 2; rh = 0
  meta[k] = [x, y, im.width, im.height, round(ax, 1), im.height]; x += im.width + 2; rh = max(rh, im.height)
A = Image.new('RGBA', (W, y + rh))
for k, (im, ax) in fr.items(): A.paste(im, tuple(meta[k][:2]))
A = A.crop((0, 0, max(v[0] + v[2] for v in meta.values()), y + rh)); A.save(out + '_full.png')
json.dump({'h': TARGET, 'f': meta}, open(out + '.json', 'w'), separators=(',', ':'))
print('scale', round(sc, 3), A.size)
