# SporeFlight

Fly a tiny spore ship through an autumn birch wood, seen from the cockpit. This folder is a fork of Abyssal Garden's WebGPU engine (`../source`, MIT, by Maksymilian Dendura); the original game is unchanged.

## The level: Forest Floor
1 world unit is 4 mm, and the ship is about 13 mm long.

1. Hover under a ripe fly agaric (*Amanita muscaria*) to gather falling spores.
2. Gather again from a different fungus. Caps that grow from the same mycelium don't count.
3. Carry both loads to the birch root tips and watch the new fungus establish in time-lapse.

Along the way, hold the crosshair on things to identify 8 species. Everything is hands-free: fly, look and wait. The species log is kept in the browser.

Controls: `W A S D` and mouse (drag or arrow keys if the mouse can't be captured), `E` / `Q` up and down, `Shift` boost, `M` sound, `H` stats, `Esc` menu. On phones, one thumb steers and the other looks.

## The level: Dome Station
Served at `/dome/`. 1 world unit is about 1.1 m.

1. Hover at the reactor in the main dome to fill both vials.
2. Carry the light to a dark pod and hover by its lantern until it catches.
3. Repeat until all five pods are lit.

Along the way, look at things to find 18 places. The front half of every pod is a hollow hall; the rooms in the back half open onto it. The log is kept in the browser.

## Files
| File | What |
|---|---|
| `src/quality.js` | detail level |
| `src/scene.js` | the world: shapes, placement, solid bodies |
| `src/shaders.js` | terrain, materials, light and animation on the graphics card |
| `src/game.js` | mission, species log, on-screen guidance |
| `src/station.js` | Dome Station: geometry, collision shapes, rooms and places |
| `src/game-dome.js` | Dome Station: mission and log, used in place of `game.js` |
| `src/audio.js` | sound, all synthesized |
| `src/main.js` | rendering, flight, collision, input, menu |
| `src/dev.js` | test helpers, only in the `dev` builds |
| `public/index.html`, `public/dome/index.html` | the built levels, the only files that are deployed |

## Build
Install once in `../source` (`npm ci`) and link its `node_modules` here, then `node build.mjs` writes both levels to `public/` and `node build.mjs --dev` writes a readable `dev.html` and `dev-dome.html`. Commit `public/`: the Cloudflare Worker (`../wrangler.jsonc`) serves it as it is, with no build step.

`#2` and `#3` at the end of the address open two unfinished sketches (between the gills, foxfire log) without a mission.
