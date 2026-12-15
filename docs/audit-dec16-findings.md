# Lab audit: findings (origin/dev at 4131527, Dec 15)

## Summary

1. 34 findings: 9 SAFE, 16 TRADEOFF (his call), 9 OTHER-TEAM (3D WORX code). Read from code and file measurements only. Nothing was loaded in a browser, nothing was run in Safari or on a phone.
2. SAFE comes in two kinds. "SAFE-INVISIBLE": nothing on screen can differ. "SAFE-FIX": a fault goes away and the visitor sees only the fault gone (S2, S6, S7). If the night's rule is read strictly, hold the three SAFE-FIX items for him.
3. Biggest waste found: every time the picture chain is rebuilt (crossing the 14 m ring round the lock door on a fast machine, the G key, an automatic quality drop) the old glow buffers are never freed, about 20 MB of graphics memory each time (S1).
4. Biggest robustness hole: if the browser takes the graphics away after loading has finished, the page stays frozen with no message and no reload (S2). Live shares it.
5. Films: 18 advertising films (14 MB) start downloading in the first second, ahead of the 5 MB gallery data (S5). Hall films keep decoding behind every open page (S3) and in a hidden tab (S4).
6. Portfolio view opened before the advertising films have arrived leaves those cards blank for the rest of the visit (S6). Likely on the slow host.
7. The loading bar's size figure is wrong (3.25 MB against a real 5.0 MB), so the bar reaches its 66% mark when a third of the data is still to come (S7). Live shares it.
8. Phone crash leads for the agent on that job (not duplicated here): W1 (the door tints the whole 3072 x 4032 glyph sheet once per colour, about 50 MB of canvas each), W2 (the door's second scene is drawn every frame within 14 m whichever way the visitor faces), T15 (facing the train doorway from the hall switches on the whole white world: 9 more films and a second world drawn).
9. Standing items D4a, D6, D7, D13 are all trade-offs and are written up as T1 to T3 with options.
10. Live today: T opens the developer dial panel for any visitor, and Y switches edge smoothing (T7). His call, and a live change.
11. The lake outside the train (6.2 MB, about 130 MB of graphics memory) loads for every computer visitor 3 seconds after the first picture, whether or not they go near the train (T4).
12. Practical hazard for the fixers: `lab/index.html` has lines up to 127,000 characters. Two agents editing the same physical line will conflict. `safe-batches.md` lists the physical lines per batch; batches do not share a line.
13. `CLAUDE.md` is stale on one point: the Safari Close fix is confirmed by Slain (commit 4c48412), so open item 3 is closed.
14. Not assessed: anything needing Safari, a real phone, frame timing, the network (this session cannot reach github.io or calebslain.com), the outside links in the press lists, `lab/demos/`, and `tools/`.
15. Line numbers below are physical lines of `lab/index.html` at 4131527. Snippets are exact text to search for.

Classes: SAFE-INVISIBLE, SAFE-FIX, TRADEOFF, OTHER-TEAM. Size: S under an hour, M a few hours, L a day or more.

---

## SAFE

### S1. Old glow buffers are never freed when the picture chain is rebuilt (SAFE-INVISIBLE)
- Where: `lab/index.html` line 8720, `V&&(V.dispose(),Tq&&Tq.dispose()` (the builder `D` inside `W1`). Live has the same builder.
- Evidence: `D()` runs whenever the quality level or the sample count changes. It calls the composer's `dispose()`, which in the bundled three r170 frees only its two picture buffers and the copy pass (`dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}`). The passes are dropped without `dispose()`: the bloom pass (11 half-float buffers), the AO pass at High, the FXAA, grade and clamp passes. Rebuild triggers: the 3D WORX chain switching samples 0 to 4 and back at 14 m and 16 m from the lock door (only when the picture is above 1.1x, so fast machines and sharp screens), the G key, each automatic quality drop.
- Size of the leak (computed, not measured): bloom buffers are about 0.92 x picture pixels x 8 bytes. At the 2.8 million pixel cap that is about 20 MB per rebuild, more at High with AO.
- Who: computer visitors who walk past the door several times or press G. Slow growth of graphics memory, ending in a tab reload on Safari. Wasteful, not visible until it bites.
- Fix: in `D()`, before `V.dispose()`, call `dispose()` on every pass in `V.passes` that has one. The freed objects are already unreachable, so the picture cannot change.
- Size: S.
- Test: after ready, read `renderer.info.memory.textures`, call `__gallery.setQuality(2)` then `(1)` ten times, read again. Must not grow. Fails today.
- Gain: about 20 MB of graphics memory per rebuild; removes a slow leak.
- Live: shared (G key and automatic drops only).

### S2. Graphics taken away after loading leaves a frozen page with no message (SAFE-FIX)
- Where: line 12503, `function __stop(i){if(qh||` and the `webglcontextlost` listener in `jM`. Live has the same code.
- Evidence: the listener reloads the page only while loading (`if(!qh)`). After loading it calls `__stop("the graphics were reset")`, and `__stop` returns at once when `qh` is true. Nothing else listens. three.js handles a restore internally, but the baked shadows (`autoUpdate=false`), the baked reflections and the doorway pictures are never redrawn, so a restored page would be lit wrongly. On phones Safari usually does not restore at all.
- Who: phones under memory pressure and computers after a graphics driver reset or some sleep/wake cycles. Broken: frozen or black picture, controls dead, no explanation.
- Fix: when the loss comes after loading, do what the loading case already does: show "The graphics were reset. Loading again…" and reload once, under the same once-in-three-minutes guard (`cs_gl_reload`); on a second loss inside that time show a plain "Reload the page" message.
- Why SAFE-FIX and not a trade-off: the only visitors affected are looking at a dead page. Caveat: the reload puts the visitor back at the entrance, and the message is new on-screen text after loading. If either needs his word, hold it.
- Size: S.
- Test: after ready, `renderer.forceContextLoss()`; expect a navigation (or the message) within 2 s. Fails today.
- Gain: a dead page becomes a recovered one.

### S3. Hall films keep decoding behind every open page (SAFE-INVISIBLE)
- Where: line 12495, `function Cv(` (the frame loop returns early on `mn`), and `function M1(` at line 8464 (the only place hall films are paused). Live shares it.
- Evidence: opening a project page, About, the script, the keypad, the radio panel or Portfolio view sets `mn`. `Cv` then returns before `Ft.update`, so `M1` never runs and the 5 to 8 hall films that were playing carry on decoding. The white-world films are paused on open (`Uh=_n.videos.filter`, `Nh=_n.videos.filter`); the hall's list `ko` is not. The 3D picture is not redrawn while a page is open, so those films cannot be seen moving.
- Who: everyone opening a project in the green hall, most of all phones and Safari, where a Vimeo player or the portfolio's own clips then compete with up to 8 hidden decoders. Wasteful; on phones a possible cause of clips failing to start.
- Fix: in `Cv`, the first frame `mn` is true, pause every playing film in `ko`. No resume code is needed: `M1` restarts the wanted ones within 200 ms of the page closing, as it does today after looking away.
- Why invisible: the canvas is frozen while a page is open; on close the films resume as they do after any turn of the head.
- Size: S. Touch only line 12495 (do not edit the openers on lines 12306 to 12313: batch C edits 12311).
- Test: open a film page, then `__gallery.films().filter(f=>!f.paused).length` must be 0; close, and within 1 s it must be above 0 again when a film is in view.
- Gain: 5 to 8 fewer video decoders while any page is open.

### S4. Films keep decoding when the tab is hidden (SAFE-INVISIBLE)
- Where: line 12315, the `visibilitychange` listener beginning `so&&document.hidden&&so.bus.gain` (it mutes sound only). Live shares it.
- Evidence: the only two `visibilitychange` listeners set a session flag (phones) and fade four sound buses. No film is paused. Animation frames stop in a hidden tab, so the 200 ms film check stops too and whatever was playing keeps playing.
- Who: anyone who leaves the tab open in the background. Battery and decoder waste; on phones more memory held while in the background, which is when Safari reclaims pages.
- Fix: on hidden, pause every film in `ko` and `_n.videos` (not the sphere film, not the radio). On return nothing is needed for the hall (`M1` resumes). For the white world set `vl=false` so `ZM` starts them again on the next frame.
- Why invisible: the page cannot be seen while hidden; on return the loops carry on from where they stopped.
- Size: S.
- Test: with films playing, override `document.hidden` to true and dispatch `visibilitychange`; all of `ko` and `_n.videos` paused. Set back and dispatch; playing again within 1 s.
- Gain: no decoding in background tabs.

### S5. 18 advertising films download from the first second, ahead of the gallery data (SAFE-INVISIBLE)
- Where: line 5910 `function yS(` (fetches a whole film as a blob), line 6444 `Be.dataset.zone=ye` (17 white-world screens, each calling `Uo(Be,G,…)` while the white world is built at script start), line 12223 `Uo(i,dM,` (forza). Live shares it.
- Evidence: the white world is built at the top level of the script, before `jM` asks for `data/gallery2.json`. Each screen calls `yS`, so 18 fetches (14 MB in `media/adv/`) start at once. The notes of Dec 15 record two of them; the code starts all 18. On the host as measured (0.2 to 0.4 Mbit/s) they share the line with the 3.7 MB the visitor is waiting on.
- Who: every first visit; badly on a slow line. Slow.
- Fix: queue the `yS` fetches made before the gallery data has arrived and release them when `window.__PAINT` is set (or when the data load gives up).
- Why invisible: these screens are in the white gallery, at least 40 m of walking from the entrance, and show black until their film arrives, as they do today on a slow line. Depends on S6: do both in one batch, S6 first.
- Size: M.
- Test: log requests during a throttled load; no `media/adv/*.mp4` request may start before `data/gallery2.json` has finished. Fails today.
- Gain: on a slow line the gallery data arrives up to several times sooner (it no longer shares the line with 14 MB).

### S6. Portfolio cards and project pages stay blank if opened before an advertising film has arrived (SAFE-FIX)
- Where: line 12311, `t.src=n.currentSrc||n.src` (the portfolio's observer), and line 12482, `u.src=c.userData.art.video.src` (project page screens). Live shares both.
- Evidence: an advertising card copies the address from the white-world video element. Until that film's blob has arrived the element has no address, the card gets an empty one, and `dataset.asked` is already set, so it is never tried again. "Portfolio view" is a button on the intro card, so a visitor on a slow line can be there within seconds.
- Who: visitors on a slow connection who open Portfolio view or an advertising project early. Broken: blank cards for the rest of the visit.
- Fix: give the card the film's file path and call `Uo(card, path)`; `yS` already shares one download per file, so the card fills when the film arrives.
- Size: S.
- Test: hold `media/adv/*` responses, enter, open Portfolio view, Advertising tab; release the responses; every card's video must get a `src` and play. Fails today.
- Gain: no blank cards.

### S7. The loading bar thinks the gallery data is 3.25 MB; it is 5.0 MB (SAFE-FIX)
- Where: line 506, `window.__PAINT_BYTES=3248619`. `data/gallery2.json` is 4,996,464 bytes. Live has the same figure.
- Evidence: `KM1` counts decoded bytes against this figure (`fl(6+60*Math.min(1,a/i)…`). At 65% of the download the bar is at its 66% mark and stays there, and the loading captions run out early.
- Who: everyone, noticeable on a slow line. Cosmetic: the bar sits still for the last third of the biggest download.
- Fix: set the figure to the file's size. The only visible change is a bar that keeps moving.
- Size: S.
- Test: static test, `__PAINT_BYTES` within 2% of the size of `data/gallery2.json`, both pages.

### S8. The radio retries a failed song every 3 seconds for ever (SAFE-INVISIBLE)
- Where: line 12350, `setTimeout(nx,3e3)`.
- Evidence: the `error` handler on the radio's audio element moves to the next song after 3 s with no limit. If the songs cannot be fetched (offline, host stalled) it requests one every 3 s for the rest of the visit.
- Who: visitors on a failing connection. Wasteful (requests and console errors); adds load to a host that is already slow.
- Fix: stop after one full round of failures and try again only when the visitor next comes near the radio; or double the wait each time up to a minute.
- Size: S.
- Test: answer 404 for `media/radio/*`, count requests over 60 s; must level off.

### S9. A stray global in the frame loop (SAFE-INVISIBLE)
- Where: line 8722, `hzl=(b.color.r`. Lab only.
- Evidence: `hzl` is assigned every frame without being declared, so it is written to `window`. Harmless today; a name clash waiting to happen.
- Fix: declare it with the two variables before it. Size: S. Test: `'hzl' in window` is false after a frame.

---

## TRADEOFF (not to be made; his decision)

### T1. The train and the white gallery are drawn in full whenever the hall faces the train (D13, D4a)
- Where: `function wp(` and `__wpD` (line 12495 region), `_v` (the two-world frame). Measured Dec 15: about 700 draw calls facing the train against 100 to 200 other ways.
- Evidence read: from the hall, `wp()` is true whenever the far doorway box is in the view cone (`Math.abs(et.x*(1-i))<1.5`). The far doors default to "none" (`__DR[0]` is 0), so the white world is then drawn too (every other frame beyond z -8), with its floor mirror every third frame, and its films are started (`ZM(e||t)`). At the entrance the far doorway is a few dozen pixels.
- Options: (a) hall-side train doors that stay shut until the visitor is near (D13): biggest saving, changes the look of the train's end from the hall. (b) Draw the white gallery only from inside the train (D4a): the far doorway shows a still or a flat tone from the hall. (c) Keep everything but draw the white world only inside the doorway's screen rectangle: the same picture in principle, slight difference in glow at the doorway's edge, more work to build (L).
- Compromise: (a) and (b) change what is seen from the hall; (c) costs a day and a careful look.
- Gain: roughly 500 draw calls and one whole world's drawing when facing the train from the hall; on phones also 9 fewer films (see T15).

### T2. How many films play at once (D6)
- Where: line 8464 `function M1(` and `Ze={max:…?5:8`; `function ZM(` for the white world.
- Evidence: the hall already caps films at 8 (5 in Safari and on touch), chosen by how squarely they face the eye, checked every 200 ms. The white world has no cap: all 9 non-octagon screens play whenever the white world is drawn, and all 9 octagon screens as well within 3.5 m of that room. Up to 18 at once.
- Options: (a) lower the hall cap (say 4 and 3). (b) Give the white world the hall's rule (only screens in front of the eye, capped). (c) Leave.
- Compromise: a film that comes into view starts from a frozen frame a moment later; with a low cap, films at the edge of view stand still.
- Gain: each film is a decoder plus a texture upload per frame. The Dec 15 stall of 715 ms was inside a film frame upload.

### T3. Smaller film loops (D7)
- Evidence (measured from the files): `media/wall2/r34.mp4` is 1920 x 1080 at 7.5 Mbit/s, 4.2 MB, the others in that folder are 960 x 540 to 1280 x 720 at 1 to 2 Mbit/s. `media/films/about.mp4` is 540 x 540 at 5.2 Mbit/s, 4.3 MB. Hall films outside Safari also build mipmaps on every frame (`h.generateMipmaps=!s.plain`).
- Options: (a) re-encode the two heavy loops to match the rest (about 6 MB saved, less decode work). (b) Also drop per-frame mipmaps (films shimmer more at a distance). (c) Leave.
- Compromise: (a) slightly softer R34L17Y loop close up; (b) visible shimmer on distant films.

### T4. The lake outside the train loads for everyone, 3 seconds in
- Where: line 8722, `w.fr>200&&se.z>v.z1-8`. Lab only.
- Evidence: the condition is true anywhere in the green world after 200 frames, including behind the intro card. It fetches 6.2 MB (`media/alpine/`) and uploads two 7184 x 1200 pictures, one 2048 square and three 1024 square with mipmaps: about 130 MB of graphics memory (computed). Computers only.
- Options: (a) start it when the visitor passes the middle of the hall toward the train. (b) Start it after Enter and after the films in view have arrived. (c) Leave.
- Compromise: a visitor who runs straight to the train may see the painted scenery in the windows for a few seconds before the lake appears.
- Gain: 6.2 MB less competing with the first films on the slow host; 130 MB of graphics memory spared for visitors who never board.

### T5. Waterfalls room runs at about 20 frames a second (per-pixel cost)
- Known from Dec 15 (under 100 draw calls, slow). Options: half-size water picture; a cheaper water shader; leave. Compromise: softer water. Not examined further here.

### T6. Graphics quality only ever goes down
- Where: line 12495, in `Cv`: `Graphics lowered to keep things smooth`, `Picture softened…`.
- Evidence: the watch lowers picture size and then the level, and nothing raises them again. Dec 15: one 6.7 s shader stall on a first load dropped the lab to Low for the visit.
- Options: (a) climb back one step after a long run of fast frames. (b) Ignore the first minute. (c) Leave.
- Compromise: (a) can make the picture change size back and forth on a borderline machine.

### T7. Developer keys work for visitors
- Where: line 12301, `(i.code==="Backquote"||i.code==="KeyT")&&__tuToggle()`, `i.code==="KeyY"`. Live today: `i.code==="KeyT"&&__tuToggle()` and KeyY are there too. In the glue script `[` and `]` change the door style and a pasted block changes levels (see W6).
- Evidence: the handbook's rule is that lab-only keys test `__LAB`. T, tilde and Y do not. On live a visitor who presses T gets the dial panel, and what they move is saved in their browser.
- Options: (a) gate T, tilde, Y, `[`, `]` and paste on `__LAB` or on a `?tune` address, in the lab now and on live with his word. (b) Leave (he may use T on live himself).
- Compromise: (a) he needs the `?tune` address to dial on live.

### T8. The radio and the sphere film keep sounding in a background tab
- Where: `function __radMix(` (line 12350 region) and the `visibilitychange` listener at 12315.
- Evidence: train, falls, fire and room tone are faded on hidden. The radio's gain and the sphere film's gain are only set inside a frame, and frames stop in a hidden tab, so they stay at the level they had.
- Options: (a) fade both on hidden, restore on return. (b) Leave: music carrying on can be what a visitor expects.

### T9. Split the paintings out of the 5 MB gallery data (offered Dec 15, not started)
- Evidence: the file is 24 JPEGs as text (4.99 MB, 3.73 MB over the wire) plus 2 KB of real data. As separate files the bytes are the same but they load side by side, are cached one by one, and the page no longer holds 5 MB of text for the whole visit.
- Compromise: 24 requests in place of one on a host that may be throttling; the retry logic has to be rebuilt per picture; the Secret Gallery Mobile artifact needs its own answer. Size: L. Not a job to do unattended.

### T10. Passage floor at the white gallery's exit reads flat grey (open item 5)
- Options as put to him on Dec 15: leave, or light the underside of the passage. A look, so his.

### T11. Two fonts are named for painted text but never loaded
- Where: `600 150px "Cormorant Garamond",Georgia,serif` and `"DM Sans"` in the canvas drawing code; the page loads only IBM Plex Mono.
- Evidence: there is no font-face or link for either, so `document.fonts.load` returns at once and the text is drawn in Georgia or the system font. Both pages.
- Options: (a) load the two fonts (the painted titles change face). (b) Take the names out (no change on screen; this half is safe). (c) Leave.

### T12. Heavy or orphaned files
- `media/caleb-slain-fire-portrait.gif`: 13 MB, 197 frames, used only by `images/index.html` and the page's search data. A video with a poster would be about 1 MB. Compromise: image search may treat a video differently from a GIF.
- `media/slainfire-hair.mp4`: 5.7 MB, named by neither page. Delete, or keep if something outside this repo links to it.
- Not checked: whether anything on calebslain.com 3.5 links to either.

### T13. Resizing the window rebuilds every picture buffer on every step
- Where: line 12301, `window.addEventListener("resize",()=>{…or(),qh&&bp()})`.
- Options: wait 150 ms after the last step before rebuilding (the picture is stretched for that moment), or leave (the drag stutters). Minor.

### T14. Access basics
- Pinch zoom is switched off (`maximum-scale=1, user-scalable=no`), needed for the touch controls.
- Reduced motion is honoured for the page's CSS animations only; the walking bob, the train's sway and the intro blur ignore it. Option: zero the bob and sway when the setting is on.
- Dialogs move focus to Close but do not hold it; Tab can reach buttons behind an open page. Not recommended tonight: the fix touches focus handling next to the Safari Close fix he has just confirmed.
- Title is "Caleb Slain — Gallery Walkthrough" while the share title is "Caleb Slain". `sitemap.xml` and the canonical address point at www.calebslain.com, which is still the 3.5 site. Fine until the domain moves; worth a look then.

### T15. Phones: what switches on when the train comes into view (adjacent to the crash job)
- Evidence read: (1) On Enter, `hp()` plays all 18 white-world films and `Ft.begin` plays all 13 hall films inside the tap, 31 decoders for up to half a second. This is probably deliberate (a tap is what lets films play in Low Power Mode), so it is not a safe removal. (2) From the hall, as soon as the far doorway is in the view cone, `ZM(true)` starts the 9 white-world films and the white world is drawn into the doorway picture. With 5 hall films that is 14 films and two worlds on a phone, at the moment the visitor walks toward the train. (3) A hall film that reports one decode error is marked dead for the visit (`f.dead=!0` on `error`), which is what a refused decoder would do.
- Options: on phones, keep the white world's films paused until the visitor is aboard the train; show the far doorway as a still from the hall; retry a dead film once later. All need a real phone to judge.

### T16. Portfolio clips are a second copy of the hall's loops
- `media/films/*.mp4` (9.6 MB, used by Portfolio view and project pages) and `media/wall2/*.mp4` (14 MB, the hall) hold the same loops in different crops and sizes. Sharing one set would save a download per film opened. Compromise: the card's crop or sharpness changes.

---

## OTHER-TEAM (3D WORX: `lab/worx/*` and the glue script at the end of `lab/index.html`)

### W1. The door tints the whole glyph sheet once per colour (phone crash lead)
- Where: `lab/worx/doors.js` line 10, `function glyphTint(col)`.
- Evidence: for each colour it makes a canvas the size of the whole atlas (3072 x 4032, about 50 MB) and keeps it in `GLY.tints` for ever. At least three colours are used (`'#1eea8c'`, `G`, `FILL`). With the decoded atlas itself that is about 200 MB held for glyphs a few dozen pixels across. iPhone Safari has a total canvas budget in the low hundreds of MB.
- Who: phones (crash risk), every computer (waste).
- Fix: tint one glyph cell at a time on a small scratch canvas (same pixels out). Size: S. Class: no trade-off, but their file.
- Test: after the door has started, sum width x height x 4 over the canvases the module holds; must be under 10 MB.

### W2. The door's second scene is drawn every frame within 14 m, whichever way the visitor faces
- Where: glue, `window.__wxTick=()=>{…D.update(t,ft.camera,G.rn)}`; `doors.js` line 841 `ren.render(deepScene,cam)`; line 714 `new THREE.WebGLRenderTarget(4,4,{samples:4,type:THREE.HalfFloatType})`, resized to the full drawing buffer.
- Evidence: the only test is distance. With the visitor's back to the door, or in the hall with a wall between, the deep scene is still drawn at full size with four samples in half-float (about 60 MB of buffers at a phone's 1.1 million pixels, computed).
- Fix: skip the deep render when the door's face is outside the view or faces away; two samples on phones. Invisible. Size: S to M.

### W3. The door allocates objects every frame
- Where: `doors.js` lines 834 to 841: `new THREE.Matrix4(),q=new THREE.Quaternion()…`, `new Array(H.K.length)`, `im.setColorAt(cnt[ki]-1,new THREE.Color(c,c,c))` per helix instance, `ren.getDrawingBufferSize(new THREE.Vector2())`, `ren.getClearColor(new THREE.Color())`.
- Effect: steady garbage while near the door, so periodic collector pauses. Fix: hoist to module scope. Size: S.

### W4. A stalled `levels.json` leaves the door style never shown, and the watchdog satisfied
- Where: glue, `const r=await fetch('lab/worx/levels.json',{cache:'no-cache'})`.
- Evidence: `window.__WX=D` is set before this fetch; the fetch has no time limit; `show(pick)` and `window.__wxTick` come after it. The 45 s watchdog stops as soon as `window.__WX` exists. On the host as measured on Dec 15 a stalled request is plausible.
- Fix: give the fetch a time limit (8 s) and fall back to the browser's saved copy. Size: S.

### W5. The hum has its own sound system
- Where: `doors.js` line 263, `const ac=new AudioContext()`, started on the first `pointerdown`.
- Evidence: a second audio context with five oscillators running from the first click for the rest of the visit. It is not connected to the gallery's mixer, so M (sound off), an open page and a hidden tab do not silence it; its level is only updated while the door or vault is being updated. Not checked by ear.
- Fix: use the gallery's context and bus, or follow the same mute rules. Size: S.

### W6. Glue: lab keys and labels
- `[`, `]` and paste are not gated on the lab, so they go live with a promotion. The red box labels every page error "3D WORX:", including errors that are not the door's (lab only).

### W7. Glue: crossing the 14 m ring runs the whole resize on phones for nothing
- Where: `const setPipe=on=>{…window.__WXH.or()…}`.
- Evidence: on phones the sample count is fixed at 2 and the chain's picture size is no longer used, so the call changes nothing, yet it walks every buffer's resize and redraws a frame. Fix: skip on touch devices. Size: S. Guess: whether Safari reallocates the canvas when its size is set to the same value was not tested.

### W8. The atlas on phones
- `lab/worx/glyphs/atlas.webp` is 1.9 MB to download and about 50 MB decoded; `doors.js` waits on it at the top of the module. A half-size atlas for phones would quarter that. A look question for them (glyph sharpness).

### W9. A second copy of three.js
- The page carries three r170 inside it; `doors.js` imports another r170 from jsdelivr (about 0.7 MB more, a second parse, a console warning "Multiple instances of Three.js", and a start-up that depends on a third host). Serving it from the site was tried and reverted on Dec 15 (untestable in Safari). Size: L.

---

## Looked at and left alone

- Per-frame allocations in the gallery's own frame functions (`Cv`, `_v`, `Ft.update`, `M1`, train, lake): a few small objects and closures a frame, nothing worth a change.
- Shadows: the hall's and the white room's are drawn once; the torch's only at night. One spare redraw at the first frame because the baked sun dials differ from the built direction (`__sunK="0|46"`); not worth the risk of touching the bake.
- Sphere room: loads only as the visitor nears it, steps down formats on failure, buffers 40 s ahead. Left alone as instructed.
- Loader error box: `__stop` shows any page error during loading as "Loading stopped", even one that does not stop the load. Rare; noted only.
- Every file named in the pages exists (the fast tests already check this).
