# SporeFlight (mockup)

Fly a tiny spore ship through the world of fungi. This folder is a fork of Abyssal Garden's WebGPU engine (`../source`); the original game is unchanged.

Open `index.html` in desktop Chrome or Edge. Keys `1` to `3`, or the menu, switch between the settings:

| | Setting | One world unit | Ship length |
|---|---|---|---|
| 1 | The Forest Floor | 4 mm | 13 mm |
| 2 | Between the Gills (*Pluteus cervinus*) | 4 µm | 13 µm |
| 3 | The Foxfire Log (*Panellus stipticus*, *Armillaria*) | 1 mm | 3 mm |

- `src/scene.js`: the settings, the organisms and where they grow, all built to the scale above
- `src/shaders.js`: materials, light, fog, glow and lens blur
- `src/main.js`: renderer, ship and controls

Build with `npm install && npm run build`. `npm run build:dev` also writes `dev.html`, which has `still()` for rendering one exact frame and `step()` for a short test flight.

There is no game play yet (goals, scoring) and no sound; only the terrain is solid.
