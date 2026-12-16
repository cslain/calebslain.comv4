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
| 10 | Photo still | C (camera button on phones): shutter, averaged jittered renders with the finish, a print with room and time, share sheet on phones, Save and Copy link on computers; the link opens the same spot and facing; a roll of the visit's photos in that browser; nothing uploaded unless shared | Link round trip lands within 0.1 m and 2 degrees; photo file is produced on both profiles |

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
