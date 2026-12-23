// The globe for builds without the Esri photo (portal.js): a painted earth from openly licensed data.
// Far out it is Natural Earth's shaded land cover (public domain, forests green and deserts sand);
// the sea, and closer in woods, streets and buildings, from OpenFreeMap's OpenStreetMap tiles are
// drawn over the terrain's own shading, and a park's baked aerial photo (bakedphoto.js) lies on top
// once you fly to it. Pure: the MapLibre sources and layers, and where a baked photo goes on the map.
import { TILEJSON } from './surround.js';

export const NATURAL_EARTH_URL = 'https://tiles.openfreemap.org/natural_earth/ne2sr/{z}/{x}/{y}.png';
// added to the page's credit line (geodata.attributionHTML names OpenStreetMap, OpenFreeMap and the terrain)
export const OPEN_CREDIT = 'OpenMapTiles · Natural Earth';

const SEA = '#14467e', LAND = '#8c9a6c';
const ramp = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];

export function openSources() {
  return {
    earth: { type: 'raster', tiles: [NATURAL_EARTH_URL], tileSize: 256, maxzoom: 6 },
    osm: { type: 'vector', url: TILEJSON },
  };
}
// bottom to top; the pins go over these. `dem` is the globe's terrain source.
export function openLayers(dem = 'dem') {
  const vec = (id, layer, type, paint, extra = {}) => ({ id, type, source: 'osm', 'source-layer': layer, paint, ...extra });
  const road = (id, classes, color, w) => vec(id, 'transportation', 'line', { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], ...w] }, { minzoom: w[0], filter: ['match', ['get', 'class'], classes, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' } });
  return [
    { id: 'land', type: 'background', paint: { 'background-color': LAND } },
    { id: 'earth', type: 'raster', source: 'earth', paint: { 'raster-saturation': 0.25, 'raster-contrast': 0.25, 'raster-brightness-max': 0.72, 'raster-fade-duration': 0 } },
    vec('woods', 'landcover', 'fill', { 'fill-color': ['match', ['get', 'class'], 'wood', '#4c6e41', 'grass', '#7d9a5b', 'sand', '#cdbb8a', 'ice', '#e8eef2', '#7d9a5b'], 'fill-opacity': ramp(6, 0, 8, 0.65) }, { minzoom: 6 }),
    vec('built', 'landuse', 'fill', { 'fill-color': '#8f8d86', 'fill-opacity': ramp(7, 0, 9, 0.45) }, { minzoom: 7, filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'retail'], true, false] }),
    { id: 'relief', type: 'hillshade', source: dem, minzoom: 5, paint: { 'hillshade-shadow-color': '#1b2430', 'hillshade-highlight-color': '#f4ecd6', 'hillshade-exaggeration': ramp(5, 0.2, 9, 0.5) } },
    vec('water', 'water', 'fill', { 'fill-color': SEA }),
    vec('streams', 'waterway', 'line', { 'line-color': '#2a609a', 'line-width': ramp(9, 0.6, 16, 4) }, { minzoom: 9 }),
    road('lanes', ['minor', 'service', 'track', 'path', 'pedestrian'], '#c9c6bb', [12.5, 0.4, 18, 9]),
    road('streets', ['primary', 'secondary', 'tertiary', 'trunk', 'motorway'], '#eceae2', [7, 0.4, 18, 20]),
    vec('houses', 'building', 'fill', { 'fill-color': '#b9b4a8', 'fill-outline-color': '#8d887c' }, { minzoom: 13.5 }),
  ];
}

// a baked photo's corners for a MapLibre image source: [nw, ne, se, sw] as [lon, lat]
const LON = (x) => (x / 6378137) * (180 / Math.PI), LAT = (y) => (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * (180 / Math.PI);
export function photoCorners(meta) {
  const [x0, y0, x1, y1] = meta.bbox;
  return [[LON(x0), LAT(y1)], [LON(x1), LAT(y1)], [LON(x1), LAT(y0)], [LON(x0), LAT(y0)]];
}
