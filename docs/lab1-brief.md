# LAB.1: cinematic upgrades and props

From the 4.1 chat's brief, Dec 16, 19:20 Tokyo (Slain's picks). LAB.1 is a fork of the lab at `lab1/index.html` (same `<base href="../">`, green label "LAB.1"). Every item gets an on/off switch in the tuner, and a saved state before each batch. Nothing here touches the lab or the live page. Since Dec 16 `lab/worx/*` is changed by this Code session or the 4.0 chat.

## Build order

| # | Item | Done means | Check before Slain sees it |
|---|---|---|---|
| 1 | One camera finish | One pass: soft-shoulder tone curve, warm halation round lamps and screens, faint edge colour fringe, vignette, grain heavier in shadows. Replaces the separate bloom, grade, vignette, grain passes. Dials per room | Frame time not worse than the lab's (should be better); on/off pictures from each room; memory not higher on the phone profile |
| 8 | Reflections captured once | Gilt frames, glass cases, piano lacquer, brass reflect small cube maps captured at load. Live floor mirror stays only on the white floor | On/off pictures; load time and memory cost stated |
| 4 | Air that catches the light | Sunbeams with dust under the hall skylight; projector cone in the enough. room; moonlit air in the desert. Low-resolution raymarch. Off on Low and phones | Frame time on/off, measured |
| 5 | Rain on the train windows | Drops and streaks in the glass shader, outside softened and cooler, each drop shows the outside upside down | On/off pictures; frame time |
| 7 | Bounced light computed ahead | Shaded surfaces pick up colour from sunlit ones. One room first | On/off pictures; no per-frame cost |
| 10 | Photo still | V, since C is now crouch (camera button on phones): shutter, averaged jittered renders with the finish, a print with room and time, share sheet on phones, Save and Copy link on computers; the link opens the same spot and facing; a roll of the visit's photos in that browser; nothing uploaded unless shared | Link round trip lands within 0.1 m and 2 degrees; photo file is produced on both profiles |

Dropped: film match. Not picked yet: light versions per room, focus pulls, director's cut.

## Props (need a model loader first; see `docs/blender-brief.md`)

| Prop | Where | Interaction | Model |
|---|---|---|---|
| Crying pie | Side table in the hall | A hunt piece: take a slice | GLB exists (1.9 MB, 33k triangles), placeholder |
| R34L17Y headset | Plinth in the R34L17Y room | Lenses glow | GLB from 4.1 (52k triangles, 1.7 MB) |
| Lantern | Outside the desert doorway | Pick up and carry; lights the desert | GLB exists (0.56 MB, 21k) |
| Gun | Beside the lantern | Pick up, aim, fire; holes stay for the visit (last 60), none on films or paintings; flash; echoing report | GLB exists (0.36 MB, 10k) |
| Truck | Beside the desert shack, headlights on | Set dressing | GLB exists (0.54 MB, 14k) |
| Candles, barrel, guitar | Inside the shack | Candlelight | Later |

Models go in `lab1/props/` (Slain to copy them in). Pick-up: aim and click moves the item to the lower right of the view; E puts it back; one item at a time. Phones: a hold button to pick up, a fire button while holding the gun.

## Batches (Slain, Dec 16: start with 1, 8, 7 and the gun)

One job at a time on the test machine unless noted. Each step is shown to Slain with on/off pictures and its measured cost before the next begins.

| Batch | What | Order inside | Waits on |
|---|---|---|---|
| A | Fork `lab1/`, label, on/off switches in the tuner, a check that LAB.1 with every switch off draws the same picture as the lab | First | Door and piano fixes merged into the lab |
| B | Item 1, one camera finish | Hall first, then train, white gallery, side rooms | A |
| C | Item 8, reflections captured once | Hall frames and brass first, then piano and glass cases | B (the finish changes how highlights read) |
| D | Item 7, bounced light ahead of time | Hall only as the trial | C; overlaps to-do rows 19 and 21 (baking), so they share the bake tool |
| E | Model loader, then the gun: pick up, aim, fire, holes, flash, report; phone buttons | Loader, gun placed, pick-up and E, firing and holes, sound, phone buttons | The gun GLB in `lab1/props/`; can run beside B to D because it touches different code |
| F | Item 5, rain on the train windows | | B |
| G | Item 10, photo still | Photo and print, then link round trip, then the roll, then phone share | B (the photo uses the finish) |
| H | Lantern (shares the gun's pick-up), truck, pie, headset | Lantern, truck, pie as a hunt piece, headset | E; the other GLBs |
| I | Item 4, air that catches the light | Hall sunbeams, then projector cone, then desert | B; last because it is the costliest and off on phones |

The gun's sound: no commercial audio in the repo. The report is a real CC0 recording (The Free Firearm Sound Library, `lab1/props/sfx/SOURCE.md`), played as it is, past the page's compressor. Revolver: a weighted random pick per shot from two .45 takes (40 percent each) and the .38 second microphone (20 percent), never the same file three times running (`SHOT_POOL` in `lab1/features/gun.js`); rifle: one Winchester file. The echo (0.42 s at 26 percent, 0.95 s at 11 percent, darker) is off by default; `?gunecho=1` turns it on. A synthesised shot is the fallback if the file does not load.
