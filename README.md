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
K/I with a direction mid-grind to switch. Hop on a rail (**Space**) and you land back on it; lean hard to one
side as you let go to get off. Same input twice in one air = double. 50+ named tricks; press **T** in game
for the full move book. Ride with **WASD** or the arrow keys, **Space** to ollie.

## Data sources and terms

- Imagery: Esri World Imagery (attribution shown; free for non-commercial use, swap `IMAGERY_URL` in `src/geodata.js` for a keyed provider if this ever goes commercial)
- Map data: © OpenStreetMap contributors (ODbL), via the Overpass API and Nominatim (search runs only on submit)
- Houses the map lacks: Overture Maps buildings (ODbL; outlines by Microsoft and Google), stored in `data/places` for the featured parks (`scripts/bake-places.mjs houses`), fetched for other parks whose streets have none (`src/morehouses.js`)
- Terrain: Terrarium tiles from the AWS Open Data terrain set (Mapzen)
- LiDAR: USGS 3DEP (public domain)
- three.js and MapLibre GL JS are vendored in `vendor/` (MIT / BSD-3)

## Game portal build (CrazyGames)

`npm run build:portal` writes `dist-portal/` (zip its contents for the upload). It is the same game with a different network policy (`src/portal.js`):

- no public Overpass or Nominatim servers: the featured parks (their OpenStreetMap data is baked into `data/places/`) and Kickline City, no place search
- no Esri imagery (its commercial terms are unclear): a park's photo comes only from a commercially clean, baked source; without one the ground is drawn
- it opens skating, on a fun map (`LANDING`, Kicker Canyon), with the controls on a card for a new player; the web game opens on the globe
- the globe is painted from open data (`src/openmap.js`: Natural Earth, OpenFreeMap) and shows only the featured parks, each with its baked photo on the ground
- no Google or email sign-in: the CrazyGames account, its username and its cloud save (`src/crazysdk.js` mirrors our save keys into the SDK's Data module)
- the CrazyGames SDK v3: gameplay start/stop, loading events, a midgame ad only at a natural break (a result card, leaving a long session) at most every 3 minutes, happytime on all three park stars and level-ups, muteAudio and disableChat honoured, invite links carry our `#hash` (`kl` param)
- relative paths only, no service worker; `tests/portal.accuracy.test.js` holds it to 250 MB / 1,500 files and a first download under 6 MB; `tests/browser/portal.smoke.mjs` plays a park offline with a fake SDK

## Code

- `src/geo.js` mercator math, local frame, polygon tools · `src/geodata.js` network loaders · `src/tiff.js` float GeoTIFF reader
- `src/place.js` assembles a level from real data · `src/parkgen.js` mapped-first park builder · `src/featured.js` featured parks
- `src/physics.js` skating, airs, vert, grinds, manuals, lip tricks · `src/tricks.js` move book, names, scoring, combos
- `src/world.js` height-field world (+ the offline fictional "Kickline City") · `src/render.js` three.js scene · `src/globe.js` MapLibre globe
- `src/daily.js` daily park and goals · `src/main.js` UI, input, camera, loop · `src/taps.js` second-thumb and after-drag taps
- `src/radio/` Kickline Radio: four stations of original music, written and played by the game itself in a worker, by the clock, following how you ride
- `src/tramshape.js` trams in the streets of real cities, each in its city's color (`src/trains.js` moves them, with their stops)
- `src/boats.js` the way boats take over a place's real water, and where each is by the clock · `src/boatview.js` what they look like
- `src/pillarpaint.js` paintings round the columns of the bridges that stand over a park: which ones, and the eight wraps
- `src/beach.js` life on the real beaches: who is there on a day like this, and where the parasols, chairs and lifeguard towers stand · `src/beachview.js` what they look like
- `src/edit.js` a replay cut into shots, with seven cameras, slow motion and the shapes of the video · `src/studio.js` the editor's panel
- `src/lessons.js` "Show me": every trick of the list done on the game's own physics by the keys the list names, as a film with its keys · `src/lessonview.js` the studio it is shown in
- `src/pads.js` the phone's stick and buttons where you want them: sizes, sides, and no two on each other · `src/padroom.js` the page to drag them on · `src/buzz.js` what you feel: pops, landings, how far you lean on a rail
- `src/keymap.js` your own keys: which real key is which of the game's, and every line that names one · `src/keyroom.js` the page to choose them on · `src/takenkeys.js` the keys a computer uses itself
- `src/gamepad.js` a gamepad: riding, the park, the menus, what its buttons are called and what you feel in it
- `src/path.js` the way through the trick list: six parts from First days to Legend, and which trick comes next for you
- `src/tape.js` a tape of frames and the shapes of a picture · `src/takes.js` the lines kept for your part · `src/album.js` keeps the best of them on the device from visit to visit
- `src/part.js` your part: the best lines at a park in one video, every cut and every landing on a beat of its song · `src/partroom.js` its panel
- `src/soundscape.js` what you hear of a place and from where: traffic, surf, leaves, birds, crickets, an echo · `src/soundstage.js` plays it
- `scripts/web.mjs` the website in few files: a release puts the packed game in `pack/` and points `index.html` at it. To work on the code: `node scripts/web.mjs --off` first (`npm test` does it), and never change `pack/` by hand
- `src/areamap.js` the map of where you are (tap a point to go there) · `src/teleport.js` where you land · `src/story/been.js` the ground you have covered in story mode

```
npm test          # node:test, no browser or network needed
npm run serve     # http://localhost:8080
```

Static site, no server: GitHub Pages serves the repo root.
