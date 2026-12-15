# What a visitor's browser really downloads

Measured Dec 16 on `origin/dev`, headless Chromium with software drawing, one browser at a time, films allowed, local server (so timings are not real network timings, only the order). Not Safari, not a real phone. Sizes are bytes actually sent, not file sizes.

## Result

- A visitor downloads about **52 MB on the live page and 57 MB on the lab page** in the first minutes, and about the same on a phone profile. Of that, **34 MB (live) or 39 MB (lab) arrives before they press Enter**.
- Almost all of it is short film loops: 13 hall loops (13.6 MB) and 18 advertising loops (13.3 MB) start at page load, on phone as well. The gallery data file (4.8 MB) is next.
- The big files in the repo are not in that list. The sphere room's three film copies (426 MB) are never fetched whole: a visitor gets one copy, and only its first 9 MB part (plus a 1.3 MB still) when walking up to the sphere door. The rest streams only once the film is played. The 13 MB portrait GIF and a 5.7 MB hair film are never loaded by the gallery.

## Weight per stage (MB, number of requests)

Poses used: (a) ready, before Enter; (b) Enter plus 20 s in the hall; (c) walk to the train (0,-20), 20 s; (d) white gallery (0,-50); (e) z -62, -75, then -82 for 100 s, which is inside the 13 m radius of the sphere door; (f) About page opened.

| Stage | Live, computer | Live, phone | Lab, computer | Lab, phone |
|---|---|---|---|---|
| a. load, before Enter | 34.4 (49) | 34.4 (49) | 39.1 (57) | 39.1 (57) |
| b. Enter + 20 s | 1.9 (2) | 0.9 (2) | 1.9 (2) | 1.1 (2) |
| c. train | 6.0 (31) | 6.0 (31) | 6.0 (31) | 6.0 (31) |
| d. white gallery | 0.0 (0) | 0.0 (0) | 0.0 (0) | 0.0 (0) |
| e. waterfalls and sphere door | 10.3 (3) | 10.3 (3) | 10.3 (3) | 10.3 (3) |
| f. About page | 0.0 (0) | 0.0 (0) | 0.0 (0) | 0.0 (0) |
| Total | 52.7 (85) | 51.6 (85) | 57.3 (93) | 56.5 (93) |

Reading it:
- The white gallery costs nothing at (d) because its 18 advertising loops already came in stage (a).
- Stage (b) is one radio track (a random one of four, 0.7 to 2.0 MB), started by Enter.
- Stage (c) is the About film (4.1 MB), the piano recordings (30 files, 1.9 MB, they load within 8 m of the piano) and the metronome click.
- Stage (e) is the first sphere film part plus the still. It stayed at that for the whole 100 s: more parts were not fetched, because the film is not playing.
- The lab adds 4.7 MB before Enter: its own page is 0.15 MB bigger, plus the door scripts (0.2 MB), the glyph image `lab/worx/glyphs/atlas.webp` (1.9 MB, fetched twice, the second time probably from cache in a real browser), and three.js (0.7 MB, from the jsdelivr CDN, which this test answered from a local copy).
- The phone profile asked for the same files as the computer. Nothing is lightened for phones in the first load.
- Phone in this test picked the H.264 film copy because Chromium cannot take H.265; Safari would pick the H.265 copy (first part 8.9 MB).

## The 15 heaviest files a visitor downloads

| # | File | MB | When |
|---|---|---|---|
| 1 | `sphere/film-avc2-0.mp4` (or hevc2/lite2 part 0) | 9.1 | (e) at the sphere door |
| 2 | `data/gallery2.json` | 4.8 | (a) |
| 3 | `media/wall2/r34.mp4` | 4.0 | (a) |
| 4 | `media/films/about.mp4` | 4.1 | (c) near the About portrait |
| 5 | `media/radio/evolution-pt-3.mp3` (one of four tracks) | 1.9 | (b) |
| 6 | `lab/worx/glyphs/atlas.webp` (lab only) | 1.9 | (a) |
| 7 | `lab/index.html` (lab) / `index.html` (live 1.6) | 1.7 | (a) |
| 8 | `media/adv/rx.mp4` | 1.4 | (a) |
| 9 | `media/wall2/iao.mp4` | 1.4 | (a) |
| 10 | `media/adv/forza.mp4` | 1.3 | (a) |
| 11 | `sphere/sky21-2.png` | 1.3 | (e) |
| 12 | `media/wall2/mfd.mp4` | 1.3 | (a) |
| 13 | `media/wall2/jc.mp4` | 1.3 | (a) |
| 14 | `media/wall2/psh.mp4` | 1.2 | (a) |
| 15 | `media/wall2/demon.mp4` | 1.1 | (a) |

Totals by group (everything below 1 MB each, counted together): advertising loops 13.3 MB in 18 files, hall loops 13.6 MB in 13 files, piano 1.9 MB, train paintings 1.0 MB in 15 files.

## The five things that weigh most on a first minute

1. **31 short loops start at page load** (hall 13.6 MB, advertising 13.3 MB, 26.9 MB together, over half of everything). The advertising loops are in rooms the visitor reaches much later, and on a phone too.
2. **The gallery data file, 4.8 MB**, is needed before the gallery is ready. CLAUDE.md already lists splitting it (most of it is paintings stored inside the file as base64).
3. **The sphere film's first part, 9 MB**, arrives as soon as the visitor is within 13 m of the sphere door, and the full copy (175 to 181 MB, or 71 MB light) streams once they press play.
4. **The About film, 4.1 MB**, arrives when a visitor passes the portrait, though it is a side trip.
5. **In the lab, 1.9 MB glyph image plus 0.7 MB three.js** come before Enter on top of live's load (and on a phone too).

## Heavy files (over 1 MB) that visitors never download: no need to shrink

| File | MB | Class | Why |
|---|---|---|---|
| `media/caleb-slain-fire-portrait.gif` | 13.3 | E | Named in meta tags, JSON-LD, `sitemap.xml` and `images/index.html` for search engines. The gallery never loads it. |
| `media/slainfire-hair.mp4` | 5.7 | F | Named nowhere in the repo. |
| `sphere/film-hevc2-*` or `film-avc2-*`, the copy a visitor does not use | 175 to 181 each | alternate | A browser takes one of three copies (H.265, H.264, light). The other two are never fetched by that visitor. |
| `sphere/film-*` parts 1 and up of the copy used | up to 165 | C, on play only | Fetched only after the visitor starts the film, 40 s ahead of the playhead. Not fetched in this test. This is a real cost for someone who presses play, so it is not "no need". |
| `media/films/*.mp4` except `about.mp4` (13 files, 9.1 MB; three are just over 1 MB) | 9.1 | D | Project-page clips, only when that project's page opens. Not measured (see below). |
| `media/alpine/*.webp` (6 files) | 6.2 | C, lab only | Train-window lake view: the lab builds it once the visitor is inside the train and 200 frames have drawn, and its code appears to skip phones. Not triggered in this test, so not measured. |

Other files that never loaded here and are small: `media/share-gallery.jpg` (0.15 MB, E, social preview image named in meta tags), `sphere/films.json` (tiny, read at the sphere door).

Everything else under `media/`, `data/`, `sphere/`, `images/` and `lab/worx/` is class A (loads before Enter), B (radio track), C (named room: About film and piano at the train, sphere at the waterfalls) or D (project page), and appears in the table above. No other file is class F.

## The hidden images page (`images/index.html`)

| Check | Result |
|---|---|
| Linked from the gallery? | No. Neither `index.html` nor `lab/index.html` links to or loads `images/`. |
| What it shows | One picture, the portrait GIF (720 x 720), full width on black. An off-screen heading "Caleb Slain". |
| Weight | 1.7 KB of page plus the 13.3 MB GIF, about 13.3 MB. Only people who open that page (or Google's image crawler) pay it. |
| Does the image file exist? | Yes, `media/caleb-slain-fire-portrait.gif`. |
| In `sitemap.xml`? | Yes: `https://www.calebslain.com/images/` with the image listed. |
| Alt text | "Caleb Slain, director, breathing blue fire". Sensible. |
| Blocked? | No `noindex` on it and no `robots.txt` in the repo. (The lab page has `noindex`, which is right.) |
| JSON-LD and meta | Point to `https://www.calebslain.com/media/caleb-slain-fire-portrait.gif`, and the gallery's own pages point to `.../media/share-gallery.jpg`. |

One thing to check: that address could not be tested. A HEAD request to `www.calebslain.com` and to `cslain.github.io` was refused by this machine's network (403 from the proxy), so I do not know whether it answers. The repo is served from `cslain.github.io/calebslain.comv4/`, and `www.calebslain.com` is the old WordPress site, so unless that site also holds `/media/caleb-slain-fire-portrait.gif`, `/images/` and `sitemap.xml`, Google will find none of them. Open those three addresses once in a browser.

## What was not measured

- Project pages for the film paintings (class D). The one project page that opened in the test was an advertising piece (Ford), which asked for no new file. The 13 `media/films/*` clips are classed D from the code.
- The lake view in the train (`media/alpine/`, lab).
- Playing the sphere film, and the waterfalls room itself, as separate from the sphere door (the pose z -62 to -82 loaded nothing but the sphere files).
- The desert door, the campfire sound (`media/sound/campfire.mp3`, 0.5 MB, loads within 7 m of the desert door) and the other radio tracks.
- Real speeds, Safari, a real iPhone. Free browsers differ on which sphere film copy they pick.
- Computer runs refused the pointer lock (as the memory test does), because this headless browser otherwise piles up mouse events.
