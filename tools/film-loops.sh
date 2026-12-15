#!/usr/bin/env bash
# Regenerates lighter candidate copies of the film loops under media/ into
# lab/demos/film-loops/candidates/ (same paths). Nothing in media/ is changed.
# Usage: tools/film-loops.sh [crf]    (default 22)
# Needs ffmpeg. Skips media/wall2/enough.mp4 and the sphere room films.
# Rule: no wider than 960 px, same frame rate and frame count, no audio,
# H.264 yuv420p, moov atom first. Writes candidates/report.tsv with the SSIM
# of each candidate against its original, both at the candidate's size.
set -euo pipefail
cd "$(dirname "$0")/.."
CRF="${1:-22}"
OUT=lab/demos/film-loops/candidates
mkdir -p "$OUT"
REPORT="$OUT/report.tsv"
printf 'file\tbefore_bytes\tafter_bytes\tsize_before\tsize_after\tssim\n' > "$REPORT"
# Only clear outliers (more pixels than shown, or bitrate far above same-size loops).
# Everything else was judged already fine and is left alone.
LIST="media/wall2/r34.mp4 media/wall2/demon.mp4 media/wall2/magvr.mp4 media/wall2/iao.mp4 media/wall2/mfd.mp4"
for f in $LIST; do
  w=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$f")
  h=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$f")
  if [ "$w" -gt 960 ]; then nw=960; nh=$(( (h * 960 / w) / 2 * 2 )); else nw=$w; nh=$h; fi
  out="$OUT/${f#media/}"
  mkdir -p "$(dirname "$out")"
  ffmpeg -nostdin -v error -y -i "$f" -an -vf "scale=${nw}:${nh}:flags=lanczos" -c:v libx264 -preset slow \
    -crf "$CRF" -pix_fmt yuv420p -vsync passthrough -movflags +faststart "$out"
  b=$(stat -c%s "$f"); a=$(stat -c%s "$out")
  ssim=$(ffmpeg -nostdin -v info -i "$out" -i "$f" -filter_complex "[1:v]scale=${nw}:${nh}:flags=lanczos[r];[0:v][r]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*' | tail -1 | cut -d: -f2)
  printf '%s\t%s\t%s\t%sx%s\t%sx%s\t%s\n' "$f" "$b" "$a" "$w" "$h" "$nw" "$nh" "$ssim" >> "$REPORT"
done
# Drop candidates that save under 20%.
tail -n +2 "$REPORT" | while IFS=$'\t' read -r f b a _ _ _; do
  if [ $(( a * 100 / b )) -gt 80 ]; then rm -f "$OUT/${f#media/}"; fi
done
find "$OUT" -type d -empty -delete
