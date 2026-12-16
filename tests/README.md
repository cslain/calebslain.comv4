# Tests

Checks that the site loads and the basics work. Headless Chromium with software rendering only. Safari is not tested here, and nothing here replaces looking at it on a Mac.

## Run

| Command | What it does | Time |
|---|---|---|
| `npm run test:fast` | Files and data (no browser), plus the light cipher-door demo page (`tests/cipher-demo.test.mjs`, a few seconds) | about 15 s |
| `npm test` | Fast tier, then live, lab (two browsers, see Memory), phone and the bucket check, one browser at a time | about 30 min |
| `npm run test:live` / `test:lab` / `test:phone` | One page only (`test:lab` is the lab's two groups) | 4 to 14 min |
| `node tests/run.mjs --only=lab1` | LAB.1 (`tests/lab1-gun.test.mjs`): the lab, the fork with its switch off (same facts, no feature files asked for), the fork as shipped (hall builds nothing; desert gun: 6 meshes, 3 materials; pick up, fire, put back; pictures in `tests/.out/lab1/` or `LAB1_SHOTS`). Not in the default run. Fast checks for the fork (`tools/make-lab1.py --check`, gun module cache keys, switch loading) are in `npm run test:fast` | about 15 to 25 min |
| `LAB1_SHOTS=<folder> node tests/run.mjs --only=lab1` (camera part) | LAB.1 item 1, the camera finish (`tests/lab1-camera.test.mjs`): switch off matches the lab, fewer full-picture steps with it on, frame time on against off, on and off pictures of six rooms, off on the phone profile | about 15 min |
| `tests/run-bg.sh [ref]` | Runs `npm test` in a separate checkout (default `origin/dev`), so it never touches your working files. Results in `../.calebslain-test-runner/results/<sha>/` | about 20 min |

First run needs `npm install` (three.js r170, which the lab page normally takes from a CDN; run.mjs does it for you). Set `TEST_PORT` to move the local server. Pages run one at a time. `TEST_PARALLEL=2` or `3` runs them side by side; each browser needs 4 to 5 GB and the limit below is shared, so only use it on a roomy machine.

| Option | Effect |
|---|---|
| `TEST_LAB_REF=<commit>` | Serve the lab folder as it was at that commit (unpacked under `tests/.out/labref/`, the working tree is not touched). Lab checks for features newer than that commit show as `SKIP` with the reason. The fast tier still reads the working tree. |
| `TEST_VIEWPORT=1280x720` | Desktop picture size (default 960x540, same shape, a quarter fewer pixels). |
| `TEST_DPR=0.5` | Pixel density, for a very crowded machine. |
| `TEST_NEED_MB`, `TEST_WAIT_MS` | How much free memory a browser waits for before it starts (default 6500) and how long it waits (default 45 min). |
| `TEST_POINTER_LOCK=0` | Refuse the pointer lock (the page falls back to drag-to-look). Verified Dec 15 on live: held memory at Enter 2,855 to 2,280 MB, whole run 3,387 to 2,329 MB, which confirms the mouse-event pile-up (see Known below). Not the default: the key-walk, film-painting click and About checks need the real lock and fail without it (3 failures), and releasing the lock after Enter (`document.exitPointerLock`) saved 330 MB but made the painting click fail too. All browser tests therefore run with the real lock; only phone-memory's computer profile refuses it. |
| `TEST_CHROME_ARGS="--flag ..."` | Extra Chromium flags, to try one. |

## Memory

**The limit is not what `free` shows.** Every process started from the agent's shell (all agents' browsers, builds, tests) sits in one memory cgroup with a limit of about 14.3 GB (`/sys/fs/cgroup/memory/process_api/*/claude-code-bash/memory.limit_in_bytes`). Page cache and `/dev/shm` count toward it. When the group is full the kernel kills its biggest process, the test's Chromium (`dmesg`: "Memory cgroup out of memory: Killed process chrome-headless"), and the tests report "Target crashed". `free` reports the whole virtual machine (16 GB), so it can show 6 to 8 GB available while the group is already at its limit. `/dev/shm` is a 16 GB tmpfs and is not the limit (`--disable-dev-shm-usage` changed nothing). Two browsers at once (yours and another agent's) are enough to hit it: one software-rendered lab page is 4 to 7 GB.

**Where it goes** (lab at 3188ba4, 1280x720, films on, graphics in their own process, resident memory at Enter and later): about 1.5 GB in the graphics process (SwiftShader holds the textures and picture buffers in ordinary memory), 3 to 5 GB in the page's own process (decoded images, canvases, decoded film frames), about 1 GB in the browser process (the films arrive as blobs, and every screenshot adds 0.3 to 0.6 GB for a moment). Making the picture smaller helped less than expected (1280x720 to 960x540 saved about 0.5 GB). The page's script heap is not the problem (`--js-flags=--max-old-space-size=1024` changed nothing).

**What the harness does about it**
- Peak memory is read from `/proc` twice a second for every browser (`tests/lib/mem.mjs`) and printed in the summary table, per target: at Enter, over the whole run, and by process. "Held" is the proportional size (shared pages counted once, so it adds up to what the kernel's limit sees); resident memory is in brackets. `tests/.out/memory-<target>.json` has every step.
- **Budgets** (`tests/lib/budget.mjs`): two tests per target fail with the figure and a plain message when the browser holds more than the budget at Enter or over the run. That is the page getting heavier, not the harness; it should fail as a number instead of a crash.
- Before a browser starts, the harness waits until the group has 6.5 GB of room (`TEST_NEED_MB`), and `run-bg.sh` does the same. It gives up after 45 minutes and says so.
- Graphics run inside the browser process (`--in-process-gpu`): about 0.8 GB less, because the pictures the two processes share are held once.
- Desktop pictures are 960x540.
- The lab runs as two groups, each in a fresh browser: `lab` (films refused: nothing is decoded; it holds every other check) and `lab films` (films play: hall films pause under a project page and in a hidden tab, advertising cards get a late film). Live and phone refuse films too. Refusing films saved about 2 GB (resident, 1280x720).
- Screenshots and the picture checks are unchanged.

**Measured Dec 15** (MB held, peak; this machine, nothing else running in the group, software rendering):

| Target | Page | At Enter | Whole run |
|---|---|---|---|
| live | index.html | 2,855 | 3,290 |
| phone | index.html, 390x844 | 1,796 | 1,856 |
| lab | lab at 3188ba4 | 3,742 | 4,193 |
| lab | dev at 71bf623 | 3,627 | 5,345 (the extra is the headless pointer-lock pile-up, which grows with run time; the page does not leak on a quality change) |
| lab films | lab at 3188ba4 | 3,999 | 3,999 |
| lab films | dev at 71bf623 | 4,073 | 4,394 |

The earlier harness (1280x720, separate graphics process, every film playing) measured the same lab at 3188ba4 at 5.1 GB resident at Enter and 7.5 GB after walking through the hall, which is what the limit could not hold next to another browser.

Results end in a table and in `tests/.out/summary.json`. Screenshots of every stage are in `tests/.out/<live|lab|phone>/` (not committed). Look at them when something fails.

## Covered

- Fast: both pages exist and are sane in size, lab has `<base href="../">`, gallery data parses, every film clip and every `media/`, `images/`, `lab/worx/` file named in the pages exists, no merge-conflict markers, `levels.json` parses.
- Live and lab, loaded once each: data answers 200, gallery becomes ready, no uncaught errors, no 404 on local files, intro card and its two buttons, a real click on ENTER enters, the 3D picture is not flat, W/S/arrow keys move, turning changes the picture, clicking a film painting opens its page and Close closes it, same for the About portrait and one advertising painting, green hall / train / white gallery each draw.
- Lab only: the red curtains' gold tie-backs (ring, wall arm, tassel) are one piece, the arm reaches the wall and the ring fits the cloth. It reads the real scene through a test hook (`openPage({ hook: true })` adds `window.__T`), see `tests/lib/curtain.mjs`.
- Phone (390x844, touch, live page): ready, intro with TAP, tap enters, picture drawn.
- Memory, lab page (`tests/phone-memory.test.mjs`, runs with the phone target): an estimate of what the page holds (textures, picture buffers, geometry, 2D canvases, playing films), from the page's own graphics calls. On an iPhone 17 Pro profile it walks from the spawn to the lock door under a total budget. A phone does not start the 3D WORX door module at load (it starts within 16 m of the lock door, about 8 m before the train's entrance): at the hall spawn after Enter the test requires that the module has not started, that its scripts were not asked for and that it holds nothing, and at the lock door that it has started and is under its budget (about 150 MB, budget 172). The computer profile starts it at load, as before, and measures three moments apart: gallery ready, door module started (about 250 MB, its own budget), Enter pressed. Pressing Enter must add next to nothing on both.
- The view outside the train on a phone (same file, lab page): the baked lake's two pictures (`media/alpine/phone.webp`, `phone-noise.webp`) arrive on the phone profile, the full lake's six files are not asked for, the view through a west window has contrast and its lower part is water (bluer than red). The computer profile must not ask for the phone pictures.
- Piano recordings (same file): on the phone profile, standing within 8 m of the piano unpacks none of the thirty recordings (about 150 MB of sound together); playing one note unpacks one. On the computer profile all thirty are unpacked before a key is pressed.
- Piano (lab, `tests/piano.test.mjs`, runs with the lab target; `PIANO_GROUP=computer|phone` runs one half, `PIANO_SHOTS=<folder>` saves two pictures of the sign): seated on the stool, KeyA to Quote play the right hand from middle C (Shift +1), each key the root of the chord on the card, the bottom row stays the left hand, A S D do not stand the visitor, Q, W, E and the arrow keys do, aiming away from the piano for 0.6 s stands and a 0.3 s glance does not; standing, the home row does not play; the sign shows two plain lines seated. Phone profile: with the dot on the keys the sign shows its keys text, on a chord card its cards text (a phone in drag mode used to aim with the stale mouse position). The computer half refuses the pointer lock and puts the mouse at the screen centre, so it runs in drag mode.
- Published without a test, now checked (`tests/published-lab.test.mjs` with the lab target, `tests/published-phone.test.mjs` with the phone target, shared page-side helpers in `tests/lib/published.mjs`): the train's lock door (it sits at x 1.0, z -21 in the corridor) is closed and locked on a fresh profile on both profiles, meaning the door reports closed, the doorway cell cannot be stood on and a flood fill over `canStand` from the corridor cannot reach the room beyond, while the same checks pass once the door is opened (the control); no `?dbg=1` readout and no `#cldiag` Close test box is visible on the plain address (before and after Enter); the waterfall muffle value the sound code stores (`Xo.fd`, read through the test hook) is 0 on the west side of the waterfall room and above 0.5 in the Ford room; on a 390 px phone the pieces card line "N left to enter the locked door." is one line high (`#cluetext` against a one-character probe); on the phone ENTER comes on only after frames were drawn, nothing blocks longer than 2.5 times the steady frame time (plus 0.5 s) in the 6 s after it comes on, and a tap on it (frames held, so the main thread is idle) enters in under a second. A software-drawn frame takes about 1.7 s here, so the ENTER limits are relative to the page's own steady frame time, not wall-clock.
- The browser takes the graphics away (`tests/gl-loss.test.mjs`, one half per target: `GL_GROUP=computer` with the lab target, `GL_GROUP=phone` with the phone target; about 12 min each): the loss is forced with `WEBGL_lose_context` (`loseContext`, then `restoreContext`) and "hidden" is simulated with `document.hidden` and `visibilitychange`. Early in loading (data held at 6%) a hidden loss waits, nothing starts over, back in front the white gallery picture is painted again and loading carries on; late in loading one reload by itself to the intro card, and a second loss inside three minutes shows a line to tap and does not reload; after Enter in the hall, the train (west window view) and the white gallery: nothing starts over while hidden, in front one reload, no intro card, same place and facing, same quality, the phone's crash mark not left set, and a picture within a small mean difference of the one before (8 on a 0 to 255 scale at 160x90; at the train window, where the scenery scrolls with the train, the pictures are compared in four big blocks with a limit of 20, a black window scoring about 100; the three places differ from each other by much more, so the comparison means something); a second loss inside three minutes shows a line and does not reload. Real iOS backgrounding and Safari's own context restore cannot be tested here.
- Memory: the browser's size at Enter and over the run stays under its budget (see Memory).
- LAB.1 camera finish (`tests/lab1-camera.test.mjs`, target `lab1`; fast tier: its switch, no second three.js, phone check first). Four pages: the lab for reference; LAB.1 with `?camera=0` (the finish's file is never asked for, draws, triangles, textures, programs and the picture match the lab at the hall spawn and in the white gallery); LAB.1 with the finish on (no page error, no shader that fails to build, fewer full-picture steps a frame and no more textures than off in six rooms, frame time on against off at the hall spawn and in the white gallery, on and off pictures of each room in `tests/.out/lab1-camera/` or `LAB1_SHOTS`); a phone profile (the finish stays off and builds nothing). `LAB1_CAMERA_ONLY=on TEST_DPR=2 LAB1_NO_TIMING=1` makes the pictures alone at twice the density.

## Not covered

- Safari, trackpads, real phones, real graphics cards, frame rate, how it looks (a human judges that).
- Films: this Chromium may not decode them. Blocked outside hosts (fonts, Vimeo) and film errors are printed as notes, not failures.
- Pointer lock after Close (the known Safari problem). Headless Chromium grants the lock, so it cannot show that bug.
- The About portrait test uses a fixed spot (x 0.3, z -20.2); if the room moves, update `browser.test.mjs`.

## Known: memory pile-up after Enter on a computer profile

Once the page holds the pointer (it asks for pointer lock when ENTER is clicked), this headless browser queues mouse events faster than the slow software-drawn page takes them. Measured Dec 16 on the lab page: the page's process grew by 2 GB in half a minute and stayed there, 1.2 GB of it queued pointer events (with extra mouse listeners added for the measurement it reached 5 GB and was killed); with the lock refused the same click cost under 30 MB. It is the headless browser's doing, not the page's, and it is the reason a computer-profile page here can need 3 to 4 GB or get killed after Enter. The memory test refuses the lock for its computer profile (`Element.prototype.requestPointerLock` answered with a rejection, so the page falls back to drag-to-look). The other browser tests still take the lock.

## Add a test

Browser tests are in `tests/browser.test.mjs`, one `T('name', async () => {...})` each, run in order on the already-loaded page. `T` runs in every group, `TC` only in the core group (films refused), `TL` only on the lab, `TF` only in the lab's films group; `TLN`/`TF` checks for features newer than the oldest lab we test against (3188ba4) are skipped under `TEST_LAB_REF`. Useful helpers there: `pose(x, z, yaw)` stands somewhere, `aimAt(pred)` turns until a painting is under the reticle, `shot(name)` saves a screenshot, `analyse(page, png)` says whether a picture is flat. `window.__gallery` has `setPose`, `where`, `focus`, `canStand`, `open`, `close`. Page-free checks go in `tests/static.test.mjs`. A test must fail when the thing it checks breaks; do not weaken one to get green.

Selectors: `#enter`, `#jump` (intro buttons), `#intro.gone` (entered), `#modal` (hidden attribute) with `#mtitle` and `#mclose` (project page), `#about` with `#aclose`, `#hud`, `#loadmsg` (load error text).
