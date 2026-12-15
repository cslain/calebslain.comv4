# Tests

Checks that the site loads and the basics work. Headless Chromium with software rendering only. Safari is not tested here, and nothing here replaces looking at it on a Mac.

## Run

| Command | What it does | Time |
|---|---|---|
| `npm run test:fast` | Files and data (no browser), plus the light cipher-door demo page (`tests/cipher-demo.test.mjs`, a few seconds) | about 15 s |
| `npm test` | Fast tier, then live, lab and phone pages in parallel | about 20 min (one page at a time) |
| `npm run test:live` / `test:lab` / `test:phone` | One page only | 5 to 10 min |
| `tests/run-bg.sh [ref]` | Runs `npm test` in a separate checkout (default `origin/dev`), so it never touches your working files. Results in `../.calebslain-test-runner/results/<sha>/` | about 20 min |

First run needs `npm install` (three.js r170, which the lab page normally takes from a CDN; run.mjs does it for you). Set `TEST_PORT` to move the local server. `TEST_DPR=0.5` draws the page at half its pixel density (a quarter of the picture memory) when other jobs crowd the machine and the lab page gets killed for memory. Pages run one at a time. `TEST_PARALLEL=2` or `3` runs them side by side, which is faster but each page needs 3 to 4 GB; on a 14 GB machine a page got killed for memory, so only use it on a roomy one.

Results end in a table and in `tests/.out/summary.json`. Screenshots of every stage are in `tests/.out/<live|lab|phone>/` (not committed). Look at them when something fails.

## Covered

- Fast: both pages exist and are sane in size, lab has `<base href="../">`, gallery data parses, every film clip and every `media/`, `images/`, `lab/worx/` file named in the pages exists, no merge-conflict markers, `levels.json` parses.
- Live and lab, loaded once each: data answers 200, gallery becomes ready, no uncaught errors, no 404 on local files, intro card and its two buttons, a real click on ENTER enters, the 3D picture is not flat, W/S/arrow keys move, turning changes the picture, clicking a film painting opens its page and Close closes it, same for the About portrait and one advertising painting, green hall / train / white gallery each draw.
- Lab only: the red curtains' gold tie-backs (ring, wall arm, tassel) are one piece, the arm reaches the wall and the ring fits the cloth. It reads the real scene through a test hook (`openPage({ hook: true })` adds `window.__T`), see `tests/lib/curtain.mjs`.
- Phone (390x844, touch, live page): ready, intro with TAP, tap enters, picture drawn.
- Memory, lab page (`tests/phone-memory.test.mjs`, runs with the phone target): an estimate of what the page holds (textures, picture buffers, geometry, 2D canvases, playing films), from the page's own graphics calls. On an iPhone 17 Pro profile it walks from the spawn to the lock door under a total budget. On that profile and on a computer profile it also measures three moments apart: gallery ready, the 3D WORX door module started, Enter pressed. Pressing Enter must add next to nothing; what the door module holds once started (about 320 MB phone, 400 MB computer) has its own budget.

## Not covered

- Safari, trackpads, real phones, real graphics cards, frame rate, how it looks (a human judges that).
- Films: this Chromium may not decode them. Blocked outside hosts (fonts, Vimeo) and film errors are printed as notes, not failures.
- Pointer lock after Close (the known Safari problem). Headless Chromium grants the lock, so it cannot show that bug.
- The About portrait test uses a fixed spot (x 0.3, z -20.2); if the room moves, update `browser.test.mjs`.

## Known: memory pile-up after Enter on a computer profile

Once the page holds the pointer (it asks for pointer lock when ENTER is clicked), this headless browser queues mouse events faster than the slow software-drawn page takes them. Measured Dec 16 on the lab page: the page's process grew by 2 GB in half a minute and stayed there, 1.2 GB of it queued pointer events (with extra mouse listeners added for the measurement it reached 5 GB and was killed); with the lock refused the same click cost under 30 MB. It is the headless browser's doing, not the page's, and it is the reason a computer-profile page here can need 3 to 4 GB or get killed after Enter. The memory test refuses the lock for its computer profile (`Element.prototype.requestPointerLock` answered with a rejection, so the page falls back to drag-to-look). The other browser tests still take the lock.

## Add a test

Browser tests are in `tests/browser.test.mjs`, one `T('name', async () => {...})` each, run in order on the already-loaded page. Useful helpers there: `pose(x, z, yaw)` stands somewhere, `aimAt(pred)` turns until a painting is under the reticle, `shot(name)` saves a screenshot, `analyse(page, png)` says whether a picture is flat. `window.__gallery` has `setPose`, `where`, `focus`, `canStand`, `open`, `close`. Page-free checks go in `tests/static.test.mjs`. A test must fail when the thing it checks breaks; do not weaken one to get green.

Selectors: `#enter`, `#jump` (intro buttons), `#intro.gone` (entered), `#modal` (hidden attribute) with `#mtitle` and `#mclose` (project page), `#about` with `#aclose`, `#hud`, `#loadmsg` (load error text).
