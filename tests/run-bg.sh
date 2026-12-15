#!/usr/bin/env bash
# Runs the whole suite in its own checkout, away from anyone's working tree.
#   tests/run-bg.sh [git-ref]        (default origin/dev)
# Env: TEST_RUNNER_DIR (default ../.calebslain-test-runner next to the repo), TEST_PORT (default 8791),
#      TEST_LAB_REF (serve the lab from that commit), TEST_NEED_MB / TEST_WAIT_MS (how much free memory to wait for, see tests/README.md).
# Never starts while another run holds the lock, and waits for free memory first (the machine's limit is shared with other jobs).
# Results: $TEST_RUNNER_DIR/results/<short-sha>/{run.log,summary.json}, and a `latest` link.
set -uo pipefail
REF="${1:-origin/dev}"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNNER="${TEST_RUNNER_DIR:-$(dirname "$SRC")/.calebslain-test-runner}"
mkdir -p "$RUNNER/results"
RUNNER="$(cd "$RUNNER" && pwd)"

exec 9>"$RUNNER/lock"
if ! flock -n 9; then echo "another test run holds $RUNNER/lock; not starting" >&2; exit 3; fi

git -C "$SRC" fetch --quiet origin || echo "warning: fetch failed, using what is already here" >&2
SHA="$(git -C "$SRC" rev-parse --verify --quiet "$REF^{commit}")" || { echo "unknown ref $REF" >&2; exit 2; }
SHORT="${SHA:0:9}"

WT="$RUNNER/checkout"
if [ ! -e "$WT/.git" ]; then
  git -C "$SRC" worktree add --detach "$WT" "$SHA" >/dev/null || exit 2
else
  git -C "$WT" checkout --quiet --detach --force "$SHA" && git -C "$WT" clean -fdq -e node_modules -e tests/.out || exit 2
fi

RES="$RUNNER/results/$SHORT"; mkdir -p "$RES"
ln -sfn "$RES" "$RUNNER/results/latest"
echo "testing $REF ($SHORT) in $WT, log: $RES/run.log"
cd "$WT" || exit 2
[ -d node_modules/three ] || npm install --no-audit --no-fund >"$RES/install.log" 2>&1
node -e "import('./tests/lib/mem.mjs').then(m => m.waitForMemory({ label: 'run-bg' }))" 2>&1 | tee -a "$RES/run.log"
TEST_PORT="${TEST_PORT:-8791}" npm test >>"$RES/run.log" 2>&1
CODE=$?
cp tests/.out/summary.json "$RES/summary.json" 2>/dev/null
rm -rf "$RES/screens"; cp -r tests/.out "$RES/screens" 2>/dev/null
tail -n 25 "$RES/run.log"
exit $CODE
