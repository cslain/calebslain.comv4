# python3 pack.py <bake dir> <noise.webp> <out dir> : packs the baked strips into one picture (with gutters) and shrinks the noise
import sys, json, numpy as np
from PIL import Image
d, noise, out = sys.argv[1:4]
m = json.load(open(d + '/meta.json'))
W, G = 2048, 8
items = {}
for kind, key in (('sky', 'sky'), ('layer', 'layers')):
    for i, s in enumerate(m[key]):
        a = np.frombuffer(open(f'{d}/{kind}{i}.rgba', 'rb').read(), np.uint8).reshape(s['h'], s['w'], 4)[::-1].copy()
        if kind == 'sky': a[..., 3] = 255
        items[s['name']] = (a, s, kind == 'layer')
rows = [['mtE'], ['mtW'], ['nearE', 'nearW'], ['farE', 'farW', 'skyE', 'skyW']]
H = sum(items[r[0]][0].shape[0] for r in rows) + G * (len(rows) - 1)
atlas = np.zeros((H, W, 4), np.uint8); reg = {}; y = 0
for r in rows:
    x = 0 if len(r) == 1 else G
    for n in r:
        a, s, wrap = items[n]; h, w = a.shape[:2]
        atlas[y:y + h, x:x + w] = a
        if len(r) > 1:   # gutters: a strip that repeats gets its own other end, the rest their edge
            atlas[y:y + h, x - G:x] = a[:, -G:] if wrap else a[:, :1]
            atlas[y:y + h, x + w:x + w + G] = a[:, :G] if wrap else a[:, -1:]
        reg[n] = [x, y, w, h, s.get('a0', s.get('D')), s.get('a1', 0), s['s0'], s['s1']]
        x += w + 2 * G
    if y + h + G <= H: atlas[y + h:y + h + G] = atlas[y + h - 1:y + h]   # below each row, its last line (sky rows: the horizon; shore rows: clear)
    y += h + G
Image.fromarray(atlas, 'RGBA').save(out + '/lake-phone.webp', quality=int(sys.argv[4]) if len(sys.argv) > 4 else 82, method=6, exact=True)
n = Image.open(noise).convert('RGB').resize((256, 256), Image.BOX)
n.save(out + '/lake-phone-noise.webp', quality=80, method=6)
print(json.dumps({'size': [W, H], 'regions': reg}, indent=0))
