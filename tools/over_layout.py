# Aussenwelt Hirschental (Karte 'over') nach der Gebietskarte des Besitzers bauen.
# 1 Feld = 25,6 Bildpixel der Gebietskarte (1536x1024 -> 60x40). Schreibt const OVER in public/shared.js.
# Aufruf: python3 tools/over_layout.py /home/claude/mage/welt/hirschental_region.png
import sys, re, random, numpy as np
from PIL import Image
from scipy import ndimage
random.seed(4711)
W, H, PX = 60, 40, 25.6
a = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(2)
box = lambda m: np.array(Image.fromarray((m * 255).astype(np.uint8)).resize((W, H), Image.BOX)) / 255
ins = ndimage.uniform_filter(((g - b) > 28).astype(float), 25) > 0.45
lab, _ = ndimage.label(ins); ins = ndimage.binary_fill_holes(lab == lab[600, 700])
INS = box(ins) > 0.5
TREE = box((g >= r) & (mx < 125) & (g - b > 10))
G = [['.' for _ in range(W)] for _ in range(H)]
# Rand: Westen/Süden Wald (Smaragdforst, Kronenland), Norden/Osten Felsen (Sturmklippen, Silberauen, Kristallgrat)
for y in range(H):
  for x in range(W):
    if not INS[y, x] or x == 0 or y == 0 or x == W - 1 or y == H - 1:
      G[y][x] = 'T' if (x < 22 or y > 33) else '^'
    else:
      t = TREE[y, x]
      G[y][x] = 'T' if t > 0.24 else ('T' if t > 0.13 and random.random() < 0.45 else ('f' if random.random() < 0.06 else '.'))
# Rand innen immer geschlossen (mind. 1 Feld Hindernis zwischen Gras und Kartenende)
def setc(x, y, c):
  if 0 <= x < W and 0 <= y < H: G[y][x] = c
def line(pts, f):
  for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
    n = int(max(abs(x1 - x0), abs(y1 - y0)) * 3) + 1
    for i in range(n + 1):
      f(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n))
def carve4(pts, ch):   # Weg mit 4er-Nachbarschaft (kein Diagonalschritt), Wasser wird Brücke
  def put(x, y):
    c = G[y][x]
    if c in 'VUAOKYZC<': return
    G[y][x] = '=' if c in '~=' else ch
  for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
    x, y = x0, y0; put(x, y)
    while (x, y) != (x1, y1):
      if abs(x1 - x) * 1.0 >= abs(y1 - y) and x != x1: x += 1 if x1 > x else -1
      else: y += 1 if y1 > y else -1
      put(x, y)
# Wälder nach der Karte verdichten: Wiesenwald (Mitte), Hain bei Grenzwacht, Wald im Süden
for cx, cy, rx, ry, p in [(34, 21, 6, 3.2, 0.8), (9.5, 15, 3.5, 2.5, 0.7), (28, 35, 6, 2, 0.6), (11, 31, 3.5, 2, 0.6), (37, 7, 3, 1.5, 0.5)]:
  for y in range(H):
    for x in range(W):
      if INS[y, x] and ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 and random.random() < p: G[y][x] = 'T'
# Felder (w): bei Goldweide und Mühlenfeld
for x0, y0, x1, y1 in [(36, 10, 39, 12), (40, 14, 46, 16), (28, 29, 34, 30), (39, 27, 44, 29), (41, 30, 45, 31)]:
  for y in range(y0, y1 + 1):
    for x in range(x0, x1 + 1):
      if INS[y, x]: G[y][x] = 'w'
# Fluss von der Bucht im Norden bis in den Süden (2 breit), Mühlenbach von Osten
RIVER = [(29, 0), (27, 3), (24.5, 6), (22.5, 9), (21.5, 11.5), (19.5, 14), (17.5, 15.8), (16.5, 17.5), (16, 20), (17.3, 22), (19, 24), (21, 25.6), (22.3, 27), (22.8, 29), (23.6, 31), (24.3, 33.5), (23.4, 36.5), (22.5, 39)]
line(RIVER, lambda x, y: (setc(x, y, '~'), setc(x + 1, y, '~')))
line([(44.5, 22.6), (40, 23), (36, 23.4), (31, 25), (27, 27), (24, 28.2)], lambda x, y: setc(x, y, '~'))
for cx, cy, rr in [(12, 23, 1.2), (42.5, 7.5, 1.6)]:   # Seen
  for y in range(H):
    for x in range(W):
      if (x - cx) ** 2 + ((y - cy) * 1.3) ** 2 <= rr * rr + 0.3: G[y][x] = '~'
for y in range(31, H):   # Mündung im Süden: Fluss läuft in den Wald, kein offenes Ende
  pass
# Orte
E = (15, 28)   # Elmsfeld (2x2, linke obere Ecke)
for dx in (0, 1):
  for dy in (0, 1): G[E[1] + dy][E[0] + dx] = 'Z'
PL = {'V1': (17, 10), 'V2': (42, 13), 'V3': (29, 28), 'O': (7, 18), 'U': (28, 12), 'A': (19, 31), 'K': (30, 33), 'Y': (44, 20)}
# Wege (Hauptstrassen ',' laut Karte; Pfade ebenfalls ',')
ROADS = [
  [(17, 29), (21, 29), (24, 29), (27, 29), (29, 29), (33, 28), (37, 27), (40, 25), (43, 24), (44, 21)],   # Elmsfeld – Brücke – Mühlenfeld – Wurzelhöhlen
  [(25, 29), (25, 24), (27, 20), (30, 16), (34, 13), (38, 12), (41, 13)],                                # nach der Brücke – Goldweide
  [(17, 11), (20, 11), (23, 10), (27, 9), (32, 9), (36, 9), (39, 10), (42, 12)],                           # Hohenfurt – Brücke – Goldweide
  [(42, 14), (43, 16), (44, 19)],                                                                          # Goldweide – Wurzelhöhlen
  [(15, 27), (14, 24), (13, 21), (14, 17), (15, 14), (16, 11)],                                            # Elmsfeld – Hohenfurt (westlich des Flusses)
  [(14, 28), (11, 26), (9, 23), (8, 20), (7, 19)],                                                         # Elmsfeld – Grenzwacht
  [(7, 17), (7, 15), (5, 14), (3, 14)],                                                                     # Grenzwacht – Smaragdforst
  [(16, 30), (17, 31), (18, 31)],                                                                           # Elmsfeld – Florias Schrein
  [(29, 29), (29, 31), (30, 32)],                                                                           # Mühlenfeld – Hirschkrypta
  [(28, 9), (28, 11)],                                                                                      # Abzweig Ruine Falkenruh
  [(26, 22), (22, 22), (22, 21)],                                                                           # Abzweig Hirschquell
]
for k, (x, y) in PL.items(): G[y][x] = k[0]
for rd in ROADS: carve4(rd, ',')
# Ausgang in den Smaragdforst (Westrand) und Truhen
G[14][2] = '<'
for x in range(0, 2): G[14][x] = 'T'
G[14][3] = ','
CH = [(33, 21), (11, 15)]
for x, y in CH: G[y][x] = 'C'
carve4([(33, 22), (33, 28)], '.'); carve4([(10, 15), (8, 15), (7, 15)], '.')   # Pfade zu den Truhen
# Lichtungen um Truhen, Orte und Hirschquell (Wasserfall + Teich)
def clear(cx, cy, rr):
  for y in range(cy - rr, cy + rr + 1):
    for x in range(cx - rr, cx + rr + 1):
      if 0 < x < W - 1 and 0 < y < H - 1 and INS[y, x] and G[y][x] == 'T' and (x - cx) ** 2 + (y - cy) ** 2 <= rr * rr + 0.5: G[y][x] = 'f' if random.random() < 0.3 else '.'
for x, y in CH + list(PL.values()) + [(E[0], E[1]), (E[0] + 1, E[1] + 1), (3, 14)]: clear(x, y, 1)
for x, y in [(20, 20), (21, 20), (20, 21), (21, 21)]: G[y][x] = '~'
G[19][20] = '^'; G[19][21] = '^'
# Zugänge prüfen (Breitensuche von Elmsfeld)
SOLID = set('T~^VUAOKYC')
def reach(sx, sy):
  seen = {(sx, sy)}; q = [(sx, sy)]
  while q:
    x, y = q.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
      nx, ny = x + dx, y + dy
      if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and G[ny][nx] not in SOLID and G[ny][nx] not in 'Z<':
        seen.add((nx, ny)); q.append((nx, ny))
  return seen
R = reach(E[0] + 1, E[1] + 2)
def adj(p): return any((p[0] + dx, p[1] + dy) in R for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
bad = [k for k, p in list(PL.items()) + [('C1', CH[0]), ('C2', CH[1]), ('<', (2, 14))] if not adj(p)]
print('nicht erreichbar:', bad or 'keine')
rows = [''.join(r_) for r_ in G]
print('\n'.join(rows))
src = open('public/shared.js').read()
lit = 'const OVER = [   // erzeugt von tools/over_layout.py (nach der Gebietskarte Hirschental)\n' + ''.join("  '" + r_ + "',\n" for r_ in rows) + '];\n'
if 'const OVER = [' in src: src = re.sub(r"const OVER = \[.*?\n\];\n", lambda m: lit, src, flags=re.S)
else: src = src.replace('const MAPS_ = {', lit + 'const MAPS_ = {', 1)
open('public/shared.js', 'w').write(src)
