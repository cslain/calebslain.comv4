# Brief for Blender work (for Astra, or anyone modelling for the galleries)

Written Dec 16. The gallery page today builds everything in code and has no way to load a model file. This brief says what a model must be so the page can take it without hurting phones. The loader itself is a lab job on the code side (see the end).

## What the page can take

| Thing | Rule | Why |
|---|---|---|
| File | One `.glb` per asset (binary glTF 2.0), Y up, metres, applied transforms | The standard three.js reads; one request per asset |
| Compression | Draco or Meshopt for geometry; textures as KTX2 (Basis) if possible, else WebP | Download size, and KTX2 stays small on the graphics chip |
| Triangles | Prop: under 5,000. Hero piece (car, piano, door): under 40,000. Whole room shell: under 60,000 | The train already draws about 700 objects from the hall |
| Materials | One or two per asset. Standard metal/rough. No node tricks, no procedural textures: bake them to pictures | Each material is a draw and a shader to build |
| Textures | Hero: one 2048 set. Prop: 1024 or 512. Pack occlusion, roughness, metal into one picture | A 2048 picture is about 22 MB on a phone's graphics chip uncompressed, about 5 MB as KTX2 |
| Lighting | Bake it: a lightmap or light baked into the colour picture, on a second UV set | Baked light costs nothing per frame; live light is what makes phones hot and choppy |
| Objects | Join what never moves. Keep separate only what animates or is clicked, and name those clearly | Fewer draws |
| Origin | At the floor, centre of the footprint | Placing it by code |
| No | Cameras, lights, armatures unless asked, unapplied modifiers, hidden leftovers, embedded 4K pictures | |

## Budgets per phone visit

- The whole page must stay under about 1,250 MB by our estimate on an iPhone 17 Pro; the hall sits near 670 MB. A new asset should add under 10 MB unless agreed.
- Nothing may load before the visitor is near it. Say where the asset lives so the code can load it on approach.

## For baking a room

- Export the room's static surfaces with a lightmap UV set (no overlaps, a few pixels of padding).
- Lightmap: 1024 for a room on phones, 2048 on computers, as a 16-bit-free format (plain 8-bit WebP is fine; we tone it in the shader).
- Film light on walls, mirrors, shiny floors, the magic door and anything that moves stay live and are not baked.
- Send the Blender light setup's values with the bake so a rebake matches Slain's dials.

## Send back with each asset

File size, triangle count, material count, texture sizes, and a turntable picture.

## Code side, not built yet

The lab needs a small model loader (GLTFLoader with Draco/KTX2 from three r170), loading on approach and freeing when far. That is a lab job to schedule once the first asset exists.
