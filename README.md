# calebslain.com 4.0

The gallery walkthrough site for calebslain.com. Static files: `index.html`, `data/`, `media/`.

## Lab build and saved states

- `lab/index.html` is the build experiments are tried on: https://cslain.github.io/calebslain.comv4/lab/
- `states/` holds saved copies of earlier builds, listed at https://cslain.github.io/calebslain.comv4/states/
- `python3 tools/states.py save <label> "<note>" [--pin] [--lab]` saves the live build (with `--lab`, the lab build) as a state (newest 12 kept, pinned ones always).
- `python3 tools/states.py fork` resets the lab to the live build. `python3 tools/states.py promote` makes the lab build the live site.
- The to-do list for the lab is the project doc `claude/lab-todo.md`.
