# Wohnhaus innen: Möbel vergrössern, an die Wand stellen, Teppich und Fahnen ergänzen
import numpy as np, cv2
from PIL import Image, ImageFilter
SRC = '/home/claude/work/wohnhaus/neu.png'
im = np.array(Image.open(SRC).convert('RGB')).astype(np.uint8)
H, W = im.shape[:2]
clean = im.copy()
FLOOR_Y = 266
def copyrows(x0, x1, y0, y1, sx):  # gleiche Zeilen von weiter rechts/links holen (Dielen laufen waagrecht)
    clean[y0:y1, x0:x1] = im[y0:y1, sx:sx + (x1 - x0)]
def feather_patch(x0, x1, y0, y1, sx, f=10):
    src = im[y0:y1, sx:sx + (x1 - x0)].astype(np.float32)
    # Helligkeit an die Umgebung angleichen (Licht der Lampe ist ungleich verteilt)
    ring = np.concatenate([im[y0:y1, max(0, x0 - 24):x0].reshape(-1, 3), im[y0:y1, x1:x1 + 24].reshape(-1, 3)]).astype(np.float32)
    src *= (ring.mean(axis=0) + 1) / (src.mean(axis=(0, 1)) + 1)
    dst = im[y0:y1, x0:x1].astype(np.float32)
    m = np.ones((y1 - y0, x1 - x0), np.float32)
    for k in range(f):
        w = (k + 1) / (f + 1); m[:, k] = np.minimum(m[:, k], w); m[:, -1 - k] = np.minimum(m[:, -1 - k], w)
        if y0 > FLOOR_Y + 2: m[k, :] = np.minimum(m[k, :], w)
        m[-1 - k, :] = np.minimum(m[-1 - k, :], w)
    clean[y0:y1, x0:x1] = np.clip(src * m[..., None] + dst * (1 - m[..., None]), 0, 255).astype(np.uint8)
# Objekte (Original-Koordinaten)
OBJ = {'bed': (134, 240, 250, 492), 'shelf': (1001, 232, 1113, 376), 'chest': (1130, 272, 1250, 374), 'table': (486, 495, 612, 648),
       'shelfL': (133, 838, 249, 989), 'shelfR': (1137, 838, 1253, 989)}
# 1) Boden ohne Möbel: Dielen aus derselben Zeile holen
P = 14
for k, (x0, y0, x1, y1) in OBJ.items():
    a, b = x0 - P, x1 + P; yy0 = max(FLOOR_Y, y0 - P); yy1 = y1 + P
    sx = {'bed': 330, 'shelf': 640, 'chest': 640, 'table': 700, 'shelfL': 380, 'shelfR': 780}[k]
    feather_patch(a, b, yy0, yy1, sx, 14)
# Balken unter der Rückwand, wo Bett und Regal ihn verdeckt haben: Zeilenmittel eines freien Stücks
for (x0, x1, rx0, rx1) in [(120, 262, 322, 412), (990, 1125, 870, 990)]:
    prof = im[228:FLOOR_Y, rx0:rx1].astype(np.float32).mean(axis=1, keepdims=True)
    noise = (im[228:FLOOR_Y, rx0:rx0 + (x1 - x0)].astype(np.float32) - im[228:FLOOR_Y, rx0:rx1].astype(np.float32).mean(axis=1, keepdims=True)) * 0.8
    clean[228:FLOOR_Y, x0:x1] = np.clip(prof + noise, 0, 255).astype(np.uint8)
# Messingbeschlag unter dem Pfosten rechts (vom Regal verdeckt) neu setzen
br = im[234:268, 816:850].copy(); clean[234:268, 1050:1084] = br
# 2) Möbel freistellen: Unterschied zum leeren Boden
def cutout(k):   # GrabCut im Rechteck um das Möbel: Boden (gleichmässige Dielen) wird sauber getrennt
    x0, y0, x1, y1 = OBJ[k]; M = 16
    X0, Y0, X1, Y1 = max(0, x0 - M), max(0, y0 - M), min(W, x1 + M), min(H, y1 + M)
    sub = cv2.cvtColor(im[Y0:Y1, X0:X1], cv2.COLOR_RGB2BGR)
    mask = np.zeros(sub.shape[:2], np.uint8); bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    rect = (x0 - X0 - 2, y0 - Y0 - 2, (x1 - x0) + 4, (y1 - y0) + 4)
    cv2.grabCut(sub, mask, rect, bgd, fgd, 8, cv2.GC_INIT_WITH_RECT)
    if k == 'table':   # Fuss des Tischs hat Bodenfarbe: als wahrscheinlich Vordergrund vorgeben und neu rechnen
        hint = np.zeros_like(mask); ox, oy = X0, Y0
        cv2.rectangle(hint, (533 - ox, 585 - oy), (565 - ox, 636 - oy), 1, -1); cv2.ellipse(hint, (549 - ox, 632 - oy), (42, 13), 0, 0, 360, 1, -1)
        mask[(hint == 1) & (mask != 1)] = 3; cv2.rectangle(hint, (543 - ox, 595 - oy), (555 - ox, 630 - oy), 2, -1); mask[hint == 2] = 1
        cv2.grabCut(sub, mask, None, bgd, fgd, 5, cv2.GC_INIT_WITH_MASK)
    m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros_like(m)
    if n > 1:
        big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
        for i in range(1, n):
            if i == big or st[i, cv2.CC_STAT_AREA] > 400: keep[lab == i] = 255
    ff = keep.copy(); h, w = keep.shape; mm = np.zeros((h + 2, w + 2), np.uint8); cv2.floodFill(ff, mm, (0, 0), 255); keep = keep | cv2.bitwise_not(ff)
    keep = cv2.GaussianBlur(keep, (3, 3), 0.8)
    cv2.imwrite('/home/claude/work/wohnhaus/m_' + k + '.png', keep)
    return Image.fromarray(np.dstack([im[Y0:Y1, X0:X1], keep]), 'RGBA').crop(Image.fromarray(keep).getbbox())
out = Image.fromarray(clean).convert('RGBA')
def shadow(img, x, y, sx=1.0):   # weicher Schatten unter dem Möbel
    a = np.array(img)[:, :, 3]; h, w = a.shape
    sh = Image.new('L', (w + 40, 34), 0); s = np.zeros((34, w + 40), np.uint8); cv2.ellipse(s, ((w + 40) // 2, 17), (int(w * 0.5 * sx), 10), 0, 0, 360, 120, -1)
    s = cv2.GaussianBlur(s, (0, 0), 6); lay = Image.new('RGBA', (w + 40, 34), (40, 20, 5, 0)); lay.putalpha(Image.fromarray(s))
    out.alpha_composite(lay, (x - 20, y + h - 22))
def place(k, scale, x, y=None, bottom=None, sh=True, sx=1.0):
    o = cutout(k); o = o.resize((round(o.width * scale), round(o.height * scale)), Image.LANCZOS)
    if bottom is not None: y = bottom - o.height
    if sh: shadow(o, x, y, sx)
    out.alpha_composite(o, (x, y)); return (x, y, x + o.width, y + o.height)
# 3) Teppich aus dem Gasthauszimmer (Tisch darauf entfernt: Mitte aus den freien Streifen daneben)
z = np.array(Image.open('/home/claude/neorinth-rpg/public/sprites/gasthaus_zimmer.webp').convert('RGB'))
rug = z[552:734, 575:963].copy(); rw = rug.shape[1]
strip = rug[:, 98:116].copy()
for xx in range(116, 272): rug[:, xx] = strip[:, (xx - 116) % strip.shape[1]]
# Muster in der Mitte ist schlicht: weiche Kanten der Kopie
rugi = Image.fromarray(rug).resize((round(rw * 0.80), round(rug.shape[0] * 0.80)), Image.LANCZOS)
ra = Image.new('L', rugi.size, 255); rugi.putalpha(ra)
rx, ry = 549 - rugi.width // 2, 548
sl = Image.new('RGBA', (rugi.width + 16, rugi.height + 16), (30, 15, 5, 0)); s = np.zeros((rugi.height + 16, rugi.width + 16), np.uint8); s[8:-8, 8:-8] = 90; s = cv2.GaussianBlur(s, (0, 0), 4); sl.putalpha(Image.fromarray(s)); out.alpha_composite(sl, (rx - 6, ry - 2))
out.alpha_composite(rugi, (rx, ry))
# 4) Fahnen aus dem Laden auf die grossen Wandfelder
l = np.array(Image.open('/home/claude/neorinth-rpg/public/sprites/laden_innen.webp').convert('RGB'))
ban = l[26:170, 402:471].astype(np.int16)
bg = np.array([235, 215, 185]); dist = np.abs(ban - bg).max(axis=2)
wood = (ban[:, :, 0] > ban[:, :, 2] + 40) & (ban[:, :, 2] < 120) & ~((ban[:, :, 0] > 170) & (ban[:, :, 1] > 130))
bm = ((dist > 45) & ~wood).astype(np.uint8) * 255
bm = cv2.morphologyEx(bm, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(bm)
big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); bm = np.where(lab == big, 255, 0).astype(np.uint8)
ffm = bm.copy(); hh, ww = bm.shape; m2 = np.zeros((hh + 2, ww + 2), np.uint8); cv2.floodFill(ffm, m2, (0, 0), 255); bm = bm | cv2.bitwise_not(ffm)
bm = cv2.GaussianBlur(bm, (3, 3), 0.7)
bani = Image.fromarray(np.dstack([ban.astype(np.uint8), bm]), 'RGBA'); bani = bani.resize((round(bani.width * 1.15), round(bani.height * 1.15)), Image.LANCZOS)
for cx in (195, 1185):
    out.alpha_composite(bani, (cx - bani.width // 2, 44))
# 5) Möbel grösser und an die Wand
place('bed', 1.12, 116, bottom=480)
place('shelf', 1.45, 975, bottom=392)
place('chest', 1.18, 1146, bottom=394)
place('table', 1.15, 549 - round(130 * 1.15) // 2, bottom=660, sx=0.8)
place('shelfL', 1.42, 112, bottom=992)
place('shelfR', 1.42, 1290 - round(124 * 1.42), bottom=992)
out.convert('RGB').save('/home/claude/work/wohnhaus/wohnhaus_innen.png')
print('ok')
