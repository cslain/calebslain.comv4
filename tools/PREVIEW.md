# Preview the site on your Mac

## First time only

Open Terminal and paste:

```
git clone https://github.com/cslain/calebslain.comv4.git ~/calebslain-preview
```

This downloads about 1.2 GB, so give it a few minutes.

## Every time

```
python3 ~/calebslain-preview/tools/preview.py
```

Leave that Terminal window open. It prints two links:

- Lab: http://localhost:8000/lab/
- Live page: http://localhost:8000/

Open the one you want in Safari.

## Updates

When new changes are pushed to the repo, the preview picks them up on its own within a few seconds. Reload the page in Safari to see them. Terminal prints a line like `New: 1a2b3c4 what changed` each time.

If you edit files in that folder yourself, it stops updating and says so. It never overwrites your changes.

## Stop

Press Ctrl+C in the Terminal window.

If port 8000 is already in use, it picks the next free one and prints the right links.
