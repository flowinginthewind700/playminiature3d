# 微缩奇遇 — Miniature Adventure (static mirror)

Live demo: https://flowinginthewind700.github.io/playminiature3d/

A source-faithful static capture of https://www.playminiature3d.com/ (version
`V0.15.38`). The original production HTML, JavaScript modules, models, textures,
films and audio are served unchanged.

## Contents

`site/` contains the published files loaded by the original application:

- 152 archived files totaling 395,370,981 bytes
- Original entry HTML, CSS, module chunks and Web Workers
- GLB models and their external surface textures
- Opening and return films, score, ambience, footsteps and foley
- `capture-manifest.json`, with each file's source URL, byte count, SHA-256,
  content type and discovery source

Nineteen model paths referenced by the original build returned HTTP 404 and
are recorded as unavailable in the capture manifest. They are not active
assets in the runtime.

The application resolves assets from its page URL, so no JavaScript rewriting
is needed for GitHub Pages' repository subpath. `build.mjs` copies `site/` to
`dist/` unchanged.

## Run Locally

```sh
npm ci
npm run build
npm run preview
```

Open http://127.0.0.1:4173/playminiature3d/.

## Controls

- `WASD` or arrow keys: move
- `E`: interact or advance dialogue
- `F`: mount or dismount
- Drag: rotate the view
- `Esc`: pause or skip an active cinematic

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, builds the verbatim
copy, and deploys `dist/` to GitHub Pages.

## Attribution

All captured application code, 3D models, textures, films, music and sound are
the work of the original authors of 微缩奇遇 / Miniature Adventure. This
repository only preserves and statically hosts their publicly published
production files. The application bundles Three.js (MIT).
