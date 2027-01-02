#!/usr/bin/env python3
"""The stills a phone shows in place of each moving painting until the visitor faces it (claude/phone-lite-for-4.1.md, change 2).
Each is the exact frame its film then starts from, so the start does not show. T: the second, where the first frame is no good as a
picture (the same list is __LT in lab/index.html). Run again when a film changes:  python3 tools/phone-stills.py"""
import pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / 'lab/stills/phone'
T = {'demon': 2.8, 'flowstate': .79, 'freq': 2.17, 'iao': 3.64, 'lahgo': 2.71, 'lc500': 4.3, 'r34': 4.0, 'redbull': 1.43, 'rx': 4.09, 'rz': 4.3}
OUT.mkdir(parents=True, exist_ok=True)
for d in ('wall2', 'adv'):
    for f in sorted((ROOT / 'media' / d).glob('*.mp4')):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(T.get(f.stem, 0)), '-i', str(f), '-frames:v', '1', '-vf', "scale='min(640,iw)':-2", '-q:v', '4', str(OUT / (f.stem + '.jpg'))], check=True)
