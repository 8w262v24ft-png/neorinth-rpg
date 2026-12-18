# Neue 16-Bild-Effekte (auf Schwarz) in die Figuren-Atlanten einsetzen, alte Effekte umfärben
import json, sys, numpy as np
from PIL import Image
FX = '/home/claude/mage/fx'
def cut_fx(path, target_w=215):
  a = np.array(Image.open(path).convert('RGB')); H, W = a.shape[:2]; ch, cw = H / 4, W / 4
  cells = [a[int(j*ch):int((j+1)*ch), int(i*cw):int((i+1)*cw)] for j in range(4) for i in range(4)]
  h0 = min(c.shape[0] for c in cells); w0 = min(c.shape[1] for c in cells); cells = [c[:h0, :w0] for c in cells]
  L = np.max([c.max(2) for c in cells], 0) > 14          # Vereinigung aller Bilder: gemeinsamer Ausschnitt -> Bewegung bleibt erhalten
  ys, xs = np.where(L); y0, y1, x0, x1 = max(0, ys.min()-4), min(h0, ys.max()+5), max(0, xs.min()-4), min(w0, xs.max()+5)
  sc = target_w / (x1 - x0); cx, cy = w0 / 2 - x0, h0 / 2 - y0   # Anker = Zellmitte
  out = []
  for c in cells:
    im = Image.fromarray(c[y0:y1, x0:x1]).convert('RGBA'); w, h = round(im.width*sc), round(im.height*sc)
    out.append((im.resize((w, h), Image.LANCZOS), cx*sc, cy*sc))
  return out
def tint(im, col):   # Helligkeit behalten, Farbe ersetzen (für additive Effekte auf Schwarz)
  a = np.array(im).astype(float); L = (a[..., :3] @ [0.299, 0.587, 0.114]) / 255
  c = np.array(col, float); base = c[None, None] * np.clip(L * 1.5, 0, 1)[..., None]
  w = np.clip((L - 0.55) / 0.45, 0, 1)[..., None]; rgb = base * (1 - w) + 255 * w
  a[..., :3] = rgb; return Image.fromarray(a.clip(0, 255).astype(np.uint8))
BLUE, GOLD = (70, 140, 255), (255, 190, 70)
PLAN = {
  'magierin': ('v3', {'fx_burst': 'magie.png'}, BLUE, ['fx_orb', 'fx_circle']),
  'magier': ('v3m', {'fx_burst': 'magie.png'}, BLUE, ['fx_orb', 'fx_circle']),
  'priesterin': ('v3pw', {'fx_burst': 'heilig.png'}, GOLD, ['fx_orb', 'fx_circle']),
  'priester': ('v3pm', {'fx_burst': 'heilig.png'}, GOLD, ['fx_orb', 'fx_circle']),
  'schurkin': ('v3sw', {'fx_slash': 'schurke.png'}, BLUE, ['fx_orb', 'fx_circle', 'fx_burst']),
  'schurke': ('v3sm', {'fx_slash': 'schurke.png'}, BLUE, ['fx_orb', 'fx_circle', 'fx_burst']),
  'kriegerin': ('v3kw', {'fx_slash': 'krieger.png'}, None, []),
  'krieger': ('v3km', {'fx_slash': 'krieger.png'}, None, []),
}
cache = {}
for N, (d, new, col, retint) in PLAN.items():
  D = f'/home/claude/mage/{d}'
  meta = json.load(open(f'{D}/{N}.json')); A = Image.open(f'{D}/{N}_full.png').convert('RGBA'); M = Image.open(f'{D}/{N}_haar.png').convert('L')
  frames = {}
  for k, f in meta['f'].items():
    if any(k.startswith(n + '_') for n in new): continue          # wird ersetzt
    im = A.crop((f[0], f[1], f[0]+f[2], f[1]+f[3])); mm = M.crop((f[0], f[1], f[0]+f[2], f[1]+f[3]))
    if col and any(k.startswith(n + '_') for n in retint): im = tint(im, col)
    frames[k] = (im, f[4], f[5], mm)
  for name, src in new.items():
    if src not in cache: cache[src] = cut_fx(f'{FX}/{src}', 215 if name == 'fx_burst' else 190)
    for i, (im, ax, ay) in enumerate(cache[src]): frames[f'{name}_{i}'] = (im, ax, ay, None)
    meta['a'][name] = [f'{name}_{i}' for i in range(16)]
  WMAX = 2048; x = y = rh = 0; out = {}
  for k, (im, ax, ay, mm) in frames.items():
    if x + im.width > WMAX: x = 0; y += rh + 2; rh = 0
    out[k] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]; x += im.width + 2; rh = max(rh, im.height)
  A2 = Image.new('RGBA', (WMAX, y + rh)); M2 = Image.new('L', A2.size, 0)
  for k, (im, ax, ay, mm) in frames.items():
    A2.paste(im, tuple(out[k][:2]))
    if mm is not None: M2.paste(mm, tuple(out[k][:2]))
  meta['f'] = out
  A2.save(f'{D}/{N}_fx_full.png'); M2.save(f'{D}/{N}_fx_haar.png'); json.dump(meta, open(f'{D}/{N}_fx.json', 'w'), separators=(',', ':'))
  print(N, A2.size)
