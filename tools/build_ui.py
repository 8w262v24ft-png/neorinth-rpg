# Baut die UI-Grafiken aus dem Floria-UI-Paket (Ordner als Argument) nach public/sprites/ui_*.webp
import sys, numpy as np
from PIL import Image
SRC = sys.argv[1]; OUT = '/home/claude/neorinth-rpg/public/sprites/'
def load(n): return Image.open(f'{SRC}/{n}.png').convert('RGBA')
def crop(im, pad=2):
    a = np.array(im)[:, :, 3]; ys, xs = np.where(a > 8)
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + 1 + pad), min(im.height, ys.max() + 1 + pad)))
def save(im, name, scale=None, size=None):
    if scale: im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(OUT + name + '.webp', 'WEBP', quality=90, method=6); print(name, im.size)
    return im
# Panel: Edelstein oben aus dem Rahmen nehmen (eigenes Bild), damit der Rand als 9-Slice ohne Verzerrung dehnbar ist
p = crop(load('08-Panel-Leer'), 0); P = np.array(p).copy()
W = P.shape[1]; cx = W // 2
x0, x1 = 270, W - 270          # Bereich mit Schnörkel und Edelstein
strip = P[:, 200:270].copy()     # schlichtes Randstück links davon
clean = P.copy()
for x in range(x0, x1): clean[:200, x] = strip[:200, (x - x0) % strip.shape[1]]
# glätten: Zeilen-Mittel des Streifens statt Wiederholung (keine Musterwiederholung sichtbar)
YC = 200   # Zeile unter dem Schmuck: Innenfläche dort als Vorlage (behält den hellen Schein in der Mitte)
mean = strip[:YC + 1].astype(np.float32).mean(axis=1)            # (YC+1, 4)
ref = P[YC, x0:x1].astype(np.float32)
for y in range(YC):
    m = mean[y]
    if m[3] < 8 or m[0] > m[2] * 0.9:   # durchsichtig oder Goldrand: schlichter Streifen
        clean[y, x0:x1] = m.astype(np.uint8)
    else:                               # Innenfläche: Spalte von unten, Helligkeit wie der Streifen
        src = P[y + YC, x0:x1].astype(np.float32); ms = P[y + YC, 200:270].astype(np.float32).mean(axis=0)
        r = (m[:3] + 1) / (ms[:3] + 1); v = src.copy(); v[:, :3] = np.clip(src[:, :3] * r, 0, 255); v[:, 3] = m[3]
        clean[y, x0:x1] = v.astype(np.uint8)
# weiche Übergänge an den Seiten
for k in range(24):
    w = (k + 1) / 25
    for xx in (x0 + k, x1 - 1 - k):
        clean[:YC, xx] = (clean[:YC, xx] * w + P[:YC, xx] * 0 + clean[:YC, xx] * 0).astype(np.uint8) if False else clean[:YC, xx]
gem = P[:200, x0:x1].astype(np.int16); base = clean[:200, x0:x1].astype(np.int16)
d = np.abs(gem[:, :, :3] - base[:, :, :3]).max(axis=2)
alpha = np.clip((d - 10) * 8, 0, 255).astype(np.uint8)
alpha = np.maximum(alpha, (P[:200, x0:x1, 3] > 8) & (clean[:200, x0:x1, 3] < 8)) * 1
g = P[:200, x0:x1].copy(); g[:, :, 3] = np.where(clean[:200, x0:x1, 3] < 8, P[:200, x0:x1, 3], alpha)
gi = crop(Image.fromarray(g), 1)
save(Image.fromarray(clean), 'ui_panel', 0.5); save(gi, 'ui_gem', 0.5)
for n, k in [('09-Button-Normal-Leer', 'ui_btn'), ('10-Button-Primaer-Leer', 'ui_btn_main'), ('11-Button-Ausgewaehlt-Leer', 'ui_btn_sel'), ('15-Eingabefeld-Leer', 'ui_input')]:
    save(crop(load(n)), k, 0.25)
save(crop(load('12-HUD-Leer')), 'ui_hud', 0.3)
# Balken: vier Stück untereinander (leer, rot, blau, gold)
b = load('13-Statusbalken'); A = np.array(b)[:, :, 3] > 8; rows = np.where(A.any(axis=1))[0]
groups = np.split(rows, np.where(np.diff(rows) > 5)[0] + 1)
for grp, k in zip(groups, ['ui_bar', 'ui_bar_hp', 'ui_bar_mp', 'ui_bar_gold']):
    save(crop(b.crop((0, grp[0], b.width, grp[-1] + 1))), k, 0.3)
# Symbole 4x4
s = load('14-Symbole'); names = ['krieger', 'magier', 'priester', 'schurke', 'status', 'items', 'karte', 'spieler', 'rang', 'wallet', 'hilfe', 'chat', 'menu', 'muenze', 'held', 'heldin']
cw, ch = s.width / 4, s.height / 4
for i, n in enumerate(names):
    c = crop(s.crop((int(i % 4 * cw), int(i // 4 * ch), int((i % 4 + 1) * cw), int((i // 4 + 1) * ch))), 4)
    m = max(c.size); sq = Image.new('RGBA', (m, m)); sq.alpha_composite(c, ((m - c.width) // 2, (m - c.height) // 2))
    save(sq, 'ui_i_' + n, size=(96, 96))
