# bosbulat-render

Render farm for **BosBulat** / **BosStick** vertical animated story shorts
(bean-head characters in an inked Three.js 3D world, 1080x1920, 30 fps).

Final renders run on GitHub Actions: the `Render BosBulat` workflow splits
frames across parallel matrix jobs, then merges them into an MP4 with FFmpeg.
Trigger it from the Actions tab with a project slug, total frame count,
chunk count and fps. The finished video is uploaded as the `bosbulat-video`
artifact.

Layout:

- `projects/<slug>/web/` — self-contained scene (index.html, main.js,
  story.js, toon.js, paint.js, lib/three.module.js)
- `projects/<slug>/audio.wav` — optional voice/music mix
- `projects/<slug>/captions.ass` — optional captions, burned in if present
- `tools/render.mjs` — headless Chromium frame renderer (Playwright)

Built on the MIT-licensed StyleRicksClipskit; see LICENSE and
THIRD_PARTY_NOTICES.md. Original stories and characters only.
