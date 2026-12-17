# Agent workflow

The one source of truth for how the managing agent works on this repo. Slain set these rules on Dec 15, 2026.

**This file changes only with Slain's approval.** An agent may propose an edit in chat. It may not commit one until he says yes. Where this file and `CLAUDE.md` disagree about process, this file wins. `CLAUDE.md` still holds the project facts and the non-negotiable rules (live changes need his word, hold pushes while 3D WORX is pushing, no credentials, no commercial music).

## 1. The manager orchestrates

The agent Slain talks to is the manager. It does not write site code itself.

- It reads enough to brief well, splits the work, hands each piece to a subagent, checks what comes back, and reports to Slain.
- It may do the small things that cost more to hand off than to do: reading files, running the tests, checking a diff, merging, and editing this file once he has approved the change.
- It reports the way `CLAUDE.md` asks: result first, short, honest about what was and was not seen.

## 2. Subagents work in their own worktrees

- Every subagent gets its own git worktree and its own branch, started from the latest `origin/dev`. No two agents share a working folder.
- One job per subagent, with a brief that stands alone: the goal, the files it may touch, the files it may not, how to check the result, and what to report.
- When the job is done and checked, the subagent fetches, rebases on `origin/dev`, and merges into `dev`. It never force-pushes. If the rebase touches `states/`, it checks those files for conflict markers.
- A subagent pushes only the files its brief allowed. If the diff holds anything else, it stops and reports.
- Work merges into `dev` without asking. Nothing here goes to `main` without Slain's word.

## 2a. Branches

| Branch | What it is | Who updates it |
|---|---|---|
| `dev` | Work in progress. Slain's Mac preview (`npm run dev`) follows it. | Subagents, when a job is done and checked |
| `main` | The published site and the public lab link (GitHub Pages). | From `dev`, on Slain's word. 3D WORX also pushes here directly. |

- The manager merges `main` into `dev` whenever `main` moves (3D WORX pushes), so `dev` always holds everything on `main`. A plain merge, never a rebase or force-push of either branch.
- `dev` goes to `main` by a plain merge after the full test suite passes on `dev` and Slain says so.
- Changing the live page (`index.html` at the root, promoting the lab, the public artifact) still needs his word on its own, as in `CLAUDE.md`.

## 3. The right model for each job

The manager picks each subagent's model to fit the job. The strongest models go where they make a real difference. Tokens are not spent on a complex model for work that does not need one.

| Job | Model |
|---|---|
| Finding things, reading, listing, simple checks, running the tests and reading the result | Haiku |
| Routine building: tests, tooling, ordinary fixes with a clear cause, docs | Sonnet |
| Visual and animation design, anything judged by eye | Fable (Opus when Fable is unavailable) |
| Hard problems in the minified page: shaders, render order, frame rate, crashes, bugs with no known cause | Fable or Opus |

When a job has a routine part and a hard part, split it: the cheaper model does the groundwork, the stronger one does the part that needs it.

## 4. Automated tests

- The suite lives in `tests/`. It covers the fundamentals for both the live page and the lab: the page loads, Enter works, the picture is drawn, moving works, clicking opens what it should and Close closes it, both worlds render, the phone layout loads.
- **The tests run in the background in their own instance**: a separate worktree, its own port, its own browser (`tests/run-bg.sh`). A test run never touches another agent's working folder and never blocks one.
- The fast checks run before every merge to `dev`. The full suite runs in the background after every merge to `dev`, before `dev` goes to `main`, and before any promotion of the lab to live.
- **The suite grows with the work.** Each new feature or fix gets a test in the same job when a test can catch it. Each bug Slain reports gets a test that fails before the fix and passes after, when it can be reproduced here.
- A failing test is never skipped, weakened or deleted to get a pass. The manager reports it to Slain with the evidence.
- The tests run in headless Chrome with software rendering. They cannot run Safari, a trackpad or a real phone. A pass means "works in headless Chrome". Reports say so.

## 4a. The to-do list (Slain, Dec 16)

- Every note Slain gives becomes a row in `docs/todo.md`: what done means, and the named check that proves it.
- A fix is not handed to him as ready until its check has passed on the merged lab build. Published without a passed check is reported as "published, unproven", never as fixed.
- The manager does not publish a fix it has only read; a fix from reading is a guess and is tested first.

## 5. What Slain hears

- A job that will run past ten minutes is announced before it starts.
- After each merge: one line on what changed, and the test result once the background run finishes.
- Failures, held work and anything unverified go near the top.

## 5a. Every publish comes with its links (Slain, Dec 17)

Each time a build is published, the report lists the links that changed (lab, LAB.1, demo pages) and says plainly that a new build is on the public lab links. No publish goes unannounced. Every link posted for an update carries a code that forces a fresh copy (for example `?v=c9fa`), so he never sees an older copy.

## 5b. Keep the queue moving (Slain, Dec 17)

Start every queued job; do not wait on small design choices. Apply a sensible default, keep the alternative one switch away, and refine finicky design as a side job.
