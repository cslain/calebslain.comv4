# The door still (lab/worx/door-thumb.webp)

A picture of the green door at rest, shown in the door's place until the live door is ready (`lab/worx/doorthumb.js`). 183 x 512 px, webp, about 26 KB.

Make it again after the door's look changes:

1. `node tools/bake-door-thumb.mjs` boots the lab on the phone profile at the lock door, waits for the live door, hides the page's buttons and labels, stands 1.75 m from the door with the view widened to 72 degrees so the whole door fits, and saves `tests/.out/door-thumb-bake/raw.png` and `corners.json` (where the door's four corners fall on the screen). It takes 5 to 8 minutes (software drawing). The pose's pitch constant (+0.09) puts the door in the middle of the picture; check `raw.png` shows the whole door.
2. `python3 -I tools/make-door-thumb.py` straightens the door out of that picture (a perspective warp from the four corners) and writes `lab/worx/door-thumb.webp`.

Headless Chrome with software drawing, not Safari. `GAIN` in `doorthumb.js` sets the still's brightness against the live door.
