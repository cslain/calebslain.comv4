# Preview the site on your Mac

`npm run dev` is the main way. It shows the site in Safari and keeps it up to date by itself.

## First time only

1. Check Node is installed. In Terminal type `node -v`. If it prints a number (v20.19 or higher), carry on. If not, install the LTS version from https://nodejs.org and open a new Terminal.
2. Download the repo (about 1.2 GB, give it a few minutes):

```
git clone https://github.com/cslain/calebslain.comv4.git ~/Dev/calebslain.comv4
cd ~/Dev/calebslain.comv4
git switch dev
npm install
```

`git switch dev` puts the folder on the work-in-progress branch, so you see changes before they are published.

## Every time

```
cd ~/Dev/calebslain.comv4
npm run dev
```

Leave that Terminal window open. Open the Lab in Safari: http://localhost:5173/lab/

The live page is http://localhost:5173/

## Updates

Every 5 seconds it checks the repo for new changes. When some arrive, Terminal prints a line like `New: 1a2b3c4 what changed`, and the open Safari page reloads itself. You do not need to do anything.

If you edit files in that folder yourself, it stops updating and says so. It never overwrites your changes.

## Stop

Press Ctrl+C in the Terminal window.

If port 5173 is busy, it picks the next free one and prints the right links.

## Without Node

`python3 ~/Dev/calebslain.comv4/tools/preview.py` does the same job with no Node (links on port 8000, and you reload Safari yourself).
