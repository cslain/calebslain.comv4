# Overnight report, Dec 16

Everything here is on `dev`. Nothing went to `main` or the live page. All checks were run in headless Chrome with software rendering. Nothing was seen in Safari or on an iPhone.

## Result

The lab on `dev` should hold on your iPhone where the public link crashed. The full test suite passes: 80 of 80 (commit `4c133be`, 32 minutes).

The public lab link still runs `main`, so it has none of this until you say to move `dev` to `main`.

## The phone crash

Likely cause: on phones the lab started every film the moment Enter was pressed (23 playing), and the white gallery's films kept playing whenever the train's far doorway was in view. The 3D WORX door adds another 320 MB a few seconds after loading.

| Estimated memory just after Enter, iPhone 17 Pro profile | MB |
|---|---|
| Live | 753 |
| Lab on `main` (public link) | 1,434 |
| Lab on `dev` | 1,172 |
| `dev` plus the door fix (held) | 948 |

Correction: I said 3D WORX's evening push caused the crash at Enter. That was wrong. Memory at Enter is the same before and after their push. My test was failing because two test browsers shared one memory pool on this machine.

Why the reload looked stripped: after a crash the page restarts phones at Low quality, which has no haze. The lake outside the train is computers-only by design.

### A trade-off already made, phones only (yours to reverse)

- White gallery films show a still until the visitor is in the far half of the train.
- Enter starts only the hall films already in view.
- Risk: films now start outside the tap, and iOS may block that in Low Power Mode. Untested.

## Fixed in the lab, no visible change

| Fix | How checked (headless) |
|---|---|
| Curtain tie-back | Test fails on the old page, passes on the new |
| Black wall beside the train doorway | Wall brightness 2.5 to 23.7, against 57.3 for the arch |
| Glow buffers leaked on each quality change | Textures 316 to 427 over five changes before; 294 to 294 after |
| Hall films kept playing under an open page | 4 of 5 playing before; 0 after, back two frames after Close |
| Films kept playing in a hidden tab | 14 playing before; 0 after, all back on return |
| Blank advertising cards in Portfolio view | 0 of 16 filled before; 16 of 16 after |
| Loading bar stalled at 66% | Size check fails before, passes after |
| Old intro card restored, smaller, more blur | You approved it |

## Your iPhone check (after `dev` goes to `main`)

1. Open the lab in a fresh tab, wait 30 seconds on the intro card, then tap Enter.
2. Reload and tap Enter at once. If only this one crashes, the door starting up on top of the films is the cause.
3. Walk to the train and the lock door.
4. With Low Power Mode on, walk through the train into the white gallery. Do the films play?
5. If it crashes, note whether the page reloads by itself or goes black.

## Decisions for you

### Go or no-go

1. **Move `dev` to `main`.** Puts all of the above on the public lab link. Live page unchanged.
2. **The door fix, branch `fix/phone-crash-worx`.** About 120 MB less on a phone, no change to the look. It edits 3D WORX's door file, so it needs your word or theirs.
3. **The curtain fault and the glow buffer leak are also on the live page.** One-line fix each, needs your word.

### Trade-offs, not done

| # | Problem | Option | Compromise |
|---|---|---|---|
| 1 | On phones the door loads 320 MB for everyone | Start it only when the visitor nears the train | A stall of a second or two on first approach |
| 2 | On computers Enter starts nine far-room films | Stop it (one line) | In a Safari that blocks autoplay they may stay frozen |
| 3 | If graphics are lost after loading, the page freezes | Reload once, or show a notice | Reload loses the visitor's place; a notice leaves them stuck |
| 4 | Advertising films compete with the gallery data at start | Hold them until the data is in | Either hall films or white gallery screens arrive later. Pick which waits |
| 5 | The radio retries a failed song forever | Limit retries | Music comes back later after a dropped connection |
| 6 | Train and white gallery are drawn in full whenever the hall faces the train | Draw them simpler from a distance | The view through the doorway is less detailed until you are near |
| 7 | Many films play at once | Cap the number | Screens at the edge of view show a still |
| 8 | Some loops are heavy (one is 1080p at 7.5 Mbit/s) | Re-encode smaller | Slightly softer picture |
| 9 | The lake outside the train loads for every computer visitor (6 MB, about 130 MB of graphics memory) | Load it on approach | Lake appears a moment late |
| 10 | On live, T opens the dial panel for any visitor | Lab only | You lose the panel on live |
| 11 | The page keeps about 170 picture canvases after sending them to the graphics card (160 to 260 MB) | Free them | Needs an audit that none is redrawn; a miss shows as a blank picture |

The rest of the audit's trade-offs (waterfalls frame rate, quality only steps down, background-tab sound, splitting the gallery data, the grey passage floor, unused fonts and files, window resizing, access basics, duplicate portfolio clips) are in `docs/audit-dec16-findings.md`, T5 to T16.

### For 3D WORX (their files)

- Glyph sheet tinted whole, twice: 95 MB. Fixed on the held branch.
- About 60 door pictures kept after upload: 82 MB.
- Door's second scene drawn every frame within 14 m, whichever way the visitor faces.
- Door buffer at 4 samples on phones: 18 MB over what the page uses.
- A stalled `levels.json` leaves the door style never shown.
- The door hum ignores the M key and hidden tabs.
- A second copy of three.js is loaded.

Detail: `docs/audit-dec16-findings.md`, W1 to W9.

## Tests

- 80 checks across live, lab, lab with films, and phone. Memory budgets at Enter and over the whole run for each.
- The suite waits for free memory before starting a browser. All jobs on this machine share one 14.3 GB pool, and two test browsers at once fill it. That was the cause of every "crash at Enter" in my tests.
- Known test-browser fault: mouse events pile up once the page holds the pointer (about 1.9 GB). Visitors are not affected.

## Open

- Checked: the lab does not leak when quality changes. Four runs, every counter level. The 1.1 GB seen in one test run was the test browser's mouse-event pile-up.
- The live page still has the glow buffer leak that the lab fix removed: 11 buffers kept on each change back to Medium (textures 189 to 299 over ten changes). A visitor meets it once unless they press G repeatedly. Same one-line fix as the lab, needs your word.
- Cloudflare film switch: data and films load from the bucket; "picture after Enter" not yet rerun on the fixed suite. Off by default.
- Saved states rotated out by overnight saves: "live falls lit", "pre-pad-solve", "lab before ambience fix", "lab before glow haze". All recoverable from git history. Pinned states intact.
- `CLAUDE.md` open item 3 (Close in Safari) was closed by another chat in `4c48412`. The file needs updating.
- Still yours: which keypad animation, and what looks wrong in the main hall lighting.
