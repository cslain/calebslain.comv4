#!/usr/bin/env python3
"""Reads the JSON files written by tools/phone-load-measure.mjs and prints the numbers that matter: when ENTER appears, when the
gallery data (the paintings) is in, when the white gallery's films have arrived, and how many megabytes came before ENTER, by group.

    python3 tools/phone-load-summary.py run1.json [run2.json ...]        # one table per run
    python3 tools/phone-load-summary.py --groups run1.json               # add the per-group table
    python3 tools/phone-load-summary.py --stages run1.json               # add a table of what started in each stage (load, Enter, walks)

Read only. Times are seconds from navigation, as seen by the headless browser on an emulated line; they include the browser's own work
(software drawing is slow), so the network facts (bytes, order, what waits on what) are the reliable part.
"""
import collections, json, sys

GROUPS = [('page', lambda u: u.startswith(('lab/index.html', 'index.html'))), ('fonts', lambda u: 'fonts.' in u),
          ('white gallery films', lambda u: u.startswith('media/adv/')), ('gallery data', lambda u: u.startswith('data/gallery')),
          ('door glyph atlas', lambda u: 'atlas.webp' in u), ('hall films', lambda u: u.startswith('media/wall2/')),
          ('train paintings', lambda u: u.startswith('media/train/')), ('radio', lambda u: u.startswith('media/radio/')),
          ('About film', lambda u: u.startswith('media/films/about')), ('piano', lambda u: u.startswith('media/piano/') or 'metronome' in u),
          ('door scripts and three.js', lambda u: u.startswith('lab/worx/') or u.startswith('three:') or '/__three/' in u),
          ('lake pictures', lambda u: u.startswith('media/alpine/')), ('sphere room', lambda u: u.startswith('sphere/'))]


def group(u):
    for name, f in GROUPS:
        if f(u):
            return name
    return 'other'


def local(requests):
    """Own-site requests, first fetch of each address (a repeat is the browser asking again, usually served from its cache)."""
    seen, out = set(), []
    for r in sorted(requests, key=lambda r: r['start']):
        if r['url'].startswith('http') and '/__three/' not in r['url']:
            continue
        r['url'] = r['url'].split('?')[0] if r['url'].startswith('http') else r['url']
        if r['url'] in seen:
            continue
        seen.add(r['url'])
        out.append(r)
    return out


def milestones(d):
    R, pm = local(d['requests']), d['pageMarks']
    of = lambda g: [r for r in R if group(r['url']) == g]
    ends = lambda rs: [r['end'] for r in rs if r.get('end') is not None]
    adv, hall, data, page = of('white gallery films'), of('hall films'), of('gallery data'), of('page')
    enter = pm.get('enterReady')
    m = {'ENTER shown': enter, 'page arrived': max(ends(page)) if ends(page) else None,
         'data asked': min(r['start'] for r in data) if data else None, 'data in (paintings decoded)': pm.get('paintData'),
         'hall films first / last': (min(ends(hall)), max(ends(hall))) if hall else None,
         'white films first / last': (min(ends(adv)), max(ends(adv))) if adv else None,
         'white films asked (first)': min(r['start'] for r in adv) if adv else None}
    m['MB arrived before ENTER'] = round(sum(r['bytes'] for r in R if r.get('end') is not None and enter and r['end'] <= enter) / 1e6, 1)
    m['MB in the whole run'] = round(sum(r['bytes'] for r in R) / 1e6, 1)
    return m, R


def fmt(v):
    if isinstance(v, tuple):
        return ' / '.join(fmt(x) for x in v)
    return '-' if v is None else (f'{v:.1f}' if isinstance(v, (int, float)) else str(v))


def main(argv):
    show_groups, show_stages = '--groups' in argv, '--stages' in argv
    files = [a for a in argv if not a.startswith('--')]
    if not files:
        print(__doc__)
        return 2
    for f in files:
        d = json.load(open(f))
        m, R = milestones(d)
        print(f'\n{f}: {d["profile"]}, {d["mbit"] or "no limit"} Mbit/s, rtt {d["rtt"]} ms, page {d["page"]}, git {d.get("gitHead", "")}')
        for k, v in m.items():
            print(f'  {k:32s} {fmt(v)}')
        if show_groups:
            g = collections.OrderedDict()
            enter = d['pageMarks'].get('enterReady') or 1e9
            for r in R:
                x = g.setdefault(group(r['url']), [0, 0, 0, 1e9, 0])
                x[0] += 1; x[1] += r['bytes']; x[2] += r['bytes'] if (r.get('end') is not None and r['end'] <= enter) else 0
                x[3] = min(x[3], r['start']); x[4] = max(x[4], r['end'] or 0)
            print(f'  {"group":28s} {"n":>3s} {"MB":>6s} {"MB<ENTER":>8s} {"first ask":>9s} {"last end":>8s}')
            for k, x in sorted(g.items(), key=lambda kv: kv[1][3]):
                print(f'  {k:28s} {x[0]:3d} {x[1] / 1e6:6.2f} {x[2] / 1e6:8.2f} {x[3]:9.1f} {x[4]:8.1f}')
        if show_stages:
            prev, rows = 0.0, []
            marks = [(p['name'], p['t']) for p in d['phases']]
            enter = d['pageMarks'].get('enterReady') or 0
            for name, t in [('to ENTER', enter)] + marks:
                rs = [r for r in R if prev <= r['start'] < t]
                c = collections.Counter(group(r['url']) for r in rs)
                rows.append((name, t, sum(r['bytes'] for r in rs) / 1e6, ', '.join(f'{k} {v}' for k, v in c.items())))
                prev = t
            for name, t, mb, what in rows:
                print(f'  {name:28s} to {t:6.1f}s  {mb:5.1f} MB asked  {what}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
