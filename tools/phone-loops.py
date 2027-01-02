#!/usr/bin/env python3
"""The moving paintings as a phone plays them (claude/phone-lite-for-4.1.md). The page decodes these itself (WebCodecs, __loop in
lab/index.html), so there is no video player to start, stop or resume.
  lab/loops/<name>.bin         640 wide at most, H.264 baseline, no reordering, a full frame every second. Starts at the frame that makes
                               the best still (T) and runs round to it again. Layout: 4 bytes header length, JSON header, the frames.
  lab/stills/phone/<name>.jpg  its first frame, which hangs there until the visitor faces it
Run again when a film changes:  python3 tools/phone-loops.py [name ...]"""
import base64, json, pathlib, struct, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / 'lab/loops'; ST = ROOT / 'lab/stills/phone'
T = {'demon': 2.8, 'flowstate': .79, 'freq': 2.17, 'iao': 3.64, 'lahgo': 2.71, 'lc500': 4.3, 'r34': 4.0, 'redbull': 1.43, 'rx': 4.09, 'rz': 4.3}
OUT.mkdir(parents=True, exist_ok=True); ST.mkdir(parents=True, exist_ok=True); total = 0
def probe(f, k): return subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', k, '-of', 'csv=p=0', str(f)], capture_output=True, text=True, check=True).stdout.strip().split(',')
for d in ('wall2', 'adv'):
    for f in sorted((ROOT / 'media' / d).glob('*.mp4')):
        n = f.stem
        if sys.argv[1:] and n not in sys.argv[1:]: continue
        a, b = map(int, probe(f, 'stream=r_frame_rate')[0].split('/')); fps = a / b; t = T.get(n, 0)
        scale = "scale='trunc(min(640,iw)/2)*2':-2,format=yuv420p"
        vf = f"[0:v]{scale}[v]" if not t else f"[0:v]split[a][b];[a]trim=start={t},setpts=PTS-STARTPTS[x];[b]trim=end={t},setpts=PTS-STARTPTS[y];[x][y]concat=n=2:v=1,{scale}[v]"
        with tempfile.TemporaryDirectory() as tmp:
            h = pathlib.Path(tmp) / 'a.h264'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-filter_complex', vf, '-map', '[v]', '-an', '-r', f'{a}/{b}', '-c:v', 'libx264', '-profile:v', 'baseline', '-preset', 'veryslow', '-crf', '25', '-maxrate', '1400k', '-bufsize', '2800k',
                '-x264-params', f'keyint={round(fps)}:scenecut=0:bframes=0:ref=2:slices=1:aud=1:repeat-headers=1', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', str(h)], check=True)
            raw = h.read_bytes(); w, hh = map(int, probe(h, 'stream=width,height'))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(h), '-frames:v', '1', '-q:v', '3', str(ST / (n + '.jpg'))], check=True)
        nals = [x[:-1] if x.endswith(b'\0') else x for x in raw.replace(b'\0\0\0\1', b'\0\0\1').split(b'\0\0\1')[1:]]
        sps = next(x for x in nals if x[0] & 31 == 7); pps = next(x for x in nals if x[0] & 31 == 8); fr = []
        for x in nals:
            k = x[0] & 31
            if k in (1, 5): fr.append((k == 5, struct.pack('>I', len(x)) + x))
        avcc = bytes([1, sps[1], sps[2], sps[3], 0xff, 0xe1]) + struct.pack('>H', len(sps)) + sps + b'\1' + struct.pack('>H', len(pps)) + pps
        head = json.dumps({'c': 'avc1.%02x%02x%02x' % (sps[1], sps[2], sps[3]), 'w': w, 'h': hh, 'fps': round(fps, 4), 'd': base64.b64encode(avcc).decode(), 'k': [i for i, x in enumerate(fr) if x[0]], 's': [len(x[1]) for x in fr]}, separators=(',', ':')).encode()
        out = struct.pack('>I', len(head)) + head + b''.join(x[1] for x in fr); (OUT / (n + '.bin')).write_bytes(out); total += len(out)
        print(f'{n:12s} {w}x{hh} {len(fr):4d} frames {len(out)/1e6:.2f} MB (was {f.stat().st_size/1e6:.2f})')
print(f'total {total/1e6:.1f} MB')
