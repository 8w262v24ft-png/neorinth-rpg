import json, numpy as np, cv2, sys
from PIL import Image
from scipy import ndimage
D = sys.argv[1]; N = sys.argv[2] if len(sys.argv) > 2 else 'magierin'
meta = json.load(open(f'{D}/{N}.json'))
A = np.array(Image.open(f'{D}/{N}_full.png')).astype(float)
R = np.array(Image.open(f'{D}/{N}_haar_raw.png')).astype(float) / 255
out = np.zeros_like(R)
for k, (x, y, w, h, ax, ay) in meta['f'].items():
  if k.startswith('fx'): continue
  r = R[y:y+h, x:x+w]; al = A[y:y+h, x:x+w, 3] / 255
  core = (r > 0.5) & (al > 0.9)
  lab, n = ndimage.label(core)
  if not n: continue
  sizes = ndimage.sum(core, lab, range(1, n + 1))
  big = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 150])
  if not big.any(): big = np.isin(lab, [int(np.argmax(sizes)) + 1])
  near = ndimage.binary_dilation(big, iterations=12)
  keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 10 or (s >= 4 and near[lab == i + 1].any())]) | big
  allowed = ndimage.binary_dilation(keep, iterations=2)
  m = r * allowed
  out[y:y+h, x:x+w] = m
Image.fromarray((out * 255).astype(np.uint8)).save(f'{D}/{N}_haar.png')
