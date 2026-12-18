# Neue Magierin aus Magenta-Sheets (nur Magenta-Vorlagen): Atlas + Haarmaske
import json, sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0, '/home/claude/mage/v2'); src = open('/home/claude/mage/v2/cut.py').read(); g = {}; exec(src[:src.index('SCALE = 0.72')], g)
def magenta(rgb):
  r, gg, b = [rgb[..., i].astype(float) for i in range(3)]
  hsv = cv2.cvtColor(rgb.clip(0,255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(float); h, s = hsv[..., 0], hsv[..., 1]
  ex = (r + b) / 2 - gg
  hue_ok = np.clip(1 - np.maximum(0, np.abs(h - 152) - 14) / 8, 0, 1)
  return np.clip((ex - 18) / 30, 0, 1) * np.clip((s - 50) / 40, 0, 1) * hue_ok
D = sys.argv[1]; OUT = sys.argv[2]; N = sys.argv[3] if len(sys.argv) > 3 else 'magierin'; TARGET = 197
old = json.load(open(f'{D}/old_meta.json')); OA = Image.open(f'{D}/old_{N}.png').convert('RGBA')
def feet_x(c, y_bot):   # Körpermitte (Rumpf, ohne Haar und Stab) als Fusspunkt: ruhig beim Laufen
  m = c[..., 3] > 128; x0, y0, x1, y1 = g['bbox'](c); hgt = y1 - y0
  full = m[y0:y1].mean(0) > 0.72                       # Spalten fast über die ganze Höhe = Stab (wenn schmal)
  staff = np.zeros_like(full); i = 0
  while i < len(full):
    if full[i]:
      j = i
      while j < len(full) and full[j]: j += 1
      if j - i <= 14: staff[i:j] = True
      i = j
    else: i += 1
  staff = np.convolve(staff, np.ones(9), 'same') > 0
  rows = slice(y0 + int(hgt * 0.45), y0 + int(hgt * 0.62))
  t = m[rows] & (c[rows][..., 4] < 60) & ~staff[None, :]
  ys, xs = np.where(t)
  return float(np.median(xs)) if len(xs) else (x0 + x1) / 2
frames = {}
for sh, names, ref in [('walk', ['walk_d','walk_u','walk_r','idle_d'], ['idle_d_0','idle_d_1','idle_d_2','idle_d_3']), ('battle', ['attack','cast','hit','death'], ['cast_0','hit_3','death_0'])]:
  rgba = g['key_green'](f'{D}/{sh}.png')
  mk = magenta(rgba[..., :3]) * 255 * (rgba[..., 3] > 0)
  rgba = np.dstack([rgba, mk])
  rows = g['frames'](rgba, 4, 4); tmp = {}
  for j, row in enumerate(rows):
    bots = [g['bbox'](c)[3] for c in row]; base = int(np.median(bots))
    for i, c in enumerate(row):
      x0, y0, x1, y1 = g['bbox'](c); ay = max(base, bots[i]) if names[j] != 'death' else bots[i]
      cc = c[y0:y1, x0:x1].copy(); cc[..., 4] *= cc[..., 3] > 10
      tmp[f'{names[j]}_{i}'] = (cc, feet_x(c, bots[i]) - x0, ay - y0)
  sc = TARGET / float(np.median([tmp[k][0].shape[0] for k in ref]))
  print(sh, 'Massstab', round(sc, 3))
  for k, (c, ax, ay) in tmp.items():
    im = Image.fromarray(c[..., :4].clip(0, 255).astype(np.uint8), 'RGBA'); w, h = max(1, round(im.width * sc)), max(1, round(im.height * sc))
    mm = Image.fromarray(c[..., 4].clip(0, 255).astype(np.uint8), 'L').resize((w, h), Image.LANCZOS)
    frames[k] = (im.resize((w, h), Image.LANCZOS), ax * sc, ay * sc, mm)
for k, f in old['f'].items():
  if k.startswith('fx'): frames[k] = (OA.crop((f[0], f[1], f[0] + f[2], f[1] + f[3])), f[4], f[5], None)
WMAX = 2048; x = y = rowh = 0; meta = {}
for k, (im, ax, ay, _) in frames.items():
  if x + im.width > WMAX: x = 0; y += rowh + 2; rowh = 0
  meta[k] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]; x += im.width + 2; rowh = max(rowh, im.height)
A = Image.new('RGBA', (WMAX, y + rowh), (0, 0, 0, 0)); Mi = Image.new('L', A.size, 0)
for k, (im, ax, ay, mm) in frames.items():
  A.paste(im, tuple(meta[k][:2]))
  if mm is not None: Mi.paste(mm, tuple(meta[k][:2]))
Mi.save(f'{OUT}/{N}_haar_raw.png'); A.save(f'{OUT}/{N}_full.png')
json.dump({'h': meta['idle_d_0'][3], 'f': meta, 'a': old['a']}, open(f'{OUT}/{N}.json', 'w'), separators=(',', ':'))
