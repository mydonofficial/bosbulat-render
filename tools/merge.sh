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

VF="null"
if [ -f "projects/$PROJECT/captions.ass" ]; then
  VF="ass=projects/$PROJECT/captions.ass"
fi

if [ -f "projects/$PROJECT/audio.wav" ]; then
  ffmpeg -y -framerate "$FPS" -start_number 0 -i frames/f%04d.jpg \
    -i "projects/$PROJECT/audio.wav" -vf "$VF" -shortest \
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
