# NPC-Atlas aus einem 4x4-Sheet auf Grün (ohne Haarmaske). Fusspunkt: gemeinsame Standlinie, x = Rumpfmitte
import json, sys, numpy as np
from PIL import Image
src = open('/home/claude/mage/v2/cut.py').read(); g = {}; exec(src[:src.index('SCALE = 0.72')], g)
sheet, out, TARGET = sys.argv[1], sys.argv[2], 197
rgba = g['key_green'](sheet); rows = g['frames'](rgba, 4, 4)
tmp = {}; bots = []
for j, row in enumerate(rows):
  for i, c in enumerate(row):
    x0, y0, x1, y1 = g['bbox'](c); bots.append(y1)
    m = c[..., 3] > 128; hgt = y1 - y0; rr = slice(y0 + int(hgt * 0.35), y0 + int(hgt * 0.6))
    ys, xs = np.where(m[rr]); cx = float(np.median(xs))
    tmp[f'r{j}_{i}'] = (c, x0, y0, x1, y1, cx)
base = int(np.median(bots))
hs = [v[4] - v[2] for v in tmp.values()]; sc = TARGET / float(np.median(hs))
frames = {}
for k, (c, x0, y0, x1, y1, cx) in tmp.items():
  cc = c[y0:y1, x0:x1]; im = Image.fromarray(cc[..., :4].clip(0, 255).astype(np.uint8), 'RGBA')
  w, h = round(im.width * sc), round(im.height * sc)
  frames[k] = (im.resize((w, h), Image.LANCZOS), (cx - x0) * sc, (max(base, y1) - y0) * sc)
W = 2048; x = y = rh = 0; meta = {}
for k, (im, ax, ay) in frames.items():
  if x + im.width > W: x = 0; y += rh + 2; rh = 0
  meta[k] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]; x += im.width + 2; rh = max(rh, im.height)
A = Image.new('RGBA', (W, y + rh))
for k, (im, ax, ay) in frames.items(): A.paste(im, tuple(meta[k][:2]))
A.save(out + '_full.png')
json.dump({'h': meta['r0_0'][3], 'f': meta}, open(out + '.json', 'w'), separators=(',', ':'))
print('scale', round(sc, 3), 'base', base)
