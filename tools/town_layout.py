# Elmsfeld neu anordnen: Sperrfelder H und Türen aus den Gebäudebildern berechnen (Deckung je Feld > 42 %)
# Aufruf: python3 tools/town_layout.py  -> schreibt TOWN in public/shared.js neu
import re, numpy as np
from PIL import Image, ImageOps
TS = 16; ROOT = '/home/claude/neorinth-rpg/'
SZ = {"gasthaus": [560, 467], "schmiede": [560, 498], "haendler": [560, 496], "wohnhaus": [560, 510], "haeuschen": [560, 540], "kirche": [560, 601]}
FRAC = {'2': 0.566, '3': 0.557, '4': 0.527, '5': 0.498, '6': 0.5, '': 0.5}
# (Bild, Breite in Feldern, Tür-Spalte, unterste Reihe, Tür-Ziffer, gespiegelt) – muss zu BLD_TOWN in index.html passen
BLD = [('gasthaus', 8, 5, 7, '2', 0), ('kirche', 7, 14, 7, '6', 0), ('schmiede', 7, 25, 7, '4', 0), ('haendler', 7, 21, 20, '3', 0),
       ('wohnhaus', 6, 3, 20, '5', 0), ('haeuschen', 5, 11, 20, '', 1)]
def cover(img, wt, dx, dy, d, flip):
    im = Image.open(f'{ROOT}public/sprites/{img}.webp').convert('RGBA')
    if flip: im = ImageOps.mirror(im)
    w = wt * TS; h = w * SZ[img][1] / SZ[img][0]; x0 = (dx + 0.5) * TS - FRAC[d] * w; y0 = (dy + 1) * TS - h + 1
    S = 8; a = np.array(im.resize((round(w * S), round(h * S))))[:, :, 3] > 128; res = set()
    for ty in range(int(y0 // TS), int((y0 + h) // TS) + 1):
        for tx in range(int(x0 // TS), int((x0 + w) // TS) + 1):
            X0 = max(0, int((tx * TS - x0) * S)); X1 = min(a.shape[1], int(((tx + 1) * TS - x0) * S)); Y0 = max(0, int((ty * TS - y0) * S)); Y1 = min(a.shape[0], int(((ty + 1) * TS - y0) * S))
            if X1 > X0 and Y1 > Y0 and a[Y0:Y1, X0:X1].sum() / (TS * S) ** 2 > 0.42: res.add((tx, ty))
    return res
p = ROOT + 'public/shared.js'; s = open(p).read()
i = s.index("const TOWN = ["); j = s.index("];", i); block = s[i:j]
R = [list(r) for r in re.findall(r"'([^']*)'", block)]
H, W = len(R), len(R[0])
for y in range(H):   # alte Häuser und Türen entfernen
    for x in range(W):
        if R[y][x] in 'H23456': R[y][x] = '.'
for b in BLD:
    for (x, y) in cover(*b):
        if 0 < x < W - 1 and 0 < y < H - 1 and R[y][x] not in 'TP': R[y][x] = 'H'
    if b[4]: R[b[3]][b[2]] = b[4]
EXTRA = {}   # weitere Änderungen
for x in range(22, 26): EXTRA[(x, 16)] = '.'          # alter Weg zum Händler (stand rechts neben dem Platz)
for y in range(9, 21): EXTRA[(21, y)] = '.'           # Weg rechts vom Platz endet jetzt nicht mehr am Händler-Rücken
EXTRA[(21, 21)] = ','                                  # Zugang zur Händlertür von der unteren Strasse
EXTRA[(25, 21)] = '.'                                  # alter Zugang zum entfernten Häuschen
for x in range(22, 26): EXTRA[(x, 22)] = '.'           # untere Strasse endet beim Händler
EXTRA[(23, 9)] = 'N'   # Mädchen
for (x, y), c in EXTRA.items():
    if R[y][x] not in 'H3': R[y][x] = c
lines = block.split('\n'); out = []; k = 0
for ln in lines:
    m = re.match(r"(\s*)'([^']*)',(.*)", ln)
    if m: out.append(m.group(1) + "'" + ''.join(R[k]) + "'," + m.group(3)); k += 1
    else: out.append(ln)
s = s[:i] + '\n'.join(out) + s[j:]; open(p, 'w').write(s)
print('\n'.join(''.join(r) for r in R))
