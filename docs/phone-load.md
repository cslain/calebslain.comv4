# Why the lab loads slowly on a phone, and what to change

Measured Dec 17 on `dev` at `fbfe123` (the lab page, data and films are the same as at `3baac85`, where the first three runs were made). Plain words, numbers from a local test. Nothing in `lab/index.html`, `index.html`, `data/`, `media/`, `sphere/` or `lab1/` was changed by this job.

## Result

The wait before ENTER is the 5 MB gallery data file, and it is slow because 18 advertising films (14 MB) start in the first second and take the whole line, so the data is asked for late and arrives late. Asking for the data first cut the time to the paintings from 101 s to 37 s at 1.5 Mbit/s (measured). Sending the pictures as separate, smaller files, and holding the white gallery's films until a visitor heads that way, are the next two steps. Everything here comes from a local server and an emulated line in headless Chrome, not from his phone or the real host.

## How it was measured

| | |
|---|---|
| Browser | Headless Chromium, iPhone 13 shape (390 x 844, touch), software drawing |
| Page | `lab/index.html` served from this repo by a local HTTP/2 server, text files gzipped like GitHub Pages |
| three.js | Asked from jsdelivr by the page; the test answers it from a local copy over the same emulated line |
| Lines | No limit, 1.5 Mbit/s with 150 ms delay, 0.4 Mbit/s with 150 ms delay (Chrome `Network.emulateNetworkConditions`) |
| Walk | ENTER shown, 3 s, tap Enter, 30 s in the hall, walk to the train (z -20), the train's far door (z -29), the white gallery (z -50), then wait until the line is quiet |
| Tool | `tools/phone-load-measure.mjs` writes one JSON file per run (every request: start, end, bytes, who asked, priority). `tools/phone-load-summary.py` prints the tables below |

Software drawing is slow and the machine was shared by eight jobs (load average above 25 on 4 cores during the last run), so frame times and the browser's own work mean nothing here. Bytes, order and what waits on what are reliable. Times are seconds from the start of navigation.

## 1. What a phone downloads, and when

### The milestones, current lab, no change

| Seconds from navigation | No limit | 1.5 Mbit/s | 0.4 Mbit/s |
|---|---|---|---|
| Page arrived (0.69 MB compressed) | 0.1 | 4.2 | 15.0 |
| 18 white gallery films asked | 1.0 | 4.3 | 15.2 |
| Gallery data asked | 25.5 | 16.7 | 29.8 |
| **Gallery data in: paintings and posters usable** | 27.2 | **100.8** | **373.5** |
| First white gallery film complete | 1.1 | 42.4 | 159.3 |
| Last white gallery film complete | 1.6 | 87.4 | 327.3 |
| Hall films complete (last of 13) | 69.6 | 208.3 | 794.7 |
| **ENTER appears** | 157.9 | **232.5** | **513.0** |
| MB arrived before ENTER | 35.8 | 35.8 | 20.1 (the rest still on the way) |

How to read it:

- **Time to first hall pictures** is the "gallery data in" row. The hall's paintings and film posters are inside that file, so nothing in the hall can show before it.
- **Time to white gallery pictures** is the white films row. They arrive long before anyone can use them, because they start first.
- **ENTER follows the data by a nearly fixed amount**: 130.7 s, 131.7 s and 139.5 s after the data in the three runs. That gap is the browser building the 3D rooms with software drawing. On a real phone it will be different and was not measured. So the part the network controls is the "data in" row.
- ENTER does **not** wait for the hall films. At 0.4 Mbit/s ENTER appeared at 513 s while hall films were still arriving until 795 s. A visitor who presses Enter early stands in front of posters and sees films start one by one.
- The gallery data was asked for 17 s (1.5 Mbit/s) and 30 s (0.4) after the page, not at once, because the main script has to start first. The films are started by a small script near the top of the page, so they win the line.

### What goes over the line, by group (1.5 Mbit/s run)

| Group | Files | MB | Asked at (s) | Last one in (s) | Before ENTER? |
|---|---|---|---|---|---|
| Page (compressed) | 1 | 0.69 | 0.0 | 4.2 | yes |
| White gallery films | 18 | 14.0 | 4.3 | 87.4 | yes |
| Gallery data (paintings, posters, train and desert pictures) | 1 | 3.71 | 16.7 | 100.4 | yes |
| Door glyph picture (lab only) | 1 | 1.91 | 100.8 | 111.2 | yes |
| Train paintings | 15 | 1.02 | 126.5 | 141.1 | yes |
| Hall films | 13 | 14.3 | 127.0 | 208.3 | yes (ordered, not waited for) |
| Radio track | 1 | 0.9 | 258 | 263 | no, starts at Enter |
| Piano recordings and metronome | 31 | 2.0 | 257 | 307 | no, near the piano |
| About film | 1 | 4.3 | 293 | 349 | no, near the About portrait |
| Door scripts, three.js, lake pictures | 9 | 0.6 | 172 | 353 | partly |

### What starts when (stages, 1.5 Mbit/s)

| Stage | MB asked | What |
|---|---|---|
| Load, to ENTER | 35.8 | all of the above except radio, piano, About, lake |
| Press Enter, 30 s in the hall | 0.9 | radio track, first piano file |
| Walk to the train (z -20) | 6.8 | About film 4.3, piano 2.0, door scripts 0.3, lake pictures 0.3 |
| Train's far door, then the white gallery | 0.0 | nothing: the white gallery's films were all fetched before ENTER |

### What waits on what

1. Page arrives. A small script near the top starts all 18 white gallery films at once (seconds 1 to 4). Nothing waits for them, but they take the line.
2. The main script starts (software drawing: 17 to 30 s here) and then asks for the gallery data, which shares the line with 18 films. This is the slow step.
3. When the data is parsed, the door picture (1.9 MB), 15 train paintings and 13 hall films are asked for at once.
4. The 3D rooms are built from the data. When that is done ENTER appears. It does not wait for the films.
5. Enter starts the radio. Walking near the piano, the About portrait and the train starts those files.

Whole films are downloaded before they play (the page reads each file into memory first), so a film's first picture shows only after its last byte. Every film file has its index at the front (`ftyp`, `moov`, then `mdat`), so they could stream. This is an option, not a measured fix, see item 8 below.

## Experiment: ask for the data first, hold every film until it is in

The first fix applied to a scratch copy served from memory (`--patch=A` in the measuring tool, four small edits, plan below). The repo file is not touched.

| Seconds from navigation | 1.5 Mbit/s now | 1.5 Mbit/s data first | 0.4 Mbit/s now | 0.4 Mbit/s data first |
|---|---|---|---|---|
| Gallery data asked | 16.7 | 0.2 | 29.8 | 0.2 |
| **Gallery data in** | 100.8 | **36.8** | 373.5 | **138.4** |
| ENTER appears | 232.5 | 169.0 | 513.0 | 431.4 |
| Hall films complete | 208.3 | 206.1 | 794.7 | 791.4 |
| White films first / last | 42 / 87 | 91 / 184 | 159 / 327 | 301 / 756 |
| MB arrived before ENTER | 35.8 | 19.4 | 20.1 | 9.2 |

Notes:

- At 1.5 Mbit/s the data arrives 64 s sooner and ENTER 63 s sooner. Clean result.
- At 0.4 Mbit/s the test's own safety timer opened the film gate at 90 s, before the data was in (it arrived at 138 s), so films shared the line for the last 48 s. With a gate that holds, the data should land at about 100 s (4.4 MB at about 0.045 MB/s). The saving is therefore at least 235 s measured and about 270 s expected.
- ENTER at 0.4 Mbit/s came 293 s after the data, against about 135 s in the other runs. The machine was heavily loaded during that run, so do not read the 82 s ENTER saving there as the real figure. The data time is the figure to trust.
- Hall films finish at the same time as before: once the data is in, the 13 hall films and 18 white films still share the line. That is what the third fix is for.

## 2. The ranked fixes

Seconds saved are an estimate from bytes and order, using the measured line speed (about 90 percent of the nominal rate: 0.169 MB/s at 1.5 Mbit/s, 0.045 MB/s at 0.4). Fix 1 is measured as above. "Saved" is on the time to ENTER's network part (gallery data in) unless it says otherwise.

| Rank | Fix | Saves at 1.5 | Saves at 0.4 | Risk | Files |
|---|---|---|---|---|---|
| **Fix 1** | Ask for the gallery data in the page's first script and hold every film until it is in | 64 s (measured) | about 270 s (235 measured with a timer that let films go early) | Low: four small edits, gate has a timeout | `lab/index.html` |
| **Fix 2** | Take the pictures out of the 5 MB file: a 3 KB index plus one file per picture; for phones, half-size WebP files (the page already halves big pictures on a phone after loading them) | 18 s on top of Fix 1 (phone copy, 3.09 MB less); 10 s with full-size WebP; 0 s with the same JPEGs | 69 s (phone copy); 37 s (full-size WebP) | Medium: a look change if WebP is used (Slain's call); the page waits for all 24 pictures before ENTER, so ordering alone saves nothing | `lab/index.html`, new files in `data/` |
| **Fix 3** | Hold the white gallery's films until a visitor is in the train; stills first. This is the parked `work/stagger-ads` branch | 0 s to ENTER; hall films arrive about 63 s sooner (206 to about 143 s); 14 MB less phone data for a visitor who stays in the hall | 0 s to ENTER; hall films about 310 s sooner (791 to about 480 s) | Medium: a visitor who walks straight to the white gallery sees stills while films arrive (about 83 s of line at 1.5 Mbit/s) | `lab/index.html` |
| 4 | Take the door's 1.9 MB glyph picture off the line before ENTER | 11 s for the hall films | 42 s for the hall films | Needs 3DX: the door waits for it | `lab/index.html`, `lab/worx/*` |
| 5 | Let each film play while it downloads (give the video the address instead of reading the whole file first) | First picture of each film about 1 to 5 s sooner, same bytes | 4 to 20 s sooner | Medium to high: the page chose whole-file loading, Safari range behaviour unverified | `lab/index.html` |
| 6 | Make the stylesheet from Google Fonts not block the first paint | 0 to 1 s | 0 to 3 s | Low, but the card and the loader are the only things drawn first | `lab/index.html` |
| 7 | Split three.js out of the page so it caches across lab, LAB.1 and live | 0 s on a first visit; 0.8 s on a repeat | 3 s on a repeat | High: the page is one minified bundle, three.js is about 137 KB of its 693 KB compressed size | build change |
| 8 | Films host | see below | | Slain's decision | |

### Fix 1 is applied to the lab (Dec 17, branch `fix/phone-load-data-first`)

Five small edits in `lab/index.html` (the plan's four, plus one in the failure path), copied to `lab1/index.html` by `tools/make-lab1.py`:

1. The page's first script asks for `data/gallery2.json` (through `__cfetch`, so `?cdn=1` still works) and builds the film gate. The early request is marked handled, so if it fails before the loader reads it, the page's "unhandledrejection" stop does not fire.
2. Every film (`yS`) waits for the gate before it is fetched.
3. The loader's first try uses the early request; later tries ask again with the cache bypassed, as before (still up to four tries).
4. The gate opens when the data is parsed.
5. The gate also opens if the load gives up (the `catch` after the four tries).

**The rule for films:** they start when the data is in. If the data never arrives, a timer opens the gate after 4 minutes (240 s, not the experiment's 90 s, which let films in at 0.4 Mbit/s before the data was in), so a film is never held forever.

Measured on the changed lab (phone profile, 1.5 Mbit/s, 150 ms, local server, one run, machine heavily loaded):

| Seconds from navigation | Before (lab as it was) | After (fix in the lab) |
|---|---|---|
| Gallery data asked | 16.7 | 0.2 |
| **Gallery data in** | 100.8 | **32.2** |
| White gallery films asked (first) | 4.3 | 32.2 |
| **ENTER appears** | 232.5 | **153.5** |
| MB arrived before ENTER | 35.8 | 15.4 |
| Hall films complete | 208.3 | 225.4 |
| White films first / last complete | 42 / 87 | 89 / 181 |

Hall films finish about 17 s later than before: they now share the line with the 18 white gallery films from second 32 on (one run, so some of the gap may be noise). Fix 3 is the answer to that.

Check: `tests/phone-data-first.test.mjs` (emulated 1.5 Mbit/s: data asked for at once, no film request before the data response ends, data in under 60 s, all hall and white gallery films arrive after it; data cut once: retry works and films still start; `?films=0`), and a static check in `tests/phone-load.test.mjs`. `--patch=A` no longer exists in the measuring tool because the page itself now does it.

### Fix 1: ask for the data first, hold every film until it is in

What it is: a four-edit change. Plan with search strings is in section 3. The gate opens when the data is parsed, or after a long timeout (use 240 s, not the test's 90 s), or when loading fails.

Check that would prove it: `node tools/phone-load-measure.mjs --mbit=1.5 --rtt=150 ...` on the changed lab and `python3 tools/phone-load-summary.py`: "Gallery data in" under 45 s, "white films asked (first)" after it, nothing from `media/` asked before it.

### Fix 2: split the 5 MB file

What the 5 MB is made of (`data/gallery2.json`, 4,996,464 bytes, 3,731,826 when gzipped):

| Part | Entries | Bytes | Notes |
|---|---|---|---|
| 24 pictures as base64 JPEG | 24 | 4,993,828 (3,744,936 decoded) | base64 adds a third, gzip removes it again, so the wire cost equals the JPEG size |
| Small `meta.*` and `films.*` entries | 19 | 2,136 | titles and film file names |

By where the page uses them:

| Tier | Pictures | JPEG bytes | Needed for |
|---|---|---|---|
| Hall | 5 wall paintings (storm, tree, sphinx, tower, ship) and 13 film posters | 2,440,078 | building the hall |
| Train | train_pano, train_ground, train_trees, train_trees_a | 1,156,468 | the train's window |
| Desert | pano, pano_a | 148,390 | the desert room's sky |

Sizes of the same 24 pictures in other forms (`tools/split-gallery.py`, all checked):

| Form | Total bytes | Hall | Train | Desert | Look |
|---|---|---|---|---|---|
| Original JPEG, one file each | 3,744,936 | 2,440,078 | 1,156,468 | 148,390 | identical, byte for byte |
| WebP quality 80, full size | 2,071,370 | 1,395,994 | 626,364 | 49,012 | very close, not identical |
| WebP quality 70, full size | 1,539,700 | 1,042,814 | 458,454 | 38,432 | slightly softer |
| AVIF quality 55, full size | 1,493,075 | 995,738 | 450,603 | 46,734 | close; Safari 16 and older cannot read AVIF |
| WebP quality 80, phone size (big pictures halved) | 653,198 | 430,730 | 203,316 | 19,152 | the page halves big pictures on a phone anyway (function `iv`), so what is drawn is nearly the same |

Does the host compress? The page and the JSON were measured with gzip because GitHub Pages compresses text types; this machine cannot reach `cslain.github.io` (proxy refuses it), so that is unverified. If the JSON were sent uncompressed it would be 5.0 MB instead of 3.7 MB (+1.3 MB: 7 s at 1.5 Mbit/s, 28 s at 0.4). Pictures served as image files are never compressed, so Fix 2 removes the question. To check from the Mac: `curl -sI -H 'Accept-Encoding: gzip' https://cslain.github.io/calebslain.comv4/data/gallery2.json | grep -i -E 'content-encoding|content-length|cache-control'`.

Order matters less than size here. The page builds the hall, the train and the desert from one list and waits for all 24 pictures before ENTER (`uM` below), so putting hall pictures first on the wire saves nothing unless the train and desert pictures are built later. That would save 1.3 MB more (8 s at 1.5, 32 s at 0.4) but touches the train builder, which 3DX owns. Not planned.

Other effects of splitting: pictures cache separately (a small change to the data no longer sends 3.7 MB again), the 5 MB text parse and base64 decode on the phone's main thread go away, and a retry only re-sends the pictures that failed.

Check that would prove it: `python3 tools/split-gallery.py --out <scratch> --check` passes (the pictures are the same), then the measuring tool on a lab copy that uses the index: "Gallery data in" and "MB arrived before ENTER" drop by the amounts in the table.

### Fix 3: films only when a visitor is near, stills first

Review of `origin/work/stagger-ads` is in section 4. In short: it already does this, does not merge cleanly any more, and its browser tests were never finished. It also makes Fix 1's gate unnecessary for the white gallery's films (they wait for the page to be ready and for every other request to be quiet), but not for the 13 hall films, which still start the moment the data is in.

### Items 4 to 8

- **4. Door picture.** It is asked for right after the data (`__SW.worx||((new Image).src="lab/worx/glyphs/atlas.webp")`) so it is in cache when the door module wants it. The measuring tool has a patch (`--patch=atlasLate`) that removes that line. It was not run, because the door module also fetches the file itself while the 3D rooms are built, so the file may only move, not disappear. Needs 3DX.
- **5. Streaming films.** `yS` reads each film into a blob first. Every film has its index at the front, so a plain video address would start showing a picture after the first few hundred KB. The page may have chosen blobs for a reason (the Cloudflare fallback, Safari memory). Needs a check in Safari.
- **6. Fonts.** `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono...">` blocks the first paint until Google answers. 0.9 s here. On a slow phone line to Google it can be longer. Small, low risk.
- **7. three.js out of the page.** The page carries its own copy (about 535 KB, 137 KB gzipped, of 1.82 MB and 693 KB), and the lab's door module loads a second copy from jsdelivr. Splitting needs a build step (a `vite.config.mjs` exists). A first visit saves nothing. Not worth the risk now.
- **8. Hints.** `preload` for the data is not needed with Fix 1, because the page's first script asks for it at 0.2 s. `fetchpriority="low"` on film fetches (`fetch(url, {priority: "low"})`) is not reliable in Safari, and Fix 1's gate does the job better.

### Cache headers and a version stamp

GitHub Pages sets `Cache-Control: max-age=600` on everything and cannot be changed. So a returning visitor revalidates after 10 minutes (a cheap 304 answer if the file is unchanged). A version stamp in a file name only helps on a host that allows long cache times. The page changes on every deploy (59 deploys on Dec 15), and its 0.69 MB compressed is re-sent each time. Splitting the pictures (Fix 2) is what makes unchanged data cacheable.

### The films' host (facts only, the decision is Slain's)

- A first visit downloads about 28 MB of films before ENTER: 13 hall films (14.3 MB) and 18 white gallery films (14.0 MB). The page also reads about 43 MB in a full walk including the About film.
- The sphere room's films (430 MB in three copies) are never fetched whole: a visitor gets one copy's first 9 MB when walking up to the sphere door.
- The page has a switch to a Cloudflare R2 bucket (`?cdn=1`, off by default). A code comment says it measured slower than GitHub Pages from Slain's location.
- On Dec 15 his Chrome got 10 Mbit/s from other hosts and 0.2 to 0.4 from `cslain.github.io`. Cause not established. Nothing in this test can say whether the host or the route is slow, because the test never touches the real host.
- Pages limits: 1 GB site (about 530 MB used), 100 GB a month soft limit, 10 builds an hour soft limit. Bandwidth used is not visible.

## 3. Ready-to-apply work

### The split tool

`tools/split-gallery.py` reads `data/gallery2.json` and writes to a scratch folder (it refuses to write inside `data/`):

```
python3 tools/split-gallery.py --out /tmp/gallery-split --check                      # same JPEGs, one file each
python3 tools/split-gallery.py --out /tmp/gallery-phone --format webp --phone --check  # phone copy, half-size big pictures
```

It writes `gallery-index.json` (same entries and order as the source; every `img.*` value is now a path like `data/pics/ship.jpg`), `pics/<name>.<ext>` and `manifest.json` (bytes, size, tier, SHA-256 of the original). `--check` passes only if every picture is in the split exactly once and nothing else is, the other entries and the entry order are untouched, no `data:` address is left, and for JPEG every file equals the decoded original byte for byte (for WebP and AVIF: same size after scaling and PSNR of at least 33 dB). Four static tests in `tests/split-gallery.test.mjs` run it in the fast suite.

To use it, `data/gallery-index.json` and `data/pics/` would be added next to the old file. Live keeps reading `gallery2.json`, so adding the new files changes nothing until a page uses them. A phone copy needs its own folder, for example `data/pics-phone/` with `--prefix data/pics-phone/`, and its own index.

### Page patch plan (search strings in `lab/index.html`)

The strings below were each found exactly once on `fbfe123`. `tests/phone-load.test.mjs` re-checks the Fix 1 strings, so the fast suite says when another builder's change breaks the plan.

**Fix 1: four edits** (the measuring tool's `--patch=A` is the working version; for the real change make the gate timeout 240000, open the gate in the load-failed `catch` as well, and use `__cfetch` so the Cloudflare switch still works)

| # | Find | Change |
|---|---|---|
| 1 | `/* pictures that become textures: crossOrigin is set before src */` | Insert before it: `window.__filmGate=new Promise(function(r){window.__filmGateOpen=r;setTimeout(r,240000)});window.__dataP=window.__cfetch("data/gallery2.json");` (the line before it defines `__cfetch`, so it exists here) |
| 2 | `function yS(i){return yd.has(i)\|\|yd.set(i,__cfetch(i).then(e=>{if(!e.ok)` | Replace `__cfetch(i).then(` with `window.__filmGate.then(()=>__cfetch(i)).then(` |
| 3 | `e=await(rt?fetch("data/gallery2.json",{cache:"reload"}):__cfetch("data/gallery2.json"));` | Use the early request on the first try: `(rt?fetch("data/gallery2.json",{cache:"reload"}):(window.__dataP?(x=>(window.__dataP=null,x))(window.__dataP):__cfetch("data/gallery2.json")))` |
| 4 | `window.__PAINT=await KM();` | Add `window.__filmGateOpen();` after it, and `window.__filmGateOpen()` in the `catch(i){` that follows |

Side note: `window.__PAINT_BYTES` is never set, so the loading bar jumps to 66 percent on the first chunk of data. Setting it to `3710000` would make the bar honest. Not part of the speed fix.

**Fix 2: use the split pictures** (after `data/gallery-index.json` and `data/pics*/` exist)

| # | Find | Change |
|---|---|---|
| 1 | `e=await(rt?fetch("data/gallery2.json",{cache:"reload"}):__cfetch("data/gallery2.json"));` | Ask for `Ma?"data/gallery-index-phone.json":"data/gallery-index.json"` instead (`Ma` is the page's phone flag, already defined where this runs). The index is 3 KB; the `for(let{k:s,v:o}of JSON.parse(t))` loop after it needs no change |
| 2 | `a.onerror=o,a.src=n}))),e}` (the end of `uM`) | Change `a.src=n` to `window.__cimg(a,n)` so the Cloudflare switch and `crossOrigin` still apply |
| 3 | The data file's own address in Fix 1 edits 1 and 3 | Same index address |

`uM` waits for every picture, as before, so the train and desert pictures still gate ENTER. No texture code changes, because `uM` hands back the same `Image` objects. Phones: `iv()` skips pictures under 1024 px, so already-halved pictures are left alone.

**Fix 3: films only when a visitor is near**: port `work/stagger-ads`, one hunk to resolve (section 4).

### Check commands

```
node tests/run.mjs --fast                                  # includes split-gallery and phone-load static checks
NODE_PATH=<playwright folder> CERT_DIR=<folder with key.pem and cert.pem> \
  node tools/phone-load-measure.mjs --mbit=1.5 --rtt=150 --out=<run.json> --three=<folder holding three>
python3 tools/phone-load-summary.py --groups --stages <run.json>
```

Run the measuring tool on the changed page and compare "gallery data in", "white films asked (first)" and "MB arrived before ENTER" with the tables above. Each throttled run takes 6 to 15 minutes. Use `--patch=A` to repeat the Fix 1 experiment on the current page.

## 4. Review of `origin/work/stagger-ads` against `origin/dev`

| Question | Answer |
|---|---|
| What is it? | One commit, "Work in progress: advertising film loader". A queue for the 18 white gallery films: they wait for the page to be ready and for every other request to finish, run one or two at a time (one on phones, four near the white gallery), nearest the visitor first, with a lit still for each screen until its film arrives. The train's own files (About film, lake pictures) go first |
| Does it merge? | No, one conflict. `lab/index.html` has one conflicting line, the one-line function `jM`, because `dev` added the graphics-loss reload, `__glS.pm`, the door's `__SW.worx` checks and `__introGo()` there. `states/index.html` also conflicts (the saved-states index; take `dev`'s and save the state again). Everything else merges cleanly |
| How big is the port? | One edit: in `dev`'s `jM`, add `__ADV.ready({pos:...,yS:yS}),` just before `De("loader").classList.add("gone"),__introGo()`. A scratch copy with that resolution passes `node --check` on both scripts. The scratch copy is at `<scratchpad>/stag-resolved.html`, not committed |
| Tests | `tests/stagger-ads.test.mjs` (4 browser tests: loops wait for data and hall films, one at a time on a phone, the train's far half raises the number, a still shows while the film is held back). Not run for this review: each needs up to 30 minutes of software drawing and the commit says the browser tests were paused. Unverified on `dev` |
| Interaction with Fix 1 | Both edit `yS`. Port Fix 3 first and Fix 1 then covers only the hall films and the early data request, or apply Fix 1's edits 1, 3 and 4 and skip edit 2 |
| Also on the branch | A 12,707-line saved state under `states/` (a copy of the old page) and a measuring helper `tests/stagger-measure.mjs`. Neither is needed |

`origin/work/media-load-map` (a map of what loads when, `docs/media-load-map.md`) agrees with these numbers: 39 MB before ENTER on the lab, 31 films starting at page load.

## Raw runs

The five runs behind these tables are in `docs/phone-load-runs/` (`phone-free`, `phone-1.5`, `phone-0.4`: current lab; `phoneA-1.5`, `phoneA-0.4`: data first). Read them with `python3 tools/phone-load-summary.py --groups --stages docs/phone-load-runs/phone-1.5.json`.

## What is not verified

- Not Safari, not an iPhone, not the real host: a local server and Chrome's emulated line. The real host's compression, cache headers and speed to a phone are unknown to this test.
- The time between "data in" and ENTER is the test machine's software drawing (about 130 to 140 s in four runs, 293 s in one run on a loaded machine). A phone's will be different.
- Estimated, not measured: every number for Fix 2, Fix 3 and items 4 to 8, and the 0.4 Mbit/s "gate holds" figure for Fix 1.
- One run per setting. The 0.4 Mbit/s run of the data-first experiment was affected by machine load.
- The stagger-ads tests were not run.
