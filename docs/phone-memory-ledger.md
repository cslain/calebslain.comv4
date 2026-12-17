# Phone memory ledger: what the lab and the live page hold on an iPhone

Written Dec 17, 2026 on branch `work/phone-diet` (from `dev` at `cdb9b1d`). Measured in headless Chromium with software drawing on an iPhone 17 Pro profile (402 x 874, 3x, touch, Safari's name). Not Safari, not his iPhone: Safari keeps copies this count cannot see, so the true figures are higher. The numbers are good for comparing one page with another and one moment with another.

## Result

Before any cut, by this count the lab is not heavier than live in the hall: it holds 821 MB at ENTER and 30 s after it, against 952 and 1,075 MB for live. The lab is heavier from the train on: 893 against 781 MB at the train, 1,081 against 911 MB in the white gallery. Both pages are two to three times over the aim at every moment.

The cuts follow in the next commits; this section and the "Lab now" column are filled in as each one passes its check.

## How it was counted

`node tests/phone-ledger.mjs lab` and `node tests/phone-ledger.mjs live` (about 25 minutes each on the build machine). The run opens the page, waits for ENTER, taps it, waits 30 s in the hall, walks to the train (in the lab: to the lock door, with the door module started), walks through the far door into the white gallery and waits a minute, then walks back to the hall. At each moment it writes down every picture and buffer the page has asked the graphics card for (size, format, smaller copies, where in the page it was made, which surface wears it), the geometry, the 2D canvases the page keeps, and the films. A playing film is counted as 8 frames (the same rough figure `tests/phone-memory.test.mjs` uses). The quality stayed at Medium throughout: the run switches off the page's own slow-frame watch, which would otherwise drop a software-drawn page to Low.

The screen itself is small: the canvas is 603 x 1311 (1.5 times the page's 402 x 874, the cap the page already sets for phones; the phone's own 3x is not used), 6 MB.

iOS Safari ends a page somewhere around 1 to 1.5 GB of total page memory, and far sooner in Low Power Mode or after the page has been in the background. The aim taken here is 300 MB on the graphics card.

## Totals

| Moment | Live, all counted | Lab, all counted | Live, graphics card only | Lab, graphics card only | Lab over the 300 MB aim |
|---|---:|---:|---:|---:|---:|
| ENTER shown | 952 | 821 | 556 | 563 | 263 |
| Hall 30 s after Enter | 1075 | 821 | 556 | 563 | 263 |
| At the train | 781 | 893 | 629 | 710 | 410 |
| White gallery | 911 | 1081 | 631 | 771 | 471 |
| Back in the hall | 1036 | 1013 | 644 | 727 | 427 |

What the totals say:

- **In the hall the difference is films.** Live plays 14 films at ENTER and 23 after it (the tap starts the white gallery's along with the hall's). The lab plays 5, from the Dec 16 phone fixes. Everything else in the hall is the same to within a few MB: the lab adds two full-size buffers for edge smoothing in the white gallery (12 MB) and a larger doorway picture (9 against 4 MB).
- **At the train the lab adds the lock door: 155 MB** (121 MB of painted ring and panel pictures, 27 MB of 2D canvases, 7 MB of its own buffers) and the lake picture for the train windows (12 MB). The door starts when the visitor comes within 16 m of it and never lets go again, which is why the lab is back in the hall at 1,013 MB after one round trip.
- **This count does not explain why his iPhone drops the lab's graphics more than live's at loading.** At ENTER the lab counts lighter. What the count cannot see: the lab builds 297 shader programs against live's 243, and Safari's own copies and its film decoders (both pages hold 31 loaded films at ENTER, playing or not).

The top five holders in the lab, in the hall:

1. The 2D canvases the page painted its pictures on and kept: 145 MB (161 canvases). Not on the graphics card, but Safari counts canvas memory too.
2. The same pictures on the graphics card, green gallery: 136 MB (135 pictures, most 512 x 512 with their smaller copies).
3. Films playing: 113 MB by the 8-frame figure (5 films, three of them 1280 wide).
4. Full-size drawing buffers, both worlds: 109 MB (54 each: each world keeps four 603 x 1311 buffers at 16 bits a channel, two of them with two samples a pixel, plus depth), and with glow, edge smoothing and the doorway picture 138 MB.
5. Geometry of both worlds: 93 MB (2,983 buffers).

Then: room light pictures 36 MB, the white gallery's sun shadow 32 MB, the white gallery's film frames 31 MB, painted pictures not on any surface 30 MB.


## The ledger, moment by moment

MB, rounded. A row under half a megabyte is left out. "+mips" means the picture also holds its chain of smaller copies (a third more). "x2 samples" is a buffer that keeps two samples a pixel for smooth edges.

### ENTER shown

| What holds it | Largest sizes (pixels, format; MB) | Live | Lab before |
|---|---|---:|---:|
| Films playing (counted as 8 frames each) |  | 249 | 113 |
| 2D canvases kept by the page: painted pictures and signs |  | 147 | 145 |
| Painted pictures (walls, floors, wood, paintings, signs): green gallery | 512x512 RGBA8 +mips (23), 512x512 SRGB8_A8 +mips (20), 696x1024 SRGB8_A8 +mips (7) | 141 | 136 |
| Geometry (every wall, prop and room of both worlds) |  | 94 | 93 |
| White gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Green gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Room light pictures (blurred surroundings for reflections), both worlds | 768x1024 RGBA16F (30), 768x1024 depth (6) | 36 | 36 |
| Shadow maps: white gallery sun | 2048x2048 RGBA8 (16), 2048x2048 depth (16) | 32 | 32 |
| Film frames on screens: white gallery | 960x540 RGBA8 (16), 960x480 RGBA8 (7), 960x406 RGBA8 (3) | 31 | 31 |
| Painted pictures (walls, floors, wood, paintings, signs): not on a surface right now | 2048x2048 RGBA8 +mips (21), 640x360 SRGB8_A8 +mips (5), 512x512 RGBA8 +mips (3) | 30 | 30 |
| Painted pictures (walls, floors, wood, paintings, signs): white gallery | 1280x832 SRGB8_A8 +mips (5), 760x868 SRGB8_A8 +mips (3), 1024x512 SRGB8_A8 +mips (3) | 18 | 19 |
| Shadow maps: green gallery lamps | 1024x1024 RGBA8 (8), 1024x1024 depth (8) | 16 | 16 |
| White gallery edge-smoothing buffers | 603x1311 RGBA16F (12) | 0 | 12 |
| Film frames on screens: green gallery | 960x540 RGBA8 (4), 1280x720 RGBA8 (4), 1280x640 RGBA8 (3) | 11 | 11 |
| The other world's doorway picture | 402x874 RGBA16F (3), 402x874 depth (1) | 4 | 9 |
| Green gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 8 |
| Desert/sky panorama and small data pictures | 4096x512 SRGB8_A8 (8) | 8 | 8 |
| The screen's own drawing buffer |  | 6 | 6 |
| White floor mirror picture | 201x437 RGBA16F x4 samples (3), 201x437 depth x4 samples (1), 201x437 RGBA16F +mips (1) | 5 | 3 |
| Hall cube picture (surroundings for reflections) | 256x256 RGBA16F +mips (3), 256x256 depth (2) | 5 | 5 |
| Loaded image files | 512x512 SRGB8_A8 +mips (1), 640x360 SRGB8_A8 +mips (1) | 3 | 2 |
| **Total** | | **952** | **821** |
| of which on the graphics card (pictures, buffers, geometry, screen) | | 556 | 563 |
| Film players: all / holding a film / playing | | 34 / 31 / 14 | 34 / 31 / 5 |
| Page script memory (JS heap) | | 133 | 133 |

### Hall 30 s after Enter

| What holds it | Largest sizes (pixels, format; MB) | Live | Lab before |
|---|---|---:|---:|
| Films playing (counted as 8 frames each) |  | 375 | 113 |
| 2D canvases kept by the page: painted pictures and signs |  | 143 | 145 |
| Painted pictures (walls, floors, wood, paintings, signs): green gallery | 512x512 RGBA8 +mips (23), 512x512 SRGB8_A8 +mips (20), 696x1024 SRGB8_A8 +mips (7) | 141 | 136 |
| Geometry (every wall, prop and room of both worlds) |  | 94 | 93 |
| White gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Green gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Room light pictures (blurred surroundings for reflections), both worlds | 768x1024 RGBA16F (30), 768x1024 depth (6) | 36 | 36 |
| Shadow maps: white gallery sun | 2048x2048 RGBA8 (16), 2048x2048 depth (16) | 32 | 32 |
| Film frames on screens: white gallery | 960x540 RGBA8 (16), 960x480 RGBA8 (7), 960x406 RGBA8 (3) | 31 | 31 |
| Painted pictures (walls, floors, wood, paintings, signs): not on a surface right now | 2048x2048 RGBA8 +mips (21), 640x360 SRGB8_A8 +mips (5), 512x512 RGBA8 +mips (3) | 30 | 30 |
| Painted pictures (walls, floors, wood, paintings, signs): white gallery | 1280x832 SRGB8_A8 +mips (5), 760x868 SRGB8_A8 +mips (3), 1024x512 SRGB8_A8 +mips (3) | 18 | 19 |
| Shadow maps: green gallery lamps | 1024x1024 RGBA8 (8), 1024x1024 depth (8) | 16 | 16 |
| White gallery edge-smoothing buffers | 603x1311 RGBA16F (12) | 0 | 12 |
| Film frames on screens: green gallery | 960x540 RGBA8 (4), 1280x720 RGBA8 (4), 1280x640 RGBA8 (3) | 11 | 11 |
| The other world's doorway picture | 402x874 RGBA16F (3), 402x874 depth (1) | 4 | 9 |
| Green gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 8 |
| Desert/sky panorama and small data pictures | 4096x512 SRGB8_A8 (8) | 8 | 8 |
| The screen's own drawing buffer |  | 6 | 6 |
| White floor mirror picture | 201x437 RGBA16F x4 samples (3), 201x437 depth x4 samples (1), 201x437 RGBA16F +mips (1) | 5 | 3 |
| Hall cube picture (surroundings for reflections) | 256x256 RGBA16F +mips (3), 256x256 depth (2) | 5 | 5 |
| Loaded image files | 512x512 SRGB8_A8 +mips (1), 640x360 SRGB8_A8 +mips (1) | 3 | 2 |
| **Total** | | **1075** | **821** |
| of which on the graphics card (pictures, buffers, geometry, screen) | | 556 | 563 |
| Film players: all / holding a film / playing | | 34 / 26 / 23 | 34 / 29 / 5 |
| Page script memory (JS heap) | | 135 | 140 |

### At the train

| What holds it | Largest sizes (pixels, format; MB) | Live | Lab before |
|---|---|---:|---:|
| 2D canvases kept by the page: painted pictures and signs |  | 143 | 147 |
| Painted pictures (walls, floors, wood, paintings, signs): green gallery | 512x512 RGBA8 +mips (23), 512x512 SRGB8_A8 +mips (20), 696x1024 SRGB8_A8 +mips (7) | 141 | 139 |
| Lock door: painted ring and panel pictures | 1560x2048 SRGB8_A8 (16), 1212x1212 SRGB8_A8 (15), 1096x1096 SRGB8_A8 (12) | 0 | 121 |
| White gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (36), 603x1311 RGBA16F (30), 603x1311 depth x2 samples (18) | 100 | 54 |
| Geometry (every wall, prop and room of both worlds) |  | 94 | 94 |
| Green gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Room light pictures (blurred surroundings for reflections), both worlds | 768x1024 RGBA16F (30), 768x1024 depth (6) | 36 | 36 |
| Shadow maps: white gallery sun | 2048x2048 RGBA8 (16), 2048x2048 depth (16) | 32 | 32 |
| Film frames on screens: white gallery | 960x540 RGBA8 (16), 960x480 RGBA8 (7), 960x406 RGBA8 (3) | 31 | 31 |
| Painted pictures (walls, floors, wood, paintings, signs): not on a surface right now | 2048x2048 RGBA8 +mips (21), 640x360 SRGB8_A8 +mips (5), 512x512 RGBA8 +mips (3) | 30 | 30 |
| 2D canvases kept by the page: lock door |  | 0 | 27 |
| Painted pictures (walls, floors, wood, paintings, signs): white gallery | 1280x832 SRGB8_A8 +mips (5), 760x868 SRGB8_A8 +mips (3), 1024x512 SRGB8_A8 +mips (3) | 18 | 19 |
| Shadow maps: green gallery lamps | 1024x1024 RGBA8 (8), 1024x1024 depth (8) | 16 | 16 |
| White gallery edge-smoothing buffers | 603x1311 RGBA16F (12) | 12 | 12 |
| Train window lake picture (phone version) | 2048x1112 RGBA8 (12), 256x256 RGBA8 (0) | 0 | 12 |
| Film frames on screens: green gallery | 960x540 RGBA8 (4), 1280x720 RGBA8 (4), 1280x640 RGBA8 (3) | 12 | 12 |
| The other world's doorway picture | 402x874 RGBA16F (3), 402x874 depth (1) | 4 | 9 |
| Films playing (counted as 8 frames each) |  | 9 | 9 |
| Green gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 8 |
| White gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 0 |
| Desert/sky panorama and small data pictures | 4096x512 SRGB8_A8 (8), 128x128 RGBA8 (0) | 8 | 8 |
| Lock door: its own picture buffers | 302x656 RGBA16F x2 samples (3), 302x656 RGBA16F (2), 302x656 depth x2 samples (2) | 0 | 7 |
| Other picture buffers | 603x1311 DEPTH24 (6), 256x128 RGBA8 +mips (0), 1x1 RGBA (0) | 6 | 0 |
| The screen's own drawing buffer |  | 6 | 6 |
| White floor mirror picture | 201x437 RGBA16F x4 samples (3), 201x437 depth x4 samples (1), 201x437 RGBA16F +mips (1) | 5 | 3 |
| Hall cube picture (surroundings for reflections) | 256x256 RGBA16F +mips (3), 256x256 depth (2) | 5 | 5 |
| Loaded image files | 512x512 SRGB8_A8 +mips (1), 640x360 SRGB8_A8 +mips (1), 160x560 RGBA8 (0) | 3 | 2 |
| **Total** | | **781** | **893** |
| of which on the graphics card (pictures, buffers, geometry, screen) | | 629 | 710 |
| Film players: all / holding a film / playing | | 34 / 32 / 1 | 34 / 31 / 1 |
| Page script memory (JS heap) | | 137 | 148 |

### White gallery

| What holds it | Largest sizes (pixels, format; MB) | Live | Lab before |
|---|---|---:|---:|
| 2D canvases kept by the page: painted pictures and signs |  | 143 | 147 |
| Painted pictures (walls, floors, wood, paintings, signs): green gallery | 512x512 RGBA8 +mips (23), 512x512 SRGB8_A8 +mips (20), 696x1024 SRGB8_A8 +mips (7) | 141 | 139 |
| Films playing (counted as 8 frames each) |  | 136 | 136 |
| Lock door: painted ring and panel pictures | 1560x2048 SRGB8_A8 (16), 1212x1212 SRGB8_A8 (15), 1096x1096 SRGB8_A8 (12) | 0 | 121 |
| White gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (36), 603x1311 RGBA16F (30), 603x1311 depth x2 samples (18) | 100 | 100 |
| Geometry (every wall, prop and room of both worlds) |  | 94 | 94 |
| Green gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Room light pictures (blurred surroundings for reflections), both worlds | 768x1024 RGBA16F (30), 768x1024 depth (6) | 36 | 36 |
| Film frames on screens: white gallery | 960x540 RGBA8 (18), 960x480 RGBA8 (7), 960x406 RGBA8 (3) | 33 | 33 |
| Shadow maps: white gallery sun | 2048x2048 RGBA8 (16), 2048x2048 depth (16) | 32 | 32 |
| Painted pictures (walls, floors, wood, paintings, signs): not on a surface right now | 2048x2048 RGBA8 +mips (21), 640x360 SRGB8_A8 +mips (5), 512x512 RGBA8 +mips (3) | 30 | 30 |
| 2D canvases kept by the page: lock door |  | 0 | 27 |
| Painted pictures (walls, floors, wood, paintings, signs): white gallery | 1280x832 SRGB8_A8 +mips (5), 760x868 SRGB8_A8 +mips (3), 1024x512 SRGB8_A8 +mips (3) | 18 | 19 |
| Shadow maps: green gallery lamps | 1024x1024 RGBA8 (8), 1024x1024 depth (8) | 16 | 16 |
| White gallery edge-smoothing buffers | 603x1311 RGBA16F (12) | 12 | 12 |
| Train window lake picture (phone version) | 2048x1112 RGBA8 (12), 256x256 RGBA8 (0) | 0 | 12 |
| Film frames on screens: green gallery | 960x540 RGBA8 (4), 1280x720 RGBA8 (4), 1280x640 RGBA8 (3) | 12 | 12 |
| The other world's doorway picture | 402x874 RGBA16F (3), 402x874 depth (1) | 4 | 9 |
| Green gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 8 |
| White gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 8 |
| Desert/sky panorama and small data pictures | 4096x512 SRGB8_A8 (8), 128x128 RGBA8 (0) | 8 | 8 |
| Lock door: its own picture buffers | 302x656 RGBA16F x2 samples (3), 302x656 RGBA16F (2), 302x656 depth x2 samples (2) | 0 | 7 |
| Other picture buffers | 603x1311 DEPTH24 (6), 256x128 RGBA8 +mips (0), 1x1 RGBA (0) | 6 | 6 |
| The screen's own drawing buffer |  | 6 | 6 |
| White floor mirror picture | 201x437 RGBA16F x4 samples (3), 201x437 depth x4 samples (1), 201x437 RGBA16F +mips (1) | 5 | 3 |
| Hall cube picture (surroundings for reflections) | 256x256 RGBA16F +mips (3), 256x256 depth (2) | 5 | 5 |
| Loaded image files | 512x512 SRGB8_A8 +mips (1), 640x360 SRGB8_A8 +mips (1), 160x560 RGBA8 (0) | 3 | 2 |
| **Total** | | **911** | **1081** |
| of which on the graphics card (pictures, buffers, geometry, screen) | | 631 | 771 |
| Film players: all / holding a film / playing | | 34 / 32 / 9 | 34 / 32 / 9 |
| Page script memory (JS heap) | | 137 | 150 |

### Back in the hall

| What holds it | Largest sizes (pixels, format; MB) | Live | Lab before |
|---|---|---:|---:|
| Films playing (counted as 8 frames each) |  | 249 | 113 |
| 2D canvases kept by the page: painted pictures and signs |  | 142 | 146 |
| Painted pictures (walls, floors, wood, paintings, signs): green gallery | 512x512 RGBA8 +mips (23), 512x512 SRGB8_A8 +mips (20), 696x1024 SRGB8_A8 +mips (7) | 136 | 136 |
| Lock door: painted ring and panel pictures | 1560x2048 SRGB8_A8 (16), 1212x1212 SRGB8_A8 (15), 1096x1096 SRGB8_A8 (12) | 0 | 121 |
| White gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (36), 603x1311 RGBA16F (30), 603x1311 depth x2 samples (18) | 100 | 54 |
| Geometry (every wall, prop and room of both worlds) |  | 94 | 94 |
| Green gallery picture chain (full-size drawing buffers) | 603x1311 RGBA16F x2 samples (24), 603x1311 RGBA16F (12), 603x1311 depth x2 samples (12) | 54 | 54 |
| Room light pictures (blurred surroundings for reflections), both worlds | 768x1024 RGBA16F (30), 768x1024 depth (6) | 36 | 36 |
| Painted pictures (walls, floors, wood, paintings, signs): not on a surface right now | 2048x2048 RGBA8 +mips (21), 640x360 SRGB8_A8 +mips (9), 512x512 RGBA8 +mips (3) | 35 | 35 |
| Film frames on screens: white gallery | 960x540 RGBA8 (18), 960x480 RGBA8 (7), 960x406 RGBA8 (3) | 33 | 33 |
| Shadow maps: white gallery sun | 2048x2048 RGBA8 (16), 2048x2048 depth (16) | 32 | 32 |
| 2D canvases kept by the page: lock door |  | 0 | 27 |
| Film frames on screens: green gallery | 960x540 RGBA8 (12), 1280x720 RGBA8 (7), 1280x640 RGBA8 (3) | 25 | 25 |
| Painted pictures (walls, floors, wood, paintings, signs): white gallery | 1280x832 SRGB8_A8 +mips (5), 760x868 SRGB8_A8 +mips (3), 1024x512 SRGB8_A8 +mips (3) | 18 | 19 |
| Shadow maps: green gallery lamps | 1024x1024 RGBA8 (8), 1024x1024 depth (8) | 16 | 16 |
| White gallery edge-smoothing buffers | 603x1311 RGBA16F (12) | 12 | 12 |
| Train window lake picture (phone version) | 2048x1112 RGBA8 (12), 256x256 RGBA8 (0) | 0 | 12 |
| The other world's doorway picture | 402x874 RGBA16F (3), 402x874 depth (1) | 4 | 9 |
| Green gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 8 |
| White gallery glow (bloom) buffers | 302x656 RGBA16F (5), 302x656 depth (2), 151x328 RGBA16F (1) | 8 | 0 |
| Desert/sky panorama and small data pictures | 4096x512 SRGB8_A8 (8), 128x128 RGBA8 (0) | 8 | 8 |
| Lock door: its own picture buffers | 302x656 RGBA16F x2 samples (3), 302x656 RGBA16F (2), 302x656 depth x2 samples (2) | 0 | 7 |
| Other picture buffers | 603x1311 DEPTH24 (6), 256x128 RGBA8 +mips (0), 1x1 RGBA (0) | 6 | 0 |
| The screen's own drawing buffer |  | 6 | 6 |
| White floor mirror picture | 201x437 RGBA16F x4 samples (3), 201x437 depth x4 samples (1), 201x437 RGBA16F +mips (1) | 5 | 3 |
| Hall cube picture (surroundings for reflections) | 256x256 RGBA16F +mips (3), 256x256 depth (2) | 5 | 5 |
| Loaded image files | 512x512 SRGB8_A8 +mips (1), 640x360 SRGB8_A8 +mips (1), 160x560 RGBA8 (0) | 3 | 2 |
| **Total** | | **1036** | **1013** |
| of which on the graphics card (pictures, buffers, geometry, screen) | | 644 | 727 |
| Film players: all / holding a film / playing | | 34 / 29 / 14 | 34 / 32 / 5 |
| Page script memory (JS heap) | | 136 | 149 |

## What the count leaves out

- Safari's own memory: its copies of pictures and buffers, the film decoders (one per loaded film), the page's script and layout. The page's script memory (JS heap) in Chromium is in each table, 133 to 150 MB on both pages.
- Sound. The piano's recordings are unpacked one at a time on phones since Dec 16.
- The heaviest moment of loading. The tables start at ENTER.
- Low Power Mode and a return from the background, where iOS allows a page far less.

## Raw runs

The runs' JSON files are not in the repo (about 1 MB a moment). `node tests/phone-ledger.mjs lab <folder>` writes them again, one file and one screenshot a moment.
