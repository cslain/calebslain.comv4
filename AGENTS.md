# Briefing for AI coding agents (Gemini Neon, Claude, others)

You are working on the `neon-lab` branch of Caleb Slain's 4.0 portfolio site: a walkable WebGL gallery built on three.js r170. The `main` branch is the live site (GitHub Pages, framed at calebslain.com/secretgallery). **Never commit to, merge into, or push to `main`.** Claude reviews this branch and carries the good parts over to `main` by hand.

## Layout

- `index.html`: the whole app (HTML, CSS and one minified script, about 1.6 MB, mostly on a few very long lines). Short names like `Fo`, `Ue`, `Dc` are minified; comments written as `/* ... */` explain the parts added by hand.
- `data/gallery2.json`: gallery content (projects, credits, press).
- `media/`: wall loops, films, piano samples, train paintings. `sphere/`: the Hitachi 360 room films.
- `images/index.html`, `sitemap.xml`: an unlinked image page and the sitemap.
- `lab/`: a scratch folder for standalone prototypes (see below).

## How to edit `index.html`

- Make small, exact find-and-replace edits. Do not reformat, prettify or re-minify the file: the diff has to stay small enough for a person to review.
- Copy the patterns already in the file. Add a short `/* ... */` comment where you add a feature.
- One experiment per commit, with a commit message that says what changed and why.
- If a change needs a large rewrite, build it as a prototype in `lab/` instead.

## Running and testing

- Serve the folder: `python3 -m http.server 8765`, then open http://localhost:8765/.
- Debug hooks in the browser console: `__gallery.go()` enters the gallery, `__gallery.where()` prints your position, `__gallery.setPose(x, z, yaw, pitch)` moves the camera.
- Check desktop (mouse and keyboard) and a phone-sized touch viewport. The site has Medium and Low graphics; Low is what slow phones get.

## Rules from the owner

- Leave painting links off (`__LINKS=!1`).
- Do not rebuild or re-encode `media/wall2/enough.mp4`; it is a custom edit.
- Site copy: no third-person text about Caleb, no years on advertising projects, core credits only, advertising titles read "Brand — Title".
- On-screen text: short, no em dashes in new copy.

## Prototypes in `lab/`

For a problem worth solving outside the main build (a shader, a physics idea, a new room), make `lab/<name>/index.html`, self-contained, with a short `lab/<name>/NOTES.md` saying what it tries, what works and what doesn't. Claude ports the parts that work into the build.
