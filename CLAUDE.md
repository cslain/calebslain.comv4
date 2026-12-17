# Handoff: calebslain.com 4.0, for a new agent in Claude Code

Written Dec 15, 2026, 22:20 Tokyo, from the "SLAINSITE 4.0" chat. Read this first, then `docs/lab-dec15-notes.md` in this repo (Dec 15 in detail).

**How the agent works (manager and subagents, worktrees, models, automated tests) is set in `AgentWorkflow.md`. That file changes only with Slain's approval.**

Docs named `claude/...` below live in the claude.ai Project "calebslain.com", not in this repo. If you cannot open that Project, ask Slain to have them copied here. This repo is public: keep credentials, personal details and private notes out of it.

## Who you are working for

Caleb Slain, commercial director. He goes by Slain. He is not an engineer and does not want to become one.

- He tests in **Safari on a Mac with a trackpad**, and often on his phone. You cannot run Safari. Say so whenever a claim rests on Chrome or a headless render.
- He types fast and with typos. Read for intent.
- He was in Tokyo time on Dec 15.

## What a good result looks like to him

- **The result first, in one sentence.** Then what changed, then what you checked and how. No account of your process.
- **Short.** He is busy and often on a phone. A table for numbers, a few bullets, no essay.
- **Honest about what you saw.** "Rendered headless, not seen in Safari" is a normal line in a report. If something is unverified, held, or failed, say it plainly near the top.
- **No needless questions.** Pick the sensible default, do it, and tell him. Ask only when the choice is really his (a look, a live change, money).
- **Ship small things fast.** He would rather have a fix in two minutes and a note than a long silence. If a job will run past ten minutes, say so before you start.
- **Tell him when there is a better way**, or when another model suits a code change better.
- **Visual judgment is his.** Show a before and after picture when you can. When he rejects a look, do what he asked, not a variation.
- **Plain words.** He sees the site, not the code. "The floor's mirror picture", not "the reflector render target".

His writing rules apply to everything you write for him: no em dashes, no filler, no "it's not X, it's Y" reveals, no aphoristic closers, no fragments for effect. His coding rules: read before writing, smallest diff that does the job, investigate bugs, state uncertainty precisely.

Site copy rules: no third-person text; no years on advertising projects; core credits only; ad titles are written Brand, em dash, Title.

## The project in one page

- **Repo:** `cslain/calebslain.comv4`, branch `main`. GitHub Pages serves it.
- **Live site:** `index.html` at the repo root, https://cslain.github.io/calebslain.comv4/ , framed by https://www.calebslain.com/secretgallery/ .
- **Lab:** `lab/index.html`, https://cslain.github.io/calebslain.comv4/lab/ . Every experiment goes here. It has `<base href="../">`.
- **The page** is one file, about 1.7 MB, with three.js r170 bundled and minified inside it. Names are minified. The main script is wrapped, so few names are reachable from outside.
- **Two worlds:** the green gallery (main hall, side rooms, the train, the desert) and the white gallery (advertising hall, Ford room, waterfalls). The train's far door (z -31.6) joins them. Each world draws a picture of the other for the doorway.
- **Saved states:** `python3 tools/states.py save "<label>" "<note>" --lab` before any real change to the lab. `python3 tools/states.py promote` copies the lab over live. Only on his word.
- **Public mirror:** Claude artifact "Secret Gallery Mobile", slug `65293ef6-225e-4646-b2c4-d96a7b71addd`, current version `1797339635-79c5`. It mirrors live. Edits need `shared_live: "public"` and the title.
- **The old site** (calebslain.com, version 3.5, WordPress) is separate. Do not touch it unless asked.

Deploys take about 90 seconds. Check with `gh api repos/cslain/calebslain.comv4/deployments`.

## Rules that are not negotiable

- **Live changes need his say-so.** Lab changes do not.
- **Another chat pushes to the same repo**: "3D WORX" (he writes 3DX). It owns the east door, the vault, the stairs and the train props: `lab/worx/*` and the glue script at the end of `lab/index.html`. When he says 3DX is pushing, hold your pushes until he says it is done. Always fetch and rebase before pushing. After any rebase that touches `states/`, check the state files for conflict markers.
- **Update, Dec 16 (Slain): no more 3D WORX changes.** The door, vault, stairs and train props (`lab/worx/*` and the glue script) are now changed by this Code session or the 4.0 chat. Still fetch and rebase before pushing.
- **Re-read a project doc before you write it.** Other chats edit them.
- **Never** store, write or repeat credentials, tokens or recovery codes, even if they appear in a chat. Never type passwords.
- **FAL is signed in in his Chrome.** Generating spends his credits. Ask which sounds first.
- **No commercial music in the repo.** It is public.
- **His Chrome:** use Claude in Chrome for checks on his Mac, never the desktop app's browser pane (he browses there). Close every tab you open. Each open tab streams films from the same slow host he is using.
- **Leave alone:** `claude/hitachi-sphere-room.md`, the Enough wall loop (`media/wall2/enough.mp4`), and painting links (off: `__LINKS=!1`).

## How to check your work

`claude/headless-render-setup.md` (from 3D WORX) has the recipe: headless Chrome with SwiftShader, a local `python3 -m http.server`, and the jsdelivr three.js requests answered from an npm copy. What I learned the slow way:

- A lab render takes 4 to 6 minutes. Plan one run that settles the question.
- `window.__gallery` gives `ready`, `go()`, `setPose(x, z, yaw, pitch)`, `renderer`, `player`, `canStand`. To reach minified names in a test, serve a copy of the page with `window.__T = c => eval(c)` added inside the main script.
- **Dial changes only take effect through `__tuApply()`.** Setting a dial array directly does nothing in the white world.
- **To find what draws a pixel, raycast first.** I guessed three times at a cream panel before I picked the pixel and read the surface's material.
- After a long main-thread stall, timers fire before finished work is delivered. A timeout measured across the end of loading needs a grace period.
- A call to his Chrome is cut off at 45 seconds. His Chrome window sometimes is not drawing at all (covered or asleep); zero animation frames means that, not a broken page.
- The lab has a frame readout on **K** (lab only) and the dial panel on the **tilde** key. Ask him for a screenshot of K when something feels slow in Safari, and for "Copy all" from the panel when he has dialled a look.

Code rules that have each cost a day (full list in `claude/lab-todo.md`): every material with `onBeforeCompile` needs its own `customProgramCacheKey`; a dial list must never change length (the browser drops a saved list whose length differs); lab-only keys test `__LAB`.

## Where things stand (Dec 15, 22:20)

`main` is at `21ad675`. The lab is far ahead of live.

**Live today:** waterfalls room lighting reverted; "clue" reads "piece"; the gallery data is fetched up to four times; a graphics reset during loading reloads the page once.

**In the lab, not live:** the 3D WORX door, vault, stairs and train props; new intro card ("THE SECRET GALLERY"); thick end wall with a tall niche at the white gallery's exit; dials for train glass, hall sun and ambience, with his dialled values baked in as defaults (3D WORX owns the train's lighting values); glow and grade kept at the Low quality level; lit room haze; a soft, even white floor; door and stair shaders built during loading; a door start-up that times out and retries.

**Open, most pressing first:**

1. **The host is slow.** At 22:10 his Chrome got 10 Mbit/s from other hosts and 0.2 to 0.4 from `cslain.github.io`. Cause not established. The published site is about 530 MB (the sphere room's films 430 MB), under GitHub Pages' 1 GB limit. Dec 15 had 59 deploys, 12 of them in one hour against a soft limit of 10 builds an hour. Bandwidth used is not visible to us (soft limit 100 GB a month). An earlier version of this file said the site was 1.2 GB; that counted untracked files in one clone and was wrong. Moving the films to a host built for video is still the recommendation before live traffic; he has not answered.
2. **Offered, not started:** hold every film until the gallery data is in (two films start in the first second and compete with it). Split the paintings out of the 5 MB `data/gallery2.json`.
3. **Close button in Safari** does not hand the look back (his words: the biggest problem on the site). Lab fix `42f3dc0` moves the Close buttons down 72 px in Safari, on the theory that Safari's "pointer is hidden" banner covers them. He has not tested it. Next ideas are in the notes.
4. **Frame rate.** Facing the train from the hall draws about 700 objects against 100 to 200 the other ways. Seven or eight films play at spawn. The waterfalls cost per pixel. The standing list is in `claude/lab-todo.md` (D6, D13, D4a).
5. **Passage floor at the white gallery's exit** reads as flat grey (it mirrors the unlit underside of the wall). Offered: light the underside.
6. **Phones:** the lab is heavier than live there (the door's second scene, a 1.9 MB glyph atlas). Not lightened yet.
7. **Going live.** He wants the lab promoted soon. Before that: his check of the baked look in Safari, the Close fix, and a decision on the films' host.
8. Housekeeping: log the 3.5 "(Top 10)" removal in `claude/site-handoff-log.md`; fold today's notes into `claude/lab-todo.md`.

## Where the detail is

| Doc | What it holds |
|---|---|
| `docs/lab-dec15-notes.md` (this repo; also in the Project as `claude/lab-dec15-notes.md`) | Everything from Dec 15: each fix, its cause, how it was checked, measurements |
| `claude/lab-todo.md` | The under-the-hood list and the code rules |
| `claude/3d-worx-4.0-handoff.md`, `claude/lab-3d-worx.md` | The 3D WORX door, vault, stairs and train props |
| `claude/headless-render-setup.md` | How to render the site without a GPU |
| `claude/bruno-simon-lessons.md` | Why the site lags and what smooth three.js sites do |
| `claude/site-handoff-log.md` | The running log across chats |
| `docs/achievements.md` (this repo) | Slain's running list of secret achievements (curiosity trophies). Add new ones there when he names them |
| `claude/calebslain-site-data.json`, the project-pages docs | Projects, credits, press and awards carried over from 3.5 |
