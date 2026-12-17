# The bake tool (LAB.1)

A small tool that measures the light in a room once and hands it to the room's materials. It lives in `lab1/features/bake/`. Item 7 (bounced light in the main hall, `lab1/features/bounce.js`) is its first user. To-do rows 19 (rebake after any dial change) and 21 (bake the train's light) are meant to use the same three files.

Written Dec 17. Checked in headless Chrome only (see `tests/lab1-bounce.test.mjs`).

## What it captures

| File | What it does |
|---|---|
| `capture.js` | Given a list of points, it draws the scene six times at each (up, down, four sides) into one 16 pixel picture, before the tone curve, reads it back and adds it up into six colours a point: the light arriving on a surface that faces +x, -x, +y, -y, +z, -z there. It works in steps (`step(ms)`), so the caller spreads it over frames. Brightness above `clamp` is cut first, and `hide(mesh)` leaves meshes out (playing films). |
| `volume.js` | Puts those colours into one 3D picture (six blocks side by side, one for each facing) and patches materials to read it: three lookups a pixel, blended between the nearest points, weighted by how much the surface faces each side, added to the matt part of the surface's light. |
| `half.js` | The 16-bit number format both use. |

The tool knows nothing about rooms. The room (its box, where the points are, which materials read the light, which dials trigger a new measurement) is one entry in `ROOMS` at the top of `bounce.js`.

Sizes: the 3D picture is `6 * nx * ny * nz * 8` bytes. The hall's 5 x 5 x 9 points are 10.8 KB. While a measurement runs there is also one 16 pixel picture with its depth (about 3 KB), freed at the end.

## Measuring again

`window.LAB1.bounce.rebake()` runs the measurement again and writes the new numbers into the same picture. No shader is built, nothing is allocated. It also runs by itself 1.5 seconds after the hall's "Lights" or "Sun and ambience" dials stop moving (it watches the dial lists the page exposes as `window.__WXH.TA`, twice a second; the page's own `__tuApply()` is not reachable from outside the main script, so it is not wrapped).

`LAB1.bounce.stats()` gives the numbers: how many measurements, drawings, the worst step, bytes held, materials patched, shaders before and after, the mean light from each side.

## Rules it follows

- Every material it patches keeps the page's own `onBeforeCompile` chain and gets its own `customProgramCacheKey`: the page's key plus `TAG` from `volume.js`. Change `TAG` whenever the shader text in `volume.js` changes.
- A material used by any mesh outside the room's box is not patched, so other rooms draw exactly as before.
- New shaders are built on copies of the materials first (`renderer.compile` on stand-ins, off screen); the real materials switch only after that, a few a frame, and let go of their old shaders (`material.dispose()`), so the number of shaders held does not grow.
- While it measures, the bounce already in the room is switched off for its own drawings, so a second measurement does not feed on the first.

## Pointing it at another room (the train is next)

1. Add an entry to `ROOMS` in `bounce.js`: `box` (the room's extent; a mesh belongs to the room when its middle is inside), `lattice` (`grid` and the `min` and `max` corners of the points; keep points about 0.3 m off the walls), `fade` (two heights between which the light fades out, or far above the room for none), `pick(material, mesh)` and `dials` (keys of `window.__WXH.TA`, for the train `trainLights`).
2. `bounce.js` runs `ROOMS[0]` only. For a second room, give each room its own capture and volume. The shader reads one volume through uniforms named `uL1b...`, so one material can belong to one room. That is already the rule (shared materials are skipped).
3. The train is 3 m wide. Use a finer lattice across it (for example 3 x 3 x 12) and check the points are not inside seats or tables: a point inside a closed solid still sees the room (back faces are not drawn), a point inside something two-sided does not.
4. The train's lights are 3D WORX values and its windows show moving scenery. Leave the window panes out with `hide`, or the bake freezes one moment of the lake into the walls.
5. Row 21's "baked light on phones" is a different job from bounce: it wants the direct light baked too, so the real lights can be switched off. The capture gives that if `clamp` is raised and nothing is hidden, but the materials would then need their own lights removed, which this tool does not do yet.
6. Add the room to `tests/lab1-bounce.test.mjs` (the views and the "nothing outside the box is patched" check take a room's box).

## Known limits

- The lattice is coarse (2.9 m across the hall floor). It gives the colour and level of the bounce, not contact detail: no soft shadow where a table leg meets the carpet.
- A surface reads the light of the nearest points even if a wall is between them. In the hall nothing is thick enough for that to show.
- Light sources are cut down, not removed. A very bright surface next to a lattice point still counts a little.
