# Kickline

Skate any skatepark on Earth, in your browser.

Spin a satellite globe, pick one of the featured parks or any skatepark mapped in OpenStreetMap
(or zoom right in and click any street), and drop in. The ground is real satellite imagery draped on real
terrain, with the buildings and trees around the park in 3D. **Play:** https://lostak.github.io/kickline/

## How a park is built (real data first)

Each park shows a badge for how much of it comes from real data:

1. **LiDAR scan** (US): the USGS 3DEP bare-earth elevation model (1 m where flown) is read for the park's
   footprint. If it shows real shape (bowls, banks, transitions), that measured surface *is* the park you skate.
2. **Mapped**: OpenStreetMap features inside the footprint are placed where they are mapped
   (steps, walls/ledges, handrails, bowls, half-pipes, ramps), plus any `skatepark:*=yes` equipment listed on the park.
3. **Improvised**: only the space nothing tells us about gets invented ledges, rails, quarters, funboxes and bowls.
   Layouts are seeded from the OSM id, so a park is the same every time.

The footprint is always the real OSM polygon when one exists, aligned to the park's long axis.
Google Maps / Google 3D tiles are not used (their terms forbid extracting geometry).

## Tricks

A trick key plus the direction you hold: **J** flip, **L** shove/360-flip family, **I** specials and lip tricks,
**K** grabs (air) and manuals (ground). Hold a direction as you lock onto a rail to pick the grind or slide; press
K/I with a direction mid-grind to switch. Same input twice in one air = double. 50+ named tricks; press **T** in game
for the full move book. Ride with **WASD** or the arrow keys, **Space** to ollie.

## Data sources and terms

- Imagery: Esri World Imagery (attribution shown; free for non-commercial use, swap `IMAGERY_URL` in `src/geodata.js` for a keyed provider if this ever goes commercial)
- Map data: © OpenStreetMap contributors (ODbL), via the Overpass API and Nominatim (search runs only on submit)
- Terrain: Terrarium tiles from the AWS Open Data terrain set (Mapzen)
- LiDAR: USGS 3DEP (public domain)
- three.js and MapLibre GL JS are vendored in `vendor/` (MIT / BSD-3)

## Code

- `src/geo.js` mercator math, local frame, polygon tools · `src/geodata.js` network loaders · `src/tiff.js` float GeoTIFF reader
- `src/place.js` assembles a level from real data · `src/parkgen.js` mapped-first park builder · `src/featured.js` featured parks
- `src/physics.js` skating, airs, vert, grinds, manuals, lip tricks · `src/tricks.js` move book, names, scoring, combos
- `src/world.js` height-field world (+ the offline fictional "Kickline City") · `src/render.js` three.js scene · `src/globe.js` MapLibre globe
- `src/daily.js` daily park and goals · `src/main.js` UI, input, camera, loop

```
npm test          # node:test, no browser or network needed
npm run serve     # http://localhost:8080
```

Static site, no server: GitHub Pages serves the repo root.
