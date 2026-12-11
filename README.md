# Kickline

A 3D browser skateboarding game. Pick a spot on the city map (or click any street to start there),
skate it, stack tricks into combos, run beacon lines against the clock, and play a daily 90-second
session with three goals and a shareable result.

Inspired by the "pick a place on the map and ride it" loop of GeoPeaks (skiing), rebuilt from scratch
for skateboarding: original code, spots, art and name.

## Play

- Keyboard: arrows ride (up push, down brake, left/right steer or spin), Space ollie (hold to charge),
  W kickflip, D heelflip, A shove-it, S grab. R restart, K/L checkpoint, C camera, P photo, M map, H help.
  Left-handed mode in Settings swaps the two hands.
- Touch: left pad steers and pushes, buttons on the right for ollie, flips and grab.
- Gamepad: left stick, A ollie, X/B/Y flips, RT grab, RB push.

## Spots

Harbor Plaza (street), Moon Bowl (kidney bowl), Skyline Mega (mega ramp), Backyard Mini (mini ramp),
Skyway Bomb (hill bomb with rails), Spillway (drainage ditch). Link straight to one with `#spot-id`,
e.g. `#mega-ramp`, or `#daily`.

## Code

- `src/world.js` spots built from analytic terrain features (boxes, wedges, quarter pipes, bowls, ditches) and rails
- `src/physics.js` rolling, airs, vert, grinds, landing judgement and bails (pure, tested)
- `src/tricks.js` trick names, points, combo multiplier (pure, tested)
- `src/daily.js` seeded daily challenge, goals, share text, streaks (pure, tested)
- `src/render.js` three.js scene; `src/main.js` map, HUD, input, camera; `src/sound.js` synthesized audio
- `vendor/three.module.min.js` three.js r187 (MIT), bundled so the site has no CDN dependency

```
npm test          # 27 node:test tests, no browser needed
npm run build     # optional: one minified bundle in dist/ (npm i first for esbuild)
npm run serve     # http://localhost:8080
```

## Hosting

Any static host works, no server code: GitHub Pages, Netlify, Cloudflare Pages, or the folder on any web server.
Serve either the repo root (unbundled ES modules) or `dist/` (bundled). Saves (settings, bests, daily streak)
live in the browser's localStorage.
