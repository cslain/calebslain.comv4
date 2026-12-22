# What is in the lab and not on the live site, and how to merge Astra's work

Written Dec 22, 2026. For Slain, and for any agent (Astra included) that picks up the gallery.

## The one-paragraph version

The live page (`index.html`) last changed on Dec 15, at commit `21ad675`. Since then 136 changes have gone into the lab (`lab/index.html`, `lab/worx/`) and LAB.1 (`lab1/`). None of them are on the live site. The newest lab build is commit `339f75d` on `main`, which is what the lab links serve. Everything below was checked in headless Chrome only. Nothing has been confirmed in Safari or on the iPhone, so every row is unproven until Slain looks.

Links: lab https://cslain.github.io/calebslain.comv4/lab/?v=339f and LAB.1 https://cslain.github.io/calebslain.comv4/lab1/?v=339f

## 1. What the lab has that live does not

### Loading and staying up (phones first)

| Fix | What it does | Checked |
|---|---|---|
| Data first | The gallery's data is asked for before any film. Films wait until it is in. | Data in 32 s against 101 s, ENTER at 153 s against 233 s on a slowed test line. 3 of 3 |
| ENTER only when ready | On phones the sound is built behind the loading bar, and ENTER waits for ten quick frames in a row (5 s ceiling). | Tap answered in 121 ms against 620 to 800 ms on a slowed test phone |
| Films start one at a time | No burst of thirteen films at ENTER. White gallery films wait 6 s after ENTER, or start at once when the visit begins there. | Test passes on the merged build |
| No film restarts | A film keeps playing 5 s after it leaves view. The white gallery to train crossing no longer restarts eight films at once. | Two full rounds on a phone profile: each film started at most twice, none downloaded twice. Not compared against the old build |
| Dark picture after returning | If the picture comes back dark after another app, a cover says "Reloading the gallery" and the page reloads once, back to the same spot. | Cases 1 to 4 pass |
| Interrupted loads | One interrupted load never drops the quality. A second inside five minutes offers TRY AGAIN or LIGHTER MODE. Low Power Mode's 30 frames a second is not counted as slow. | 7 of 7 |
| Graphics lost during loading | The page waits, then carries on or reloads once, and puts the visitor back where he stood. | Passed on its branch. Phone version not rerun on the final build |
| Door on phones | The door's code starts 4 s after ENTER in small steps, tints its glyphs a cell at a time, and draws its inner world at half size. | Door held 65 MB in the hall, 151 MB at the door, worst total 925 MB against a 1,250 MB budget |

### The door, the pad and the stairs

| Fix | What it does | Checked |
|---|---|---|
| 3D WORX door, vault, stairs, train props | All of 3D WORX's work from Dec 15 and 16, including the column solve Slain picked. | Their tests pass |
| Door starts locked | Every load starts with the door locked. `?keepdoor=1` remembers it open. | Pass |
| Door stand-in | A still of the green door covers the wooden door from the start and fades out when the real door shows. The wooden door now reaches the doorway top. | Phone test passes. Brightness of the still is close, not exact, at near angles |
| Smoother frame lines | The door's green frame lines never draw thinner than about 1.5 pixels. | Before and after pictures at 6 m |
| Lock pad round two | Tap off the pad to leave it. The guide highlights only when every piece is found. Opening E is the default. ENTER's tap area sits on the drawn button. | Phone 1 of 1, pad 5 of 5 |
| Stairs | With wooden walls, the star ceiling, its green border and the neon are never in the scene. The ceiling is wood. | 13,824 lines of sight from 12 spots: none reaches the star pieces. Computer profile only |

### Controls and look

| Change | What it does |
|---|---|
| Start view | The visit starts in the hall's corner looking across the room, not down the train. |
| Phone controls | A plain joystick bottom left, a RUN button bottom right that works with a second finger. No night button. |
| Keys | Space hops, C crouches, Return or P opens the portfolio view, the radio is Shift+P. |
| Piano | Seated, the home row plays the right hand. The sign names the chord under the looked-at key. Notes unpack one at a time on phones. |
| Intro card | The old landing card, about 18 percent smaller, over the dark blurred hall. |
| Small fixes | Curtain tie-backs, the train's outer end wall lit through the arch, the waterfall no longer muffled on the west side, Safari Close buttons 52 px down, the loading bar uses the real data size, the lake outside the train windows as one picture on phones. |

### Tools for finding problems (lab only)

- Address switches: `?at=hall|train|lockdoor|traindoor|white|falls|sphere`, `?mute=1`, `?worx=0`, `?films=0`, `?q=low|medium|high`, `?keepdoor=1`, `?padopen=<name>`.
- Recorder: `?dbg=1&run=<label>` sends a log to the Cloudflare collector. One line a second with place, frames, slowest frame and films playing, plus a line for every freeze over a quarter second.

### LAB.1 only (`lab1/`, the lab plus experiments)

| Feature | State |
|---|---|
| Willy's Revolver | On the desert rock. Click or tap to fire, U or DROP to drop, L or LIGHT for the jade beam. Recorded shots (two .45 takes and one .38), bullet holes on walls, wood, metal, glass and pictures. Beam on train glass and the phone LIGHT button are unchecked. |
| Camera finish, reflections | Built, off by default (`?camera=1`, `?reflect=1`). Slain saw no difference. |

`lab1/index.html` is generated from the lab by `python3 tools/make-lab1.py`. It is never edited by hand.

### Demo pages

- `lab/demos/cipher-solve/opening.html`: the pad opening options (opens on F, "Smooth").
- `lab/demos/gunshot/index.html`: the gunshot recordings.

## 2. Known problems and unfinished work

- **Nothing here is confirmed in Safari or on the iPhone.**
- **Open door on the stair ceiling.** For the first 2 m at the top of the stairs the open door still lies on the ceiling showing its rings. Covering it with wood is a small change. Slain has not decided.
- **Sound on iPhone after the ENTER fix.** The sound is now set up before the tap. Standard practice, not tested on a phone.
- **Phone memory.** Graphics memory is 560 to 770 MB in the lab against a target near 300. The cuts are half done on branch `work/phone-diet`, behind `?diet=0`, stopped by a usage limit. Not merged.
- **Bench with white cushions.** Not reproduced. The only cushioned bench renders the same in old and new builds.
- **Gun.** The full gun test has never passed end to end here (the test machine runs out of memory). Its parts pass.
- **General lag on the Mac.** Not explained. A recorded walk (`?dbg=1&run=mac2`) on the current build would show where.
- **Films host.** The films are still on GitHub Pages. Moving them to a host built for video is still the recommendation before real traffic. Slain's decision.

## 3. How to merge Astra's work back

### Before Astra starts

1. **Start from the current build.** Commit `339f75d`, the `main` branch of `cslain/calebslain.comv4`. A copy from before Dec 18 is missing the stairs, ENTER, door and film fixes, and work built on it will undo them.
2. **Write down the starting point.** Whatever comes back should say "built on 339f". That one fact makes the merge mechanical.

### While Astra works

| Do | Why |
|---|---|
| Change `lab/index.html` and `lab/worx/*` only | The lab is where experiments go |
| Make small, targeted edits to `lab/index.html` | It is one large squeezed file with lines up to 15,000 characters. A reformatted or rebuilt copy cannot be merged; every fix above would have to be redone by hand |
| Put new, self-contained things in their own files | A new file never conflicts. `lab1/features/gun.js` and `lab/worx/doors.js` are the pattern |
| Leave `lab1/index.html` alone | It is generated. I rebuild it after the merge |
| Leave `index.html`, `data/`, `media/`, `sphere/` alone | That is the live site. It changes only on Slain's word |
| Leave `states/` alone | Saved copies. They conflict on every merge and carry nothing new |
| Keep the code rules | Every material with `onBeforeCompile` needs its own `customProgramCacheKey`. A dial list never changes length. Lab-only keys test `__LAB` |
| Keep the repo rules | It is public: no credentials, no personal details, no commercial music |

### What to bring back

In order of preference:

1. **A branch named `astra/...`** on the repo, if Astra is ever connected to GitHub.
2. **Only the files that changed**, with the starting commit named.
3. **A ZIP of everything.** Works, but slowest: I have to work out what changed first.

Plus a plain list of what changed and what Slain approved.

### What I do with it

1. Compare Astra's files with `339f75d` to get exactly what Astra changed.
2. Apply those changes on top of whatever the lab is by then. Where both sides touched the same stretch of the page, I resolve it by hand and tell Slain which fix won.
3. Rebuild `lab1/index.html`, run the fast checks, and run the render checks for whatever area changed.
4. Put it up on the lab links with a fresh `?v=` address, marked unproven until Slain looks.

### If Astra rebuilds instead of edits

If Astra produces a new page of its own (its own build, a new chatgpt.site app, a rewrite), it is not a merge. It is a port in one direction or the other:

- **Astra's build becomes the base:** the tables in section 1 are the list of fixes to carry over. The phone loading and staying-up fixes are the ones that took the longest to find and are the most likely to be lost.
- **The lab stays the base:** Astra's new look or feature is rebuilt in the lab from its code and pictures.

Either works. It should be a choice made on purpose, before the work starts.

## 4. Going live

`python3 tools/states.py promote` copies the lab over the live page. Only on Slain's word. Before that:

1. Slain's look at the lab in Safari and on the phone.
2. Sound confirmed on the iPhone.
3. The stair ceiling decision.
4. A decision on the films' host.

LAB.1's extras (the revolver) do not go live with a promote. They live in `lab1/` and would be added to the live page as a separate step.
