# To-do list, with the check each item must pass

Set up Dec 16 on Slain's word: every note of his becomes a row here, each row names the check that proves it, and nothing is handed to him as ready until that check has passed on the merged lab build. Checks run in headless Chrome, not Safari; the last column is what only he can confirm.

Status words: **open** (not started), **building**, **published, unproven** (on the lab link, its check not yet passed or not yet written), **checked** (its check passed on the merged build), **confirmed** (he has seen it).

Updated Dec 16, 17:50 Tokyo.

## Phone: stays alive and smooth

| # | His note | Done means | Check (file, what it asserts) | Status | His phone confirms |
|---|---|---|---|---|---|
| 1 | Lab reloads itself on the iPhone | Door on, Medium, six minutes and a walk to the far doorway, no reload | `tests/phone-memory.test.mjs`: door module holds nothing at the hall spawn, is started and under budget at the lock door; walk total under 1,250 MB | checked (43 of 43 before the last merge) | Seen once at Medium with the door started; six-minute run still owed |
| 2 | Freeze frame walking toward the train | No frame during the door's start noticeably longer than a normal frame there | New: walk hall to lock door on the phone profile, fail if any frame exceeds the baseline budget | building | Walk to the train, no hitch |
| 3 | Ceiling freezes walking down the stairs | The stairwell view keeps following all the way down, looking ahead or down | New: step down the stairs, assert the door's inner picture is redrawn every step | building (first fix was a guess and did not work) | Walk down looking down |
| 4 | Enter on the lock pad stalls | Enter responds at once | New: time from tap to first solve frame, longest frame in between, under a budget | building | Tap Enter |
| 5 | Door design wrong on the phone (right on the Mac) | Same settings, ring count and depths on both; pictures match at the same pose | New: compare door settings and built rings, phone profile against computer | building | Look at the door |
| 6 | Booted when switching apps during the loading bar | Leaving and coming back mid-load carries on; a reload only as a last resort, once | `tests/gl-loss.test.mjs`: forced graphics loss at two points in loading, hidden and not, phone and computer: early (under 68%) waits and carries on without reloading; later reloads once, never loops, quality unchanged | checked in headless Chrome, Dec 16 (lab only) | Switch apps during loading |
| 7 | Look degraded after leaving for minutes | Shadows, floor mirror, lake picture rebuilt on return, same spot | `tests/gl-loss.test.mjs`: forced graphics loss after ready in the hall, train window and white gallery, phone and computer: one reload when the page is back in front, same place and facing, no card, same quality, picture within tolerance of the one before | checked in headless Chrome, Dec 16 (lab only; the rebuild is a reload, not in place) | Leave two minutes, return |
| 8 | Door showed open on first sight | A browser that never solved the lock sees it closed and locked; nothing behind it reachable | New: fresh profile, door closed, `canStand` false past it | checked (`tests/published-phone.test.mjs` and `tests/published-lab.test.mjs`, Dec 16, headless) | Fresh tab |
| 9 | Enter button shown before the page can respond | Card stays "loading" until the first pictures are drawn | Covered in `phone-tap`: Enter works on first tap; add a time-to-respond assert | checked (`tests/published-phone.test.mjs`, Dec 16, headless) | Tap Enter on load |
| 10 | Low quality after a crash loses the skylight glow | Decide: keep the glow at Low on phones (about 90 MB) or not | His call | open | |
| 11 | Debug boxes on screen | No readout without `?dbg=1`; no Close test box without `?closetest=1` | Add to `phone-switches`: neither element visible on the plain address | checked (`tests/published-phone.test.mjs`, `tests/published-lab.test.mjs`, Dec 16, headless) | Plain link |

## Piano

| # | His note | Done means | Check | Status | He confirms |
|---|---|---|---|---|---|
| 12 | Make it as simple as possible; seated, two rows play | Seated: A row right hand, Z row left hand; Q, W, E, arrows or half a second looking away stands; mouse still plays | New `tests/piano.test.mjs`: A plays and does not stand; Q and arrow stand; 0.6 s away stands, 0.3 s does not; not seated A does not play | checked (`tests/piano.test.mjs` 15 of 15 on the merged build, Dec 16) | Mac, sit and play |
| 13 | Sign must follow where you look, not taps | Dot on keys shows the keys text, dot on a card shows the cards text | Same file, phone profile: read the sign's text for both aims | checked (`tests/piano.test.mjs` 15 of 15 on the merged build, Dec 16) | Phone, look at keys then cards |
| 14 | Show that the looked-at key sets the chord | Third line names the chord and changes with the key | Same file: line text changes when the aim moves a key | checked (`tests/piano.test.mjs` 15 of 15 on the merged build, Dec 16) | Phone |

## Look and sound

| # | His note | Done means | Check | Status | He confirms |
|---|---|---|---|---|---|
| 15 | White gallery floor: clean, steady, like the train's | Reflection steady while walking, no blobs; no more memory on phones | Before and after pictures at his screenshot's spot; frame strip while walking | open (job stopped early) | By eye |
| 16 | Waterfall muffled on the west walkway | Full sound everywhere in the waterfall room; muffle only in the Ford room | New unit check on the muffle rule at four spots | checked (`tests/published-lab.test.mjs`, Dec 16, headless) | Stand at the spot |
| 17 | "29 left" card on one line | One line at 390 px wide | Add to phone target: text height equals one line | checked (`tests/published-phone.test.mjs`, Dec 16, headless) | Phone |
| 18 | Halo fix (halos keep their size when open) | As the 3D WORX script | Picture of the open door, before and after | published, unproven | Mac |
| 19 | Rebake all lighting after any dial change | Staged: train on phones, rebake on dial change, hall, white gallery | Per stage | open | By eye |
| 21 | Lower the train's cost: merge what never moves, then bake its light | Step 1: a count of every train object by finish, moving or clicked. Step 2: merged carriage, same picture. Step 3: baked light on phones | Step 1 is a list. Step 2: draw count facing the train before and after, pictures from four poses must match. Step 3: frame time before and after | open | By eye, and smoothness on the phone |
| 22 | Free the page's painted pictures once the graphics chip has them (about 144 MB on a phone) | Stage 1: a list of every painted picture, its size, and whether it is ever repainted. Stage 2: phones free the ones never repainted, right after sending. Stage 3: on a graphics loss they are repainted (pairs with row 7) | Phone memory estimate drops by the listed amount; pictures from every room match before and after; a full walk shows no blank surface; forced graphics loss recovers | open | Walk every room on the phone |
| 23 | Jump with Space (a little hop), crouch with C | Space hops about 0.35 m and lands in under half a second; C lowers the eye while held; neither passes through anything or stands the visitor up from the piano (Space stays sustain there). Portfolio view moves off C and Space to Return and P (the on-screen button stays); the lab-only radio panel moves from P to Shift+P | New: eye height rises and returns on Space, drops while C is held, position unchanged; Return and P open the portfolio; at the piano Space still sustains (`tests/jump-crouch.test.mjs`) | built in the lab (branch work/jump-crouch). Passed in headless Chrome Dec 17: `tests/jump-crouch.test.mjs` (8 checks, lab target) plus the fast check in `static.test.mjs`. Not seen in Safari or on a trackpad. Space and C near the piano (within 1.5 m) stay sustain and a note, so no hop or crouch there; Return and P do nothing while seated. Close keys for the portfolio view are now Esc, Return and P (C and Space no longer close it). Hop 0.35 m in 0.4 s, crouch 0.5 m, walking 35% slower crouched | Mac |
| 24 | Lock pad: Enter ignores the first several taps (Slain, Dec 17, still happening after the opening hitch was fixed) | With the code in, one tap on Enter starts the solve every time | Real taps on the phone profile at 0.1 s, 0.5 s and 2 s after the last digit; one click on a computer; fails on the old code | building | `fix/pad-enter-taps` |
| 25 | Lock pad: the flash and outward snap at Enter is disturbing; the falling letters stay as they are (Slain, Dec 17) | A demo of the current opening and three calmer ones; he picks; then it goes on the door | Demo page loads with no errors and each variant runs to its end; frame strips sent to him | building | `demo/pad-solve-opening` |
| 26 | Walking straight from the hall to the train, the lock door is still wooden and only appears after looking away and back (Slain, Dec 17) | The real door is in place by the time a visitor walking at full speed from the spawn can see it, on phone and computer, without bringing back the phone crash at Enter | Walk the straight line at run speed: door module started and the door drawn before it is in view; phone memory checks still pass | open | after row 24 (same files) |
| 27 | White gallery pictures black on the phone, Low on a first load, a revisited tab put back where it was (Slain, Dec 17: `?at=white`, LAB.1, "reset to low quality within a couple of seconds", "it put me back at the door when it should've started it over") | A phone placed in the white gallery by `?at=` or put back there after a graphics reset has the nine wall films playing within a minute; a paused film is started again every 45 frames and on a touch; the saved place for the graphics-reset reload is single use (under 20 s, reload only, dropped on a cache restore); the crash mark's time is renewed every 5 s and a mark older than ten minutes is not a crash; the frame-rate watch gets its grace again after coming back and when the films start | `tests/phone-white-films.test.mjs` (0 of 9 on bc13fa0, 9 of 9 after), `tests/phone-white-walk.test.mjs`, `tests/phone-low-start.test.mjs` | published, unproven until the full phone run passes (branch `fix/white-gallery-pictures`) | `?at=white` on the phone |
| 20 | The two reference posts on X | Dropped on his word, Dec 16 | | dropped | |

## Coming: LAB.1

Brief received Dec 16, saved as `docs/lab1-brief.md` (six cinematic items in order 1, 8, 4, 5, 7, 10, then props). Fork is made once the door and piano fixes above are merged, so LAB.1 starts with them. Models to be copied into `lab1/props/` by Slain.

## Parked, built in part

Permanent green joystick (`work/joystick`), advertising films loading in idle time (`work/stagger-ads`), lighter film loops (need his eye), Blender setup, slainfire in code for the portrait.

## Needs his word (live site)

The waterfall muffle and the graphics-loss fault exist on the live page too. Both are lab-only until he says.
