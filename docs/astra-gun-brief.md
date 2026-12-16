# For Astra: the gun for the desert (LAB.1)

Paste this to Astra. It may use Blender or any tool it needs.

## What to make

A gun the visitor picks up just outside the desert doorway of a first-person web gallery (three.js). It is held in the lower right of the view, aimed with the look, and fired. It is an original design: no real maker's marks, logos or model names.

Make concept art for both, then build the one Slain picks:

1. **Western rifle.** Lever action, late 1800s feel, worn walnut stock, dark blued steel, brass receiver accents.
2. **Black revolver with green neon sights.** Matte black frame and barrel, period single-action shape, with a thin glowing green front and rear sight (colour #1eea8c, the gallery's interface green). The glow is the one modern touch.

## Step 1: concept art

For each: a side view on a plain dark background, a three-quarter view, and a first-person view as held in the lower right of a 16:9 frame at night in a desert. Six pictures in all.

## Step 2: the model

Preferred: **the model written as three.js code**, because this site builds everything in code and has no model loader yet. One function `buildGun(THREE)` that returns a `THREE.Group`:
- built from basic shapes, lathes, extrusions and tubes; no external files, no textures (colours and roughness on the materials; a small painted canvas for wood grain is fine)
- at most 3 materials: metal, wood (or grip), and the glowing sight (`MeshBasicMaterial`, colour #1eea8c)
- under 8,000 triangles
- real size in metres, barrel along -Z, grip down -Y, origin at the grip where the hand holds it
- separate named child objects for the parts that move: `hammer`, `trigger`, `cylinder` (revolver) or `lever` (rifle), and an empty object named `muzzle` at the barrel's end, pointing along the barrel
- three.js r170, no other libraries

If code cannot reach the look, deliver a `.glb` to the rules in `docs/blender-brief.md` (under 10,000 triangles, one 1024 texture set, same axes, origin, part names and `muzzle` marker).

## Send back

The six concept pictures, the code file or GLB, the triangle count, and a turntable picture of the finished model.
