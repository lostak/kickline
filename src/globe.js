// The world picker: a 3D satellite globe (MapLibre) with skatepark pins, search and "skate here".
import { msg } from './controls.js';
import { IMAGERY_URL, TERRAIN_URL, OSM_CREDIT_HTML, parksInBBox, searchPlace } from './geodata.js';
import { FEATURED, snapFeatured } from './featured.js';
import { openSources, openLayers, photoCorners, OPEN_CREDIT } from './openmap.js';
import { photoMeta, photoCredit } from './bakedphoto.js';

const INDEX_URL = 'data/parks.json', CITIES_URL = 'data/cities.json';
export const MAPLIBRE_URL = 'vendor/maplibre-gl.js', MAPLIBRE_CSS = 'vendor/maplibre-gl.css';
function loadScript(src) {
  return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => no(new Error('script ' + src)); document.head.appendChild(sc); });
}
// (a portal's page leaves the stylesheet out: it isn't needed until the globe is)
function loadStyle(href) {
  if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
  return new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.prepend(l); });
}
const TILT = 50;                                                     // degrees, the compass's look across the land
const EMPTY = { type: 'FeatureCollection', features: [] };

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class Globe {
  // lazy: build the map only when start() is called. A link straight into a park (#stoner, #daily,
  // an invite) skates first: MapLibre's 800 kB script, its tiles and the 30k-park index would
  // otherwise load and render behind the loading screen, fighting the park for CPU and network
  // (phone profile: 9.4 s to skating with the globe, 6.3 s without).
  // open: only the featured pins, on an earth painted from open data (openmap.js; portal builds)
  constructor(el, { onSkate, onStatus, lazy = false, open = false, onCredit, touch = false }) {
    this.say = { touch };
    this.onCredit = onCredit || (() => {});
    this.open = open;
    this.el = el;
    this.onSkate = onSkate;
    this.onStatus = onStatus || (() => {});
    this.parks = new Map();
    this.ok = false;
    this.onView = null;
    this.started = null;
    if (!lazy) this.start();
  }

  // builds the globe once (loading MapLibre first if the page didn't); resolves when it's usable
  start() {
    if (!this.started) this.started = Promise.all([window.maplibregl ? null : loadScript(MAPLIBRE_URL), loadStyle(MAPLIBRE_CSS)]).catch(() => {}).then(() => this.build());
    return this.started;
  }

  // while a park loads, the globe stops moving (a fly-in would keep fetching and drawing tiles)
  quiet() { if (this.ok) try { this.map.stop(); } catch { /* not ready */ } }

  build() {
    const el = this.el;
    const ml = window.maplibregl;
    if (!ml) { this.onStatus('The globe could not load here.'); return; }
    try {
      this.map = new ml.Map({
        container: el,
        style: {
          version: 8,
          projection: { type: 'globe' },
          sources: {
            ...(this.open ? openSources() : { sat: { type: 'raster', tiles: [IMAGERY_URL], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' } }),
            dem: { type: 'raster-dem', tiles: [TERRAIN_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Terrain: Mapzen, AWS Open Data' },
            parks: { type: 'geojson', data: EMPTY, attribution: OSM_CREDIT_HTML },
            world: { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 38, clusterMaxZoom: 10, attribution: OSM_CREDIT_HTML },
            cities: { type: 'geojson', data: EMPTY, attribution: 'Cities: GeoNames' },
          },
          sky: { 'sky-color': '#5d8fd6', 'horizon-color': '#cfe0f2', 'fog-color': '#cfe0f2', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 6, 0.6, 12, 0] },
          layers: [
            ...(this.open ? openLayers('dem') : [{ id: 'sat', type: 'raster', source: 'sat' }]),
            // cities with no mapped park: skate an improvised one
            { id: 'cities', type: 'circle', source: 'cities', minzoom: 3.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 2.5, 10, 6], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ffb36b', 'circle-stroke-width': 1.5, 'circle-opacity': 0.9 } },
            // the worldwide park index, clustered
            { id: 'world-clusters', type: 'circle', source: 'world', filter: ['has', 'point_count'], paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 5, 50, 10, 500, 17, 5000, 26], 'circle-color': '#c8ff2e', 'circle-opacity': 0.55, 'circle-stroke-color': '#c8ff2e', 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.9, 'circle-blur': 0.15 } },
            { id: 'world', type: 'circle', source: 'world', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 3, 16, 7], 'circle-color': '#c8ff2e', 'circle-stroke-color': '#14160a', 'circle-stroke-width': 1.5 } },
            { id: 'parks-halo', type: 'circle', source: 'parks', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 5, 16, 12], 'circle-color': '#c8ff2e', 'circle-opacity': 0.25, 'circle-blur': 0.6 } },
            { id: 'parks', type: 'circle', source: 'parks', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 3, 16, 7], 'circle-color': '#c8ff2e', 'circle-stroke-color': '#14160a', 'circle-stroke-width': 1.5 } },
          ],
        },
        center: [-40, 30], zoom: 1.6, pitch: 0, maxPitch: 80, attributionControl: false, locale: { 'NavigationControl.ResetBearing': msg('mapNorth', this.say) },
        pixelRatio: Math.min(devicePixelRatio || 1, 2), fadeDuration: 0,
      });
      this.map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-left');
      this.compass();
      // every source's credit in full, one tap away under the zoom buttons: in the map's bottom corner the park list
      // covered it, and on a phone a white strip of it stuck out under the list. open: the page's own credit line says it all
      if (!this.open) {
        this.map.addControl(new ml.AttributionControl({ compact: true }), 'top-left');
        const c = this.map.getContainer().querySelector('.maplibregl-ctrl-attrib');   // folded from the start (the map unfolds one that isn't marked compact yet)
        c.classList.add('maplibregl-compact'); c.classList.remove('maplibregl-compact-show'); c.removeAttribute('open');
      }
      this.pad();
      this.ok = true;
      if (this.open) this.onCredit(OPEN_CREDIT);
    } catch (e) { this.onStatus('The globe needs WebGL and network access.'); return; }
    this.popup = new ml.Popup({ closeButton: true, maxWidth: '280px', offset: 12 });
    this.markers = FEATURED.map((f) => {
      const d = document.createElement('button');
      d.className = 'fpin'; d.innerHTML = `<span>${esc(f.name)}</span>`; d.title = `${f.name}, ${f.city}`;
      d.addEventListener('click', (e) => { e.stopPropagation(); this.showPark({ ...f, featured: true }); });
      return new ml.Marker({ element: d, anchor: 'bottom' }).setLngLat([f.lon, f.lat]).addTo(this.map);
    });
    for (const m of this.markers) m.getElement().classList.add('small');
    this.map.on('moveend', () => this.refresh());
    this.map.on('load', () => { if (this.visited) this.setVisited([...this.visited], this.starsOf); });
    // 3D terrain only when close enough to see it: cheaper on phones, and pins sit true on the globe
    this.map.on('zoomend', () => this.terrain());
    this.map.on('move', () => { if (this.onView) { const c = this.map.getCenter(); this.onView({ lng: c.lng, lat: c.lat, zoom: this.map.getZoom(), bearing: this.map.getBearing(), pitch: this.map.getPitch() }); } });
    this.loadIndex();
    for (const layer of ['world', 'cities']) {
      this.map.on('mouseenter', layer, () => { this.map.getCanvas().style.cursor = 'pointer'; });
      this.map.on('mouseleave', layer, () => { this.map.getCanvas().style.cursor = ''; });
    }
    this.map.on('mouseenter', 'world-clusters', () => { this.map.getCanvas().style.cursor = 'zoom-in'; });
    this.map.on('mouseleave', 'world-clusters', () => { this.map.getCanvas().style.cursor = ''; });
    this.map.on('click', 'world-clusters', async (e) => {
      const f = e.features[0];
      try {
        const z = await this.map.getSource('world').getClusterExpansionZoom(f.properties.cluster_id);
        this.map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + 0.3, 16), duration: 900 });
      } catch { this.map.easeTo({ center: f.geometry.coordinates, zoom: this.map.getZoom() + 2 }); }
    });
    this.map.on('click', 'world', (e) => {
      const f = e.features[0];
      const [lon, lat] = f.geometry.coordinates;
      this.showPark({ id: f.properties.id, name: f.properties.name || 'Skatepark', lat, lon, osm: true });
    });
    this.map.on('click', 'cities', (e) => {
      if (this.map.queryRenderedFeatures(e.point, { layers: ['world', 'world-clusters', 'parks'] }).length) return;
      const f = e.features[0];
      const [lon, lat] = f.geometry.coordinates;
      const name = f.properties.name;
      this.fly(lat, lon, 15.5);
      this.popup.setLngLat([lon, lat]).setHTML(`<b>${esc(name)}</b><p>No skatepark mapped here yet, so the game builds an improvised one in the middle of town, with the real streets around it.</p><button class="btn go" id="skateCity">Skate it</button>`).addTo(this.map);
      document.getElementById('skateCity').onclick = () => { this.popup.remove(); this.onSkate({ id: null, name: `${name} Street Park`, city: name, lat, lon, improvised: true }); };
    });
    this.map.on('zoom', () => { const z = this.map.getZoom(); for (const m of this.markers) m.getElement().classList.toggle('small', z < 4); });
    this.map.on('click', 'parks', (e) => {
      const f = e.features[0];
      this.showPark({ id: f.properties.id, name: f.properties.name, lat: e.lngLat.lat, lon: e.lngLat.lng, osm: true });
    });
    this.map.on('mouseenter', 'parks', () => { this.map.getCanvas().style.cursor = 'pointer'; });
    this.map.on('mouseleave', 'parks', () => { this.map.getCanvas().style.cursor = ''; });
    this.map.on('click', (e) => {
      if (this.map.queryRenderedFeatures(e.point, { layers: ['parks', 'world', 'world-clusters', 'cities'] }).length) return;
      if (this.open) return;
      if (this.map.getZoom() < 15) { this.onStatus('Zoom in close to a street to start a spot anywhere, or pick a park pin.'); return; }
      const { lat, lng } = e.lngLat;
      this.popup.setLngLat(e.lngLat).setHTML(`<b>Street spot</b><p>No park here, so the game improvises ledges and rails on this spot.</p><button class="btn go" id="skateHere">Skate here</button>`).addTo(this.map);
      document.getElementById('skateHere').onclick = () => { this.popup.remove(); this.onSkate({ id: null, name: 'Street spot', lat, lon: lng }); };
    });
  }

  // your passport: parks you've skated glow gold on the globe; featured pins show your stars
  setVisited(keys, starsOf = () => 0) {
    this.visited = new Set(keys); this.starsOf = starsOf;
    if (this.markers) FEATURED.forEach((f, i) => {
      const el = this.markers[i].getElement(), n = this.visited.has(f.id) ? starsOf(f.id) : -1;
      el.classList.toggle('done', n >= 0);
      el.querySelector('span').textContent = n >= 0 ? `${f.name} ${'★'.repeat(n)}${'☆'.repeat(3 - n)}` : f.name;
    });
    if (!this.ok || !this.map.getLayer('world')) return;
    const ids = [...this.visited].filter((k) => /^(node|way|relation)\/\d+$/.test(k)).slice(0, 5000);
    const col = ids.length ? ['match', ['get', 'id'], ids, '#ffcc33', '#c8ff2e'] : '#c8ff2e';
    try { this.map.setPaintProperty('world', 'circle-color', col); this.map.setPaintProperty('parks', 'circle-color', col); } catch { /* style still loading */ }
  }

  // open globe: lay the park's baked aerial photo on the map (loaded once, when you fly there)
  async photo(id) {
    const meta = await photoMeta(id), key = 'photo-' + id;
    if (!meta) return;
    const add = () => {
      if (this.map.getSource(key)) return;
      this.map.addSource(key, { type: 'image', url: String(new URL(`../data/imagery/${id}.jpg`, import.meta.url)), coordinates: photoCorners(meta) });
      this.onCredit(photoCredit(meta.attribution));   // (an image source can't carry its own credit)
      this.map.addLayer({ id: key, type: 'raster', source: key, minzoom: 11, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 1] } }, 'cities');
    };
    if (this.map.isStyleLoaded() || this.map.getLayer('land')) add(); else this.map.once('load', add);
  }

  showPark(p) {
    this.fly(p.lat, p.lon, 17.2);
    if (this.open) this.photo(p.featuredId || p.id);
    const extra = this.parkInfo ? this.parkInfo(p) : '';
    this.popup.setLngLat([p.lon, p.lat]).setHTML(`<b>${esc(p.name)}</b>${p.city ? `<p>${esc(p.city)}</p>` : '<p>Skatepark from OpenStreetMap</p>'}${extra}<button class="btn go" id="skateIt">Skate it</button>`).addTo(this.map);
    document.getElementById('skateIt').onclick = () => { this.popup.remove(); this.onSkate(p.featured ? { ...p, ...(p.osmId ? { id: p.osmId, osm: true } : {}), featuredId: p.id } : p); };   // (featuredId: its baked map data, even when the index never came)
  }

  // The compass: turned or tilted, it goes back to north and flat. There already, that did nothing (the app testers,
  // Jan 1 2027), so then it tilts the map instead, to look across the land, and the next one goes back.
  compass() {
    const b = this.map.getContainer().querySelector('.maplibregl-ctrl-compass'), map = this.map; if (!b) return;
    const home = () => Math.abs(map.getBearing()) < 0.5 && map.getPitch() < 0.5;
    const name = () => { const t = msg(home() ? 'mapTilt' : 'mapNorth', this.say); if (b.title !== t) { b.title = t; b.setAttribute('aria-label', t); } };
    b.addEventListener('click', (e) => { if (!home()) return; e.stopImmediatePropagation(); map.easeTo({ pitch: TILT }); }, true);
    map.on('moveend', name); name();
  }

  fly(lat, lon, zoom = 16, opts = {}) {
    if (!this.ok) return;
    this.map.flyTo({ center: [lon, lat], zoom, pitch: zoom > 14 ? 55 : 0, bearing: opts.bearing || 0, speed: 1.4, curve: 1.6, essential: true });
  }

  terrain() {
    if (!this.ok) return;
    const want = this.map.getZoom() >= 10;
    if (want !== !!this.map.getTerrain()) this.map.setTerrain(want ? { source: 'dem', exaggeration: 1.1 } : null);
  }

  // Worldwide index (built monthly from OpenStreetMap by a GitHub Action). If it's missing,
  // the globe falls back to asking Overpass for whatever is in view.
  async loadIndex() {
    if (this.open) { this.onStatus(`${FEATURED.length} real skateparks around the world, and Kickline City. Tap a pin, or pick from the list.`); return; }
    try {
      const res = await fetch(INDEX_URL);
      if (!res.ok) throw new Error('no index');
      const j = await res.json();
      this.index = j.parks.map(([lon, lat, id, name]) => ({ lon: lon / 1e5, lat: lat / 1e5, id, name }));
      const fc = { type: 'FeatureCollection', features: this.index.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, name: p.name } })) };
      this.map.getSource('world').setData(fc);
      snapFeatured(FEATURED, this.index);
      this.markers.forEach((m, i) => m.setLngLat([FEATURED[i].lon, FEATURED[i].lat]));
      this.onStatus(`${this.index.length.toLocaleString()} skateparks on the globe. Zoom in, or pick a city ring to skate an improvised park.`);
    } catch { this.index = null; }
    try {
      const res = await fetch(CITIES_URL);
      if (!res.ok) return;
      const j = await res.json();
      const fc = { type: 'FeatureCollection', features: j.cities.filter((c) => !c[5]).map((c) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [c[0] / 1e4, c[1] / 1e4] }, properties: { name: c[2], cc: c[3] } })) };
      this.map.getSource('cities').setData(fc);
    } catch { /* optional layer */ }
  }

  async refresh() {
    if (!this.ok) return;
    const z = this.map.getZoom();
    if (z < 9 || this.index || this.open) return;
    const b = this.map.getBounds();
    const key = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((v) => v.toFixed(2)).join(',');
    if (this.lastKey === key) return;
    this.lastKey = key;
    if (this.ctrl) this.ctrl.abort();
    this.ctrl = new AbortController();
    this.onStatus('Looking for skateparks here…');
    try {
      const list = await parksInBBox(b.getSouth(), b.getWest(), b.getNorth(), b.getEast(), this.ctrl.signal);
      for (const p of list) this.parks.set(p.id, p);
      this.map.getSource('parks').setData({ type: 'FeatureCollection', features: [...this.parks.values()].map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, name: p.name } })) });
      this.onStatus(list.length ? msg('parksHere', this.say, list.length) : 'No mapped skateparks in view. Zoom in on a street to skate anywhere.');
    } catch (e) {
      if (!this.ctrl.signal.aborted) this.onStatus('Could not reach OpenStreetMap right now. Featured parks still work.');
    }
  }

  async search(q) {
    this.onStatus('Searching…');
    try {
      const res = await searchPlace(q);
      if (!res.length) { this.onStatus('Nothing found.'); return []; }
      const r = res[0];
      if (r.bbox) this.map.fitBounds([[r.bbox[2], r.bbox[0]], [r.bbox[3], r.bbox[1]]], { maxZoom: 15, duration: 2500 });
      else this.fly(r.lat, r.lon, 14);
      this.onStatus(r.name);
      return res;
    } catch { this.onStatus('Search is unavailable right now.'); return []; }
  }

  pad() { if (this.ok) this.map.setPadding({ top: 0, bottom: innerWidth > 760 ? 0 : innerHeight * 0.4, left: 0, right: innerWidth > 760 ? 360 : 0 }); }
  resize() { if (this.ok) { this.map.resize(); this.pad(); } }
}
