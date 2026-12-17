#!/usr/bin/env python3
"""Split data/gallery2.json into a small index plus one picture file per painting.

The 5 MB gallery file is a list of {"k": "img.<name>", "v": "data:image/jpeg;base64,..."} entries (24 pictures, 4.99 MB of base64
that is 3.74 MB of JPEG) plus a few small "meta.*" and "films.*" entries. The page reads the list into {meta, img, films, statues}
and hands `img` to a function that does `new Image().src = value`, so a plain URL works there as well as a data URL.

This tool writes, into a scratch folder (never into data/):

    <out>/gallery-index.json   same list and order as the source; every "img.*" value is a URL string ("data/pics/<name>.<ext>")
    <out>/pics/<name>.<ext>    one file per picture
    <out>/manifest.json        per picture: file, bytes, width, height, tier, sha256 of the original JPEG bytes

Tiers (assumption, from where the page uses each picture; the check does not depend on it):
    hall    the five wall paintings and the thirteen film posters (needed to build the hall)
    train   the train's window panorama, ground and tree layers (needed once a visitor is in or at the train)
    desert  the desert room's sky panorama

Formats:
    jpg   the original JPEG bytes, unchanged (default). Wire size equals the gzipped base64 file, so nothing is saved in bytes;
          what changes is that pictures are separate, cacheable, loadable in parallel and in an order of the page's choosing.
    webp / avif   re-encoded (--quality, optional --scale for a phone-size copy). Smaller, not byte-identical by design.

    python3 tools/split-gallery.py --out /tmp/gallery-split                 # byte-identical split
    python3 tools/split-gallery.py --out /tmp/gallery-split-webp --format webp --quality 80
    python3 tools/split-gallery.py --out /tmp/gallery-phone --format webp --phone --check   # phone copy: big pictures halved like the page does
    python3 tools/split-gallery.py --out /tmp/gallery-split --check         # build, then verify against the source
    python3 tools/split-gallery.py --out /tmp/gallery-split --check-only    # verify an existing split

--check passes only if every picture in the source is in the split exactly once, nothing else is, the non-picture entries and the
entry order are untouched, no data: URL is left in the index, and (jpg) every file is byte for byte the decoded original; for
webp/avif every file decodes to the same width and height (after --scale) and a picture close to the original (PSNR >= 33 dB).
"""
import argparse, base64, hashlib, io, json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFAULT_SRC = os.path.join(ROOT, 'data', 'gallery2.json')
TIER_TRAIN = {'train_pano', 'train_ground', 'train_trees', 'train_trees_a'}
TIER_DESERT = {'pano', 'pano_a'}
EXT = {'jpg': 'jpg', 'webp': 'webp', 'avif': 'avif'}
PSNR_MIN = 33.0


def tier(name):
    return 'train' if name in TIER_TRAIN else 'desert' if name in TIER_DESERT else 'hall'


def load_source(path):
    with open(path, 'rb') as f:
        raw = f.read()
    data = json.loads(raw)
    if not isinstance(data, list):
        raise SystemExit('source is not a list of {k, v} entries')
    return data


def decode_data_url(v):
    head, _, body = v.partition(',')
    if not head.startswith('data:image/') or ';base64' not in head:
        raise SystemExit('unexpected picture value: ' + head[:40])
    return base64.b64decode(body, validate=True)


def inside(path, folder):
    p, f = os.path.realpath(path), os.path.realpath(folder)
    return p == f or p.startswith(f + os.sep)


def scale_for(w, h, scale, scale_min):
    """The factor applied to a w x h picture: --scale, but only for pictures whose longer side is at least --scale-min."""
    return scale if scale and scale != 1 and max(w, h) >= scale_min else 1


def scaled_size(w, h, scale, scale_min):
    f = scale_for(w, h, scale, scale_min)
    return (max(1, round(w * f)), max(1, round(h * f))) if f != 1 else (w, h)


def encode(jpeg, fmt, quality, scale, scale_min):
    from PIL import Image
    im = Image.open(io.BytesIO(jpeg))
    im.load()
    sz = scaled_size(im.width, im.height, scale, scale_min)
    if sz != im.size:
        im = im.resize(sz, Image.LANCZOS)
    buf = io.BytesIO()
    if fmt == 'webp':
        im.save(buf, 'WEBP', quality=quality, method=6)
    else:
        im.save(buf, 'AVIF', quality=quality, speed=6)
    return buf.getvalue(), im.width, im.height


def jpeg_size(jpeg):
    from PIL import Image
    return Image.open(io.BytesIO(jpeg)).size


def build(src, out, fmt, quality, scale, scale_min, prefix):
    data = load_source(src)
    pics = os.path.join(out, 'pics')
    os.makedirs(pics, exist_ok=True)
    index, manifest = [], {}
    for e in data:
        k, v = e['k'], e['v']
        if not k.startswith('img.'):
            index.append(e)
            continue
        name = k[4:]
        jpeg = decode_data_url(v)
        if fmt == 'jpg':
            body = jpeg
            w, h = jpeg_size(jpeg)
        else:
            body, w, h = encode(jpeg, fmt, quality, scale, scale_min)
        fn = f'{name}.{EXT[fmt]}'
        with open(os.path.join(pics, fn), 'wb') as f:
            f.write(body)
        manifest[name] = {'file': 'pics/' + fn, 'bytes': len(body), 'w': w, 'h': h, 'tier': tier(name),
                          'sourceBytes': len(jpeg), 'sourceSha256': hashlib.sha256(jpeg).hexdigest()}
        index.append({'k': k, 'v': prefix + fn})
    with open(os.path.join(out, 'gallery-index.json'), 'w') as f:
        json.dump(index, f, separators=(',', ':'))
    with open(os.path.join(out, 'manifest.json'), 'w') as f:
        json.dump({'format': fmt, 'quality': quality if fmt != 'jpg' else None, 'scale': scale if fmt != 'jpg' else 1,
                   'scaleMin': scale_min if fmt != 'jpg' else 0, 'prefix': prefix, 'pictures': manifest}, f, indent=1)
    return index, manifest


def psnr(a, b):
    import itertools
    from PIL import Image
    a = a.convert('RGB'); b = b.convert('RGB')
    if a.size != b.size:   # a scaled copy: compare at the copy's size
        a = a.resize(b.size, Image.LANCZOS)
    pa, pb = a.tobytes(), b.tobytes()
    se = sum((x - y) ** 2 for x, y in zip(pa[::7], pb[::7])) / max(1, len(pa[::7]))
    return 99.0 if se == 0 else 10 * math.log10(255 * 255 / se)


def check(src, out):
    """Return a list of problems (empty means the split holds exactly the source's pictures)."""
    from PIL import Image
    bad = []
    data = load_source(src)
    try:
        index = json.load(open(os.path.join(out, 'gallery-index.json')))
        man = json.load(open(os.path.join(out, 'manifest.json')))
    except Exception as ex:
        return [f'cannot read the split: {ex}']
    fmt, scale, scale_min, prefix = man['format'], man.get('scale') or 1, man.get('scaleMin') or 0, man['prefix']
    if len(index) != len(data):
        bad.append(f'index has {len(index)} entries, source {len(data)}')
    seen = set()
    for i, (s, x) in enumerate(zip(data, index)):
        if s['k'] != x['k']:
            bad.append(f'entry {i}: key {x["k"]} where the source has {s["k"]} (order or content changed)')
            continue
        if not s['k'].startswith('img.'):
            if s != x:
                bad.append(f'entry {s["k"]} was changed')
            continue
        name = s['k'][4:]
        seen.add(name)
        v = x['v']
        if not isinstance(v, str) or v.startswith('data:'):
            bad.append(f'{name}: index still holds a data URL or a non-string')
            continue
        fn = v[len(prefix):] if v.startswith(prefix) else None
        m = man['pictures'].get(name)
        if fn is None or m is None or m['file'] != 'pics/' + fn:
            bad.append(f'{name}: index value {v!r} does not match the manifest')
            continue
        path = os.path.join(out, m['file'])
        if not os.path.isfile(path):
            bad.append(f'{name}: file {m["file"]} is missing')
            continue
        body = open(path, 'rb').read()
        if len(body) != m['bytes']:
            bad.append(f'{name}: file is {len(body)} bytes, manifest says {m["bytes"]}')
        orig = decode_data_url(s['v'])
        if hashlib.sha256(orig).hexdigest() != m['sourceSha256']:
            bad.append(f'{name}: the source picture differs from the one the split was made from')
        if fmt == 'jpg':
            if body != orig:
                bad.append(f'{name}: file is not byte for byte the original JPEG')
        else:
            try:
                a, b = Image.open(io.BytesIO(orig)), Image.open(io.BytesIO(body))
                a.load(); b.load()
            except Exception as ex:
                bad.append(f'{name}: cannot decode ({ex})')
                continue
            ew, eh = scaled_size(a.width, a.height, scale, scale_min)
            if b.size != (ew, eh):
                bad.append(f'{name}: size {b.size} where {(ew, eh)} was expected')
            p = psnr(a, b)
            if p < PSNR_MIN:
                bad.append(f'{name}: picture drifted, PSNR {p:.1f} dB under {PSNR_MIN}')
    for name in man['pictures']:
        if name not in seen:
            bad.append(f'{name}: in the manifest but not in the source')
    extra = set(os.listdir(os.path.join(out, 'pics'))) - {m['file'][5:] for m in man['pictures'].values()}
    if extra:
        bad.append(f'stray files in pics/: {sorted(extra)}')
    return bad


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--src', default=DEFAULT_SRC)
    ap.add_argument('--out', required=True, help='scratch folder (refused if it is inside data/)')
    ap.add_argument('--format', choices=list(EXT), default='jpg')
    ap.add_argument('--quality', type=int, default=80, help='webp/avif quality (default 80)')
    ap.add_argument('--scale', type=float, default=1.0, help='resize factor for webp/avif, 0.5 for a phone-size copy (default 1)')
    ap.add_argument('--scale-min', type=int, default=0, help='resize only pictures whose longer side is at least this many pixels (default 0: all)')
    ap.add_argument('--phone', action='store_true', help='shorthand for --scale 0.5 --scale-min 1024: what the page itself does to big pictures on a phone (function iv), done once on the server')
    ap.add_argument('--prefix', default='data/pics/', help='URL prefix written into the index (default data/pics/)')
    ap.add_argument('--check', action='store_true', help='after building, verify the split against the source')
    ap.add_argument('--check-only', action='store_true', help='verify an existing split without building')
    a = ap.parse_args()
    if a.phone:
        a.scale, a.scale_min = 0.5, 1024
    if inside(a.out, os.path.join(ROOT, 'data')):
        raise SystemExit('refusing to write into data/; use a scratch folder')
    if not a.check_only:
        index, man = build(a.src, a.out, a.format, a.quality, a.scale, a.scale_min, a.prefix)
        tot = {}
        for m in man.values():
            t = tot.setdefault(m['tier'], [0, 0, 0])
            t[0] += 1; t[1] += m['bytes']; t[2] += m['sourceBytes']
        idx = os.path.getsize(os.path.join(a.out, 'gallery-index.json'))
        print(f'wrote {len(man)} pictures and an index of {idx} bytes to {a.out}')
        for k in ('hall', 'train', 'desert'):
            if k in tot:
                print(f'  {k:7s} {tot[k][0]:2d} pictures {tot[k][1]:9d} bytes (original JPEG {tot[k][2]:9d})')
        print(f'  total   {sum(m["bytes"] for m in man.values()):9d} bytes (original JPEG {sum(m["sourceBytes"] for m in man.values())})')
    if a.check or a.check_only:
        bad = check(a.src, a.out)
        if bad:
            print('CHECK FAILED')
            for b in bad:
                print('  ' + b)
            sys.exit(1)
        print('check passed: the split holds exactly the same pictures as the source')


if __name__ == '__main__':
    main()
