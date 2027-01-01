# SporeFlight

Fly a tiny spore ship through an autumn birch wood, seen from the cockpit. This folder is a fork of Abyssal Garden's WebGPU engine (`../source`, MIT, by Maksymilian Dendura); the original game is unchanged.

## The level: Forest Floor
1 world unit is 4 mm, and the ship is about 13 mm long.

1. Hover under a ripe fly agaric (*Amanita muscaria*) to gather falling spores.
2. Gather again from a different fungus. Caps that grow from the same mycelium don't count.
3. Carry both loads to the birch root tips and watch the new fungus establish in time-lapse.

Along the way, hold the crosshair on things to identify 8 species. Everything is hands-free: fly, look and wait. The species log is kept in the browser.

Controls: `W A S D` and mouse, `E` / `Q` up and down, `Shift` boost, `M` sound, `H` stats, `Esc` menu. On phones, one thumb steers and the other looks.

## Files
| File | What |
|---|---|
| `src/quality.js` | detail level |
| `src/scene.js` | the world: shapes, placement, solid bodies |
| `src/shaders.js` | terrain, materials, light and animation on the graphics card |
| `src/game.js` | mission, species log, on-screen guidance |
| `src/audio.js` | sound, all synthesized |
| `src/main.js` | rendering, flight, collision, input, menu |
| `src/dev.js` | test helpers, only in `dev.html` |
| `public/index.html` | the built game, the only file that is deployed |

## Build
Install once in `../source` (`npm ci`) and link its `node_modules` here, then `node build.mjs` writes `public/index.html` and `node build.mjs --dev` writes a readable `dev.html`. Commit `public/index.html`: the Cloudflare Worker (`../wrangler.jsonc`) serves it as it is, with no build step.

`#2` and `#3` at the end of the address open two unfinished sketches (between the gills, foxfire log) without a mission.
