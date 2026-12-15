# 4.0 lab: Dec 15 changes from the SLAINSITE 4.0 chat

Companion to `claude/lab-todo.md` (its rules still hold) and `claude/lab-3d-worx.md`. Kept as its own doc because other chats are writing the long ones. All of this is in `lab/index.html` only unless a line says live.

## Tuner (T): new dials, with a heading over each group

The tuner now prints a heading over each group of dials (`__TN`). "Haze" in every room's picture finish is named "Room haze". New lists are new keys in `__TA`, so no saved dial list changed length.

### Train: "Window glass" (`__TW`, key `trainGlass`), commit `12878cb`

| # | Dial | Default | What it does |
|---|---|---|---|
| 0 | Reflections | 0.6 | The car's interior mirrored in the glass (far wall, windows, lamps, ceiling dome) |
| 1 | Grime | 0.4 | Film of dirt, thicker toward the pane's edge |
| 2 | Streaks | 0.5 | Horizontal wipe streaks |
| 3 | Glass tint | 0 | Smoked glass over the clear part of the pane |
| 4 | Frost width (cm) | 7 | Frosted band in from the frame's rounded edge; 0 removes the frost |
| 5 | Frost density | 0.8 | How opaque the frost is |
| 6 | Frost grain | 1 | Size of the sand-blast grain (higher is finer) |
| 7 | Frost raggedness | 0.3 | 0: a clean band with a fine etched line inside it. 1: frost that has crept in unevenly, no line |
| 8 | Frost brightness | 1 | How much daylight the frost carries |

- The reflecting pane (`Te`, shader `oM`) used to draw nothing while the live lake showed; the lake windows were clear glass. It now lies over the lake as well as the painted scenery. Its blending keeps the alpha under it (custom blend, alpha factors zero and one), so the lake's 0.25 mark for the edge smoothing survives.
- The frost is one GLSL block (`__FRG`: `paneEdge`, `frostM`) shared by `Te` and the lake pane `TeL`. Under frost, `TeL` scatters the lake picture by up to 3% of the screen and writes alpha 1, so the edge smoothing treats frost as ordinary picture.
- Dials reach the shaders through `__WIN.gw0`, `gw1`, `gw2`, set every frame in `__wv`.

### Main hall: "Sun and ambience" (`__HX`, key `hallSun`), commit `12878cb`

| # | Dial | Default | What it does |
|---|---|---|---|
| 0 | Sun angle (°) | 0 | Turns the key light about the hall; the fill light stays opposite it |
| 1 | Sun height (°) | 46 | Key light's height above the horizon |
| 2 | Sun colour (K) | 2850 | Key light's colour temperature; 2850 K is the hall's own #FFAD5C |
| 3 | Ambience, high | 1 | Ambient light above the split height |
| 4 | Ambience, low | 1 | Ambient light below it |
| 5 | High / low split (m) | 2.2 | Blended over 1.2 m |
| 6 | Ceiling ambience | 1 | Ambient light on faces looking down |
| 7 | Floor ambience | 1 | Ambient light on faces looking up |

- Sun: `__hxTick` (inside `W1`, called from the per-frame light update). When angle or height changes, both lights' shadow cameras are refitted to the hall (`__sunFit`) and their shadow maps redrawn (`__sunBake`) without the walls and furniture on the side each light comes from, as the load-time bake does. Untouched dials leave the load-time shadows as they are.
- Ambience: `__hamb(Ft.scene)` wraps every MeshStandard material in the green world (cache key `|hamb`) and scales `irradiance`, `iblIrradiance` and `radiance` inside the hall's footprint only (world position from `vViewPosition`), so the train, side rooms and desert are untouched. **These four dials did nothing until `a804b88` (16:36)**: `__hxTick` set the uniforms only if `window.__HAU` existed, and `__HAU` is a `var` inside the wrapped main script, never on `window`. Fixed by naming `__HAU` directly. The ceiling dial also scales `totalEmissiveRadiance` on faces looking down above 5.3 m, because the pressed-tin cove is lit mostly by its own emissive picture. Values a browser saved for dials 3, 4, 6, 7 while they were dead are reset to 1 once (`cs_hamb1` in localStorage). Headless check: ceiling 0.3 dims the tin; ambience 0 takes the wall view from 29.7 to 21.6 mean; floor 0 takes the carpet from 34.9 to 20.8.
- "Room haze" is the hall finish's existing fog dial.

## Other lab changes on Dec 15

| What | Commit | Notes |
|---|---|---|
| Desert: glowing panels | `12878cb` | The train's painted scenery planes (`__WIN.sc`) were re-shown every frame by the lake code, so they glowed in the desert where the hall is hidden. They now stay hidden while `__BH.on` |
| Desert: music | `12878cb` | The hall's song fades to nothing along the 2.5 m doorway and is silent outside the gate (Dec 14 it carried 11 m over the sand; Slain, Dec 15: no music outside the door) |
| Intro | `cfb640b` | THE SECRET GALLERY, compact card lower left, hall darkened and blurred 4.5 px until Enter (Slain picked mockup A). Wide layout rules are overridden by a block at the end of the intro CSS |
| Waterfalls room | lab `73ddf2d`, live `9651d86` | Lighting-lab port (uplights, haze) taken out, lab and live and the Secret Gallery Mobile artifact; states "lab falls lit" and "live falls lit" hold the lit versions. Slain will refine in the lighting lab first |
| White gallery exit | `cbb6c89`, `9802e50` | End wall 1 m thick (`__NX` 0.6 m added on the gallery side), tall niche portal by default, passage walls drawn from both worlds |
| Far doorway picture | `92b4106`, `f08ece8`, `f9c3833` | Drawn at the train's pixel density; takes no smoothing history while the eye moves, takes it while still |

## Freezes round the train (Slain, Dec 15 15:22), commit `4001015`

Measured in Slain's Chrome (Claude driving, 1600 x 873 at 2x) with WebGL calls timed per frame:

| Freeze | Cause | Before | After |
|---|---|---|---|
| Every crossing of the 3D WORX picture chain's edge: 5 to 8 m short of the train door in the hall, and the far door's threshold | `setPipe` set `__wxPipe.pr`, and `or()` took it as the picture size, so the canvas and every picture buffer of both worlds were rebuilt | 150 to 285 ms each time | an ordinary frame (21 to 29 ms) after the first two crossings (about 130 ms) |
| First look into the train after loading | About 70 textures uploaded in one frame, then a second long frame | 478 ms, then 791 ms | worst frame 127 ms |

- **`or()` no longer takes the chain's picture size.** The chain still switches the sample count (MSAA 4), turns the temporal smoothing and FXAA off, and pauses softening, within 14 m of the door. `window.__wxPipe.pr` and `__wxPipeReq` are now unused by `or()`.
- **Trade-off, for the 3D WORX chat:** near the door the picture is at the lab's current size. When the lab has softened the picture for frame rate (it reaches 1.0x on Slain's Mac within a minute or so), the door is drawn at 1.0x where the chain used to force 1.3x. With that, the train runs at 37 fps toward the white gallery (was 16), 51 toward the hall (was 24) and 74 at a window (was 32). If the door must be at 1.3x, hold the whole lab at one size (stop the softening, item D12) instead of changing size at the chain's edge.
- **`warm()` uploads every still texture of the green world during loading** (`renderer.initTexture`; not video, not render targets; computers only, as `warm` is).
- Still seen and not fixed: one 715 ms frame inside a video frame upload (`texSubImage2D`) at z -8 facing the train door, and one 357 ms frame in the train with no WebGL call in it. Items D6 and D7 (cap the films playing, smaller loops) are the likely answer to the first.

The tuner opens with the tilde key as well as T.

## Close in Safari (open)

Slain: after Close on a project page or the About portrait, Safari hides the pointer but the view does not turn, and the next click reopens the same page. The lab's CLOSE TEST readout (lab only, 12 s, bottom left) showed: lock requested at 0 ms, granted within 6 to 72 ms, then one `mousemove` of 0 px and no more until Esc. So Safari holds the lock and sends no movement.

Tried in the lab:
1. Five lock requests over half a second (`68621eb` era): no change.
2. `pointermove` turning the view when no `mousemove` arrives (`9653f33`): Safari sends neither.
3. `42f3dc0`, untested by Slain at the time of writing: in Safari on a computer the Close buttons of project pages, About and the radio sit 72 px down and 28 px in (`body.saf`), and the look is never requested with the pointer in the top 64 px ("Click to look around" is offered instead). Theory: Safari's 49 px "mouse pointer is hidden" banner slides in over the top of the page, the pointer resting where Close was ends up over the banner, and the page gets no movement.

If 3 fails, next to try: request the lock on `mouseup` after a short delay instead of inside the click; or exit and re-request the lock on the first key press.

## Dec 15, 16:00 to 17:00

- **Glow threshold** (every room's picture finish) runs to 5, was 1.6. The hall's skylight glass is a MeshBasic material at about (5.1, 3.7, 2.5) times its picture, so no threshold under 1.6 took it out of the bloom. At 5 the skylight's wash is gone and the glazing bars are crisp.
- **Frame readout, K (lab only)**: frames a second, slowest frame, frames over 50 ms, draw calls and triangles per frame over all passes, picture size and quality level, pictures and shaders held, hall films playing, room and position. `window.__pfToggle()`, `window.__pfRead()`. For screenshots from Safari.
- **3D WORX start-up check** (`92471d8`): counts only seconds in which the page drew a frame. The loader waits on animation frames, so a load left in the background tripped the 90 s clock ("door styles had not started").
- **Git collision**: this chat and the 3D WORX chat each saved a state in the same minute (16:17, 16:18). The rebase paired the two new state files as a rename and wrote conflict markers into both, and into `states/states.json`. Repaired by hand. Check `states/*/index.html` for `<<<<<<<` after any rebase that touches `states/`.

### Diagnosis before lab goes live (Slain's Chrome, Claude driving, 16:40 to 16:57)

Frame rates here are lower than the 15:30 measurements (train 37 / 51 / 74). Not yet known why: the 3D WORX additions since, or Slain's Safari running the lab alongside. Draw calls and stall causes do not depend on that.

| Where, facing | fps | Draw calls | Triangles | Notes |
|---|---|---|---|---|
| Spawn, first minute (2265 x 1236, Medium) | 18 | 721 | 0.88 M | 7 to 8 films playing |
| Spawn, later (1600 x 873, Low) | 32 | 694 | 0.85 M | |
| Hall centre, toward the train | 34 | 736 | 0.85 M | |
| Hall centre, the other three ways | 31 to 36 | 97 to 170 | 0.37 to 0.54 M | |
| Hall z -8, toward the train door | 22 | 941 | 0.83 M | |
| Train, toward white / toward hall / window | 21 to 25 / 25 / 43 | 784 / 419 / 198 | 0.69 / 1.04 / 0.36 M | |
| White gallery z -36, away / back to train | 28 / 30 | 548 / 616 | 0.35 / 1.03 M | |
| z -52 to -70, facing the falls | 19 to 22 | 41 to 94 | 0.03 M | few draws, slow: the cost is per pixel (water shader, mirror) |
| Falls z -70, looking back to the train | 17 | 876 | 0.81 M | |
| Falls z -80 | 50 to 67 | 19 to 34 | 0.03 M | |

Findings:
1. **First-sight stalls on the first walk from spawn to the door**: 0.43 s (5 shaders), 1.47 s (3 shaders, one a film material), 1.68 s on first facing the train (3 `archlit` shaders, the stair), 0.41 s nearing the door (`wxGlyphRing` and two more, plus 70 pictures uploaded). On the first load after a deploy (cold shader cache) one of these was 6.7 s and the quality ladder fell to Low and stayed. `warm()` runs before the 3D WORX boot adds its objects and before films make their materials. Fix: a second warm pass after `window.__WX` is set, covering the door's own scenes, and upload the door's pictures then.
2. **The train is drawn in full from anywhere in the hall** when the eye faces it: about 600 draw calls more than any other direction, including at spawn 22 m away. Items D13 (hall-side train doors) and D4a (white gallery only inside the doorway).
3. **7 to 8 films play at spawn** (D6).
4. **Waterfalls**: 20 fps with under 100 draw calls. Per-pixel cost. Not on the list before: half-size water or a cheaper water shader.
5. **Load time**: 15 s with a warm cache, 47 s on the first load after a deploy.

### Built during loading (`631f3bf`, 17:10)

Finding 1 above, fixed for the stair, door and vault. At the end of the 3D WORX `boot()` (glue script in `lab/index.html`): one dry run of `VT.update` and `D.update` (the door draws its deep scene into its own picture), then `G.warm()`, which is `Ft.warm()` again (`__WXG.warm`, skipped on phones as the first warm is). Takes 244 ms in Slain's Chrome (`window.__wxWarmMs`).

Same first walk, worst frame per step, before and after: spawn 272 to 57 ms; turning round at the spawn 427 to 190; within 14 m of the door 1469 to 123; first facing the train 1684 to 233; nearing the door 411 to 58. Still built at first sight: seven ShaderMaterials (five on entering the hall's middle, two on facing the train), not yet identified. Not measured in Safari.

3D WORX chat was told by Slain to stop pushing at 16:39. Slain pasted "Copy all" at 16:40 and said he would refresh and finalize the dials before they are baked as defaults; the 16:40 paste is not final.

### Glow, quality levels, haze, wording (`414d462`, 17:05)

- **Low on computers keeps the glow, the edge pass (FXAA) and the grade.** `W1`'s composer returned early at `te.level==="low"` with only the render pass, the temporal pass and the output pass, so at Low there was no bloom, vignette, saturation, contrast or tint: the dialled finish vanished when the quality ladder fell, and the Glow dials did nothing. The early return is now `te.level==="low"&&Ma` (phones only). `Rc[2].bloom` is `!Ma`, so the white world's bloom also stays on computers. Low still means picture size 0.8, no torch shadow, reflections at 0.33.
- **Glow threshold has a soft knee**: `k.threshold=.7*dial`, `smoothWidth=.6*dial` (stock pass: 0.01, a hard cut).
- **Room haze takes light**: fog colour = the finish's dark colour + `__hzL`, eased. Hall: 0.12 x key intensity x (key colour, half way to grey). Train: (0.10, 0.085, 0.06). Other rooms unchanged. Before, more haze only darkened the room (fog colour near black), which read as an inverted dial. Headless: haze 0 clear, 0.03 warm haze at the far end, 0.06 heavy.
- **"Clue" is "piece" in visitor-facing text**, live, lab and the Secret Gallery Mobile artifact (version `1797321734-e3e4`): Pieces found, Piece N of 30, Piece already found, Piece found, N of 30 pieces found. Ids, CSS and code names keep `clue`. Left alone: two lines of screenplay text in the script reader ("He notes the clues...", "has no clue what's going on").
- State saved before: `lab before glow haze`.

### 18:10 to 18:30: bake, white floor, hall floor edge, intro hover (local commits `b9194b6`, `72e78ff`; NOT pushed at the time of writing)

Held on Slain's word: 3D WORX was pushing train build settings; nothing to be baked in until that has gone through. Push with the usual fetch, rebase, push once he says so, then check in his Chrome.

- **Baked dials.** A block just before `for(let k in __TA)__TD[k]=...` writes Slain's "Copy all" of 18:08 over the built values, list by list, skipping any list whose length differs (console warning). So the defaults, and "reset", are his look. Values: hall exposure 1.5, haze 0.013, glow 0.5, threshold 2.78, vignette 0.63, saturation 1.28; hallLights [1.3, 0.38, 0.4, 0.83, 1.31]; hallSun [45, 85, 4500, 0, 1.63, 5, 0, 0.16] (ceiling 0: the tin ceiling is black by his choice); white [2.9, 0.58, 0.59, 0.8, 2]; trainGlass reflections 0; train exposure 1.39; trainLights as `levels.json`.
- **Open:** `lab/worx/levels.json` says train Exposure 1.49; his paste says 1.39. The levels block writes into a browser's saved dials once when it is new, so it can override the baked 1.39. Ask Slain which he wants, or have 3D WORX set 1.39.
- **White floor** (`$g`, cache key `wfloor4`): `pol` fixed at 0.5 and `rough` at 0.8 (no polished patches), `wob` zero, three taps (was five) at LOD 1.3 to 2.8, mirror picture 0.45 / 0.35 / 0.25 of the screen by level. Headless render: soft even reflections, no pools.
- **Hall floor edge** (in `__hamb`, cache key `|hamb2`): on faces looking up below 0.25 m inside the hall, `radiance` and `reflectedLight.directSpecular` fade to nothing over the last 1.3 m to a wall (from 0.25 m). Slain's screenshot showed a white highlight on the black floor strip at the foot of the east wall by the R34L17Y doorway; that room has white point lights 2.6 m behind the wall, and point lights cast no shadow, so the likely cause is their highlight on the hall floor. Not reproduced before the change; the strip is clean in a render after it.
- **Passage floor at the white gallery exit (Slain: "doesn't carry the reflection"), not changed.** The mirror floor does run under the 1 m wall (its area reaches `zF + 0.5`). What it mirrors there is the plain underside of the passage, in the wall's shadow, so it reads as a matte grey band. Hiding the lining from the mirror pass would make the floor show the gallery ceiling right up to the passage walls, which is the "seeing under walls" fault. Options put to Slain: leave it, or light the underside of the passage.
- **Intro buttons**: rainbow outline on hover again (`#intro #enter:hover` rule after the new card's rules, which outranked the old hover background).

### 18:25 to 19:35: what went out and what is still held

- **Pushed** (`b9194b6`, `a2b6786`, `8afeb84`): intro rainbow hover; white floor satin finish and smaller mirror; hall floor shine fading at the walls; and the exit passage fix below. Slain asked why the floor still had puddles (it was held with the bake), so everything except the bake was split out and pushed.
- **Held, local only: the baked dials** (commit `56b2553` in this session's clone; block text also at `/tmp/bake_block.txt`). Slain 18:42: 3D WORX's train settings stay, so the bake leaves out `train` and `trainLights`. Push when he says 3D WORX has posted.
- **Cream panel on one side of the exit passage** (Slain 18:22, "glitches of haze in the doorway"). Cause, found after three wrong guesses: the white room's sun (`Tn`, from (-15, 15, 5), colour ffc894) comes from behind the end wall. The white world has no train there, the lining's inner slab casts no shadow, and the wall's thickness is outside the sun's shadow picture, so the passage side at x = +0.72 took full sun. Fix: `_n.mats.wallMat` gets one more wrapper (`|nsP`, added once in `__doorSkin`) that zeroes the directional light for fragments with |x| < 1.06 and z behind the wall's gallery face. Render from the gallery and from the train: both sides of the passage now the same grey.
- Wrong guesses, for the record: unseen shadow sheets across the openings (the area is outside the shadow picture); the train's window sun on the reveal; the train-lit reveal past z -31.6. All three were taken out again. A test that set `__WT` without calling `__tuApply()` changed nothing, which hid the sun as the cause for a while: **white-room dials only apply through `__tuApply()`**.

### 20:10 to 20:50: "door styles had not started after 90 s of the page drawing (WXG true, WXD true)" (`2c13752`, pushed)

- What the message means: the gallery was built and the door group existed, but `import(lab/worx/doors.js)` had not answered, with no error. `doors.js` has a top-level `await` on its glyph atlas (`lab/worx/glyphs/atlas.webp`, 1.9 MB) and imports three r170 from jsdelivr, so its import waits on both. Slain's Chrome reported a 1.15 Mbit/s connection at 20:45; a load there took over 80 s. Likely cause: a slow or stalled fetch, not a code fault. Not reproduced.
- Fix in the glue script of `lab/index.html`: `imp(u, ms)` = `import()` raced against 20 s plus a 3 s grace (the grace matters: after a long main-thread stall the timer fires before a finished import is delivered; without it a headless run reported a false "no answer in 20 s"). `boot()` uses `imp` for doors.js and vault.js; `__wxBoot` retries up to four times at a fresh address; the check every 45 s of drawing restarts it up to three more times, then reports. `__wxErr` shows its red box in the lab only (live: console), and a first-try failure goes to the console, not the box.
- `<link rel="preload" as="image">` for the atlas in the head, so it is cached before the door asks.
- **Not done, offered to Slain:** serve three r170 from the site instead of jsdelivr. Tried and reverted: it needs the import map written by script with full addresses (lab has `<base href="../">`), and that could not be tested in Safari.
- Headless check with the CDN files served locally: door started 7.7 s after the gallery was ready, no box. The check in Slain's Chrome did not finish (slow connection, call timed out).
- The bake is still held: local commit `c1560e9`.

### 21:00

- **Bake pushed** (`dfacda1`) after 3D WORX's train settings landed (`c12620d`, which also made `__TL` 14 long: two candle dials appended, so a browser's saved 12-long train lighting list is ignored and the new defaults apply). The bake covers every list except `train` and `trainLights`.
- **Phone load failure reported by Slain** (screenshot): "Loading stopped: null is not an object (evaluating 's.getShaderInfoLog(A).trim') [graphics reset after 135 shaders and 98 pictures, 119s into this step]" at 98%. That is a lost WebGL context during the train's shader step; the null error is three.js reading a shader log from a dead context. 119 s in one step points to the tab sitting in the background or the phone reclaiming graphics memory. Not known yet: lab or live, and whether he left the tab. Ideas if it is the lab: one automatic reload after a context loss during loading; skip or lighten the 3D WORX door on phones (its deep scene, the 1.9 MB atlas).

### 21:55 to 22:25: load failures (`21ad675`, live and lab, pushed; Secret Gallery Mobile artifact updated too)

Slain: "solve all load issues ASAP". Two failures that evening, on a connection his Chrome measured at 1.15 Mbit/s:
- Desktop, lab: "The galleries could not be loaded (Load failed)". That is `KM()`'s single `fetch("data/gallery2.json")` (5 MB, 3.7 MB gzipped) failing. Now `KM()` tries `KM1()` up to four times (1.5, 3, 4.5 s apart; later tries with `cache:"reload"`), with "Connection dropped. Trying again (n of 4)" on the loading screen. Headless: two forced failures, third try loads.
- Phone, live: "graphics reset after 135 shaders and 98 pictures, 119s into this step". On `webglcontextlost` before loading has finished (`qh` false) the page reloads itself, at most once in three minutes (`sessionStorage cs_gl_reload`); a second loss in that window shows the old message. Headless on the live page: forced `loseContext()` at 9 s, page reloaded and loaded.
- Lab only: the door check counts only once `__WXG` and `__WXD` exist (it had reported "did not start after four tries (WXG false, WXD false)" when the gallery itself had failed). The atlas preload in the head is replaced by `(new Image).src=...` right after the gallery data arrives, so it no longer competes with the gallery data on a slow line.
- A phone-emulated headless load of the live page (touch, iPhone UA) completed with 238 shaders and no errors, so the day's live changes did not break the phone path.
- Still heavy, not addressed: the page is 1.8 MB, the gallery data 3.7 MB, the atlas 1.9 MB; at 1 Mbit/s a first load is over a minute before any film. Candidate: split the paintings out of `gallery2.json` into image files the browser can cache and fetch in parallel.

### 22:10: "loading very very slow" measured in Slain's Chrome

Same minute, same machine: jsdelivr 0.69 MB in 0.5 s (10.7 Mbit/s); threejs.org (also GitHub Pages) about 0.5 s for the same file; `cslain.github.io`: the lab page 0.67 MB in 13 s, `doors.js` 0.16 MB in 4.8 s, `regular.mp4` 1.12 MB in 57 s (about 0.2 to 0.4 Mbit/s), and the gallery data still at 6% after 71 s. githubstatus.com: all operational. So his line is fine and this site's host is delivering slowly to him. Not confirmed from GitHub's side; throttling of this site after a heavy day of reloads is the likely reading (each load pulls tens of MB of film from the same host). Two films (`redbull.mp4`, `regular.mp4`) download alongside the gallery data from the first second and share that budget. Ideas: hold every film until the gallery data is in; move the films off GitHub Pages to a host meant for video before live traffic.

### 22:30 correction

The site is **not** 1.2 GB. What GitHub publishes is the tracked files: about 533 MB, of which `sphere/` is 428 MB in 48 files. The 1.2 GB figure counted untracked files in this session's clone. GitHub Pages limits (docs.github.com, github-pages-limits): published site 1 GB, bandwidth soft limit 100 GB a month, 10 builds an hour (soft), rate-limited requests answer 429. Dec 15: 59 deploys, busiest hour 12 (15:00 Tokyo). No 429 was seen, only slow transfer, so the slowness is not tied to a documented limit. `calebslain.com` (3.5, WordPress) is on DreamHost; its `/secretgallery/` page points at the GitHub copy, and every 4.0 file is served by GitHub Pages.
