# Handoff: test the lab on Slain's iPhone (through iPhone Mirroring on his Mac)

For a chat that can see and control his Mac screen. Written Dec 16. Background: `CLAUDE.md` and `docs/overnight-dec16.md` in this repo.

## The job

Test the fixed lab on his real iPhone 17 Pro and report what happens. Change nothing in the repo. Push nothing.

Why: the public lab link crashed his iPhone three times (at Enter, near the lock door, walking to the train). Fixes are on the `dev` branch, checked only in headless Chrome. A real phone is the only proof.

## Get the fixed lab onto the phone

The public lab link still has the old, crashing version. Serve the fixed one from his Mac instead:

1. In Terminal on the Mac:
   ```bash
   cd ~/Dev/calebslain.comv4 && git switch dev && git pull && npm run dev -- --host
   ```
2. Terminal prints a "Network" address such as `http://192.168.x.x:5173/`. The phone and Mac must be on the same wifi.
3. In the mirrored iPhone, open Safari at that address plus `/lab/`.
4. Confirm it is the fixed version: the intro card is the older, smaller design, not "THE SECRET GALLERY".

If the phone cannot reach the Mac, stop and tell Slain. Do not push anything to make it work.

## Before each run

Close every other Safari tab on the phone. Use a fresh tab for each run. A tab that crashed restarts at Low quality (no ceiling haze), which hides problems.

## The runs

| # | Do | Watch for |
|---|---|---|
| 1 | Load, wait 30 seconds on the intro card, tap Enter | Crash, black screen, reload |
| 2 | Fresh tab. Load, tap Enter the moment it is ready | Same. If only this run crashes, say so |
| 3 | From the hall, walk to the train | Crash on approach, stalls, missing walls or props |
| 4 | Walk to the lock door (east door) and stand in front of it | Crash, stall when the door comes into view |
| 5 | Walk through the train into the white gallery | Films should show a still from the hall and start playing in the far half of the train |
| 6 | Tap a painting, then Close | Page opens, Close returns to the gallery |
| 7 | Turn on Low Power Mode. Fresh tab. Repeat runs 1 and 5 | Do hall films and white gallery films play, or stay frozen |
| 8 | Stand in the hall for two minutes, turning | Heat, stutter, crash |

Then, for comparison only, run 1 and run 4 on the public link: https://cslain.github.io/calebslain.comv4/lab/

## For any crash, record

- Which run and where he was standing.
- Whether the page reloaded by itself (memory) or went black and stayed (graphics lost).
- Whether Safari showed "A problem repeatedly occurred" or "This webpage was reloaded".
- A screenshot.
- After the reload: is the ceiling haze missing (that means Low quality).

## Also note

- Anything that looks broken in Safari on the phone: layout, buttons under the notch or toolbar, touch controls, sound, films that never start.
- Rough smoothness: smooth, choppy, or unusable, per area (hall, train, white gallery, waterfalls).

## Report

Short, plain words, result first. A table of the eight runs with pass or fail, then crash details, then other faults with screenshots. Say plainly what was not tested. Slain passes the report to the "SLAINSITE 4.0" Claude Code session, which makes the fixes.

## Rules

- Nothing to the live site, `main` or `dev`. This is a test only.
- Never type passwords or handle credentials.
- Do not use the desktop app's browser pane; he browses there. Close any tab you open on the Mac.
- No model names or personal details in anything written to the repo. It is public.

## Start positions and mute (lab only)

- `/lab/?at=hall`, `?at=train`, `?at=lockdoor`, `?at=traindoor`, `?at=white`, `?at=falls`, `?at=sphere`: after Enter the visitor stands there, facing the thing. Does nothing on the live page.
- `/lab/?mute=1` starts with the radio and room sound off. Combine: `/lab/?at=lockdoor&mute=1`.

## Switches for finding the crash (lab only, they combine)

- `?worx=0`: the 3D WORX door module never starts (no `lab/worx` file is asked for; the lock door is a plain wall).
- `?fardoor=0`: the train's far doorway does not draw the other world, and the white world is not drawn from the green side.
- `?films=0`: no film is loaded or played.
- `?q=low`: start at Low and never raise it (the G key too).
- `?dbg=1`: a small readout top left (minutes since Enter, x, z, quality, textures, geometries, draw calls of the last pass, films playing/loaded, canvas size, door module) and the same line saved once a second. If the last session did not end cleanly, the intro card shows "Last session ended at: ..." (the saved line, UTC time first).
- Example: `/lab/?at=lockdoor&dbg=1&worx=0&films=0&mute=1`.
- With `?dbg=1` the log is also sent to the collector (calebslain-dbg.calebslain.workers.dev) every 4 s under a session id; add `&run=worx0-a` to name the run. A crashed session is marked "RELOADED AFTER UNCLEAN END" at the next load. Nothing is sent without `?dbg=1`.
- `?q=medium` or `?q=high` start at that level and ignore the phone crash flag for that load (without a `?q=` a page that follows a crash starts at Low). With `?dbg=1` the collector header says the starting quality and whether the crash flag was set at load, and events note the flag being set or cleared.
