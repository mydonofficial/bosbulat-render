#!/usr/bin/env bash
# Encode rendered frames into bosbulat.mp4. Runs in the merge job.
# Env: PROJECT (slug), FPS, TOTAL (expected frame count).
# Frames in frames/f%04d.jpg; optional projects/$PROJECT/audio.wav and
# projects/$PROJECT/captions.ass. Kept in the repo (not the workflow YAML)
# so fixes can be pushed without editing .github/workflows/.
set -euo pipefail

COUNT=$(find frames -name 'f*.jpg' | wc -l)
echo "frames: $COUNT / $TOTAL"
if [ "$COUNT" -ne "$TOTAL" ]; then
  echo "::error::Expected $TOTAL frames, got $COUNT"
  exit 1
fi

# Audio may ship as base64 text (connector pushes are UTF-8 only).
AUDIO=""
for ext in wav mp3; do
  if [ ! -f "projects/$PROJECT/audio.$ext" ] && [ -f "projects/$PROJECT/audio.$ext.b64" ]; then
    base64 -d "projects/$PROJECT/audio.$ext.b64" > "projects/$PROJECT/audio.$ext"
    echo "decoded audio.$ext from base64"
  fi
  if [ -f "projects/$PROJECT/audio.$ext" ]; then AUDIO="projects/$PROJECT/audio.$ext"; break; fi
done

VF="null"
if [ -f "projects/$PROJECT/captions.ass" ]; then
  VF="ass=projects/$PROJECT/captions.ass"
fi

if [ -n "$AUDIO" ]; then
  ffmpeg -y -framerate "$FPS" -start_number 0 -i frames/f%04d.jpg \
    -i "$AUDIO" -vf "$VF" -shortest \
    -c:v libx264 -crf 19 -preset medium -pix_fmt yuv420p \
    -c:a aac -b:a 160k -movflags +faststart bosbulat.mp4
else
  ffmpeg -y -framerate "$FPS" -start_number 0 -i frames/f%04d.jpg \
    -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
    -vf "$VF" -shortest \
    -c:v libx264 -crf 19 -preset medium -pix_fmt yuv420p \
    -c:a aac -movflags +faststart bosbulat.mp4
fi

ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=width,height,r_frame_rate,codec_name \
  -of default=noprint_wrappers=1 bosbulat.mp4
