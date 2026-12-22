#!/usr/bin/env bash
# Landscape-adapted merge: encode rendered frames into the final MP4.
# Proposed replacement for tools/merge.sh in mydonofficial/bosbulat-render.
# Kept in the repo (not the workflow YAML) so it can be pushed without
# editing .github/workflows/. Same env contract as the current merge.sh,
# so NO workflow YAML change is needed:
#   Env: PROJECT (slug), FPS, TOTAL (expected frame count).
# Frames in frames/f%05d.jpg (or legacy f%04d.jpg); optional
# projects/$PROJECT/audio.{wav,mp3}[.b64] and projects/$PROJECT/captions.ass.
#
# Landscape behaviour (auto-detected from the first frame, so existing
# vertical 1080x1920 projects keep working unchanged):
#   1280x720 frames -> captions burned at 720p (author captions.ass with
#   PlayResX: 1280 / PlayResY: 720), then lanczos upscale to 1920x1080.
# Output stays "bosbulat.mp4" because the workflow's upload-artifact and
# release steps hardcode that filename. Override with OUT only if the
# workflow YAML is changed to match.
set -euo pipefail

PROJECT="${PROJECT:?PROJECT env is required}"
FPS="${FPS:-24}"
TOTAL="${TOTAL:?TOTAL env is required}"
OUT="${OUT:-bosbulat.mp4}"
OUT_W="${OUT_W:-1920}"
OUT_H="${OUT_H:-1080}"
CRF="${CRF:-19}"
PRESET="${PRESET:-medium}"
ABR="${ABR:-192k}"
# Single-pass loudnorm to YouTube loudness. NOTE: the current merge.sh has
# no loudnorm at all; if the mix is already loudnormed before pushing,
# set LOUDNORM=0 to avoid double processing.
LOUDNORM="${LOUDNORM:-0}"
LOUDNORM_I="${LOUDNORM_I:--14}"
LOUDNORM_TP="${LOUDNORM_TP:--1.5}"
LOUDNORM_LRA="${LOUDNORM_LRA:-11}"

COUNT=$(find frames -name 'f*.jpg' | wc -l)
echo "frames: $COUNT / $TOTAL"
if [ "$COUNT" -ne "$TOTAL" ]; then
  echo "::error::Expected $TOTAL frames, got $COUNT"
  exit 1
fi

# Frame numbering: prefer 5-digit (f00000.jpg) so >9999 frames are
# unambiguous; fall back to the legacy 4-digit pattern. render.mjs must
# use the matching padStart width.
if [ -f frames/f00000.jpg ]; then
  PATTERN="frames/f%05d.jpg"
  FIRST_FRAME="frames/f00000.jpg"
elif [ -f frames/f0000.jpg ]; then
  PATTERN="frames/f%04d.jpg"
  FIRST_FRAME="frames/f0000.jpg"
else
  echo "::error::No frames/f00000.jpg or frames/f0000.jpg found"
  exit 1
fi

# Probe the rendered frame size; nothing about resolution is hardcoded.
read -r IN_W IN_H <<EOF
$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height -of csv=p=0 "$FIRST_FRAME" | tr ',' ' ')
EOF
echo "input frames: ${IN_W}x${IN_H} @ ${FPS} fps, pattern $PATTERN"

# Audio may ship as base64 text (connector pushes are UTF-8 only).
AUDIO=""
# Split base64 parts (connector request-size limit): reassemble first.
if ls "projects/$PROJECT"/audio.mp3.b64.part* >/dev/null 2>&1; then
  cat "projects/$PROJECT"/audio.mp3.b64.part* > "projects/$PROJECT/audio.mp3.b64"
  echo "reassembled audio.mp3.b64 from parts"
fi
for ext in wav mp3; do
  if [ ! -f "projects/$PROJECT/audio.$ext" ] && [ -f "projects/$PROJECT/audio.$ext.b64" ]; then
    base64 -d "projects/$PROJECT/audio.$ext.b64" > "projects/$PROJECT/audio.$ext"
    echo "decoded audio.$ext from base64"
  fi
  if [ -f "projects/$PROJECT/audio.$ext" ]; then AUDIO="projects/$PROJECT/audio.$ext"; break; fi
done

# Video filter: burn captions at the rendered size first (720p), then
# upscale landscape frames to the 1920x1080 master. Portrait frames
# (legacy vertical projects) pass through at native size.
VF=""
if [ -f "projects/$PROJECT/captions.ass" ]; then
  VF="ass=projects/$PROJECT/captions.ass"
fi
if [ "$IN_W" -gt "$IN_H" ] && { [ "$IN_W" -ne "$OUT_W" ] || [ "$IN_H" -ne "$OUT_H" ]; }; then
  # JPEG frames are full-range; convert to limited range for the master.
  VF="${VF:+$VF,}scale=${OUT_W}:${OUT_H}:flags=lanczos:in_range=full:out_range=limited"
fi
VF="${VF:+$VF,}setsar=1,format=yuv420p"
echo "video filter: $VF"

# Exact output duration from frame count; apad (not -shortest) so a
# slightly short audio mix never truncates the final frames/tail.
DUR=$(awk -v t="$TOTAL" -v f="$FPS" 'BEGIN { printf "%.3f", t / f }')

if [ -n "$AUDIO" ]; then
  if [ "$LOUDNORM" = "1" ]; then
    AF="loudnorm=I=${LOUDNORM_I}:TP=${LOUDNORM_TP}:LRA=${LOUDNORM_LRA},aresample=48000,apad"
  else
    AF="aresample=48000,apad"
  fi
  ffmpeg -y -framerate "$FPS" -start_number 0 -i "$PATTERN" \
    -i "$AUDIO" -map 0:v:0 -map 1:a:0 \
    -vf "$VF" -af "$AF" -t "$DUR" -r "$FPS" \
    -c:v libx264 -profile:v main -level 4.2 -crf "$CRF" -preset "$PRESET" \
    -pix_fmt yuv420p \
    -c:a aac -b:a "$ABR" -ar 48000 -movflags +faststart "$OUT"
else
  ffmpeg -y -framerate "$FPS" -start_number 0 -i "$PATTERN" \
    -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=48000 \
    -map 0:v:0 -map 1:a:0 \
    -vf "$VF" -t "$DUR" -r "$FPS" \
    -c:v libx264 -profile:v main -level 4.2 -crf "$CRF" -preset "$PRESET" \
    -pix_fmt yuv420p \
    -c:a aac -b:a "$ABR" -ar 48000 -movflags +faststart "$OUT"
fi

ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=codec_name,profile,width,height,r_frame_rate,pix_fmt \
  -of default=noprint_wrappers=1 "$OUT"

# Fail loudly if a landscape render did not produce the 1080p master.
if [ "$IN_W" -gt "$IN_H" ]; then
  read -r GOT_W GOT_H <<EOF
$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height -of csv=p=0 "$OUT" | tr ',' ' ')
EOF
  if [ "$GOT_W" -ne "$OUT_W" ] || [ "$GOT_H" -ne "$OUT_H" ]; then
    echo "::error::Expected ${OUT_W}x${OUT_H} master, got ${GOT_W}x${GOT_H}"
    exit 1
  fi
fi
echo "done: $OUT"
