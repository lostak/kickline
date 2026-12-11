// The world picker: a 3D satellite globe (MapLibre) with skatepark pins, search and "skate here".
import { IMAGERY_URL, TERRAIN_URL, parksInBBox, searchPlace } from './geodata.js';
import { FEATURED } from './featured.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class Globe {
  constructor(el, { onSkate, onStatus }) {
    this.onSkate = onSkate;
    this.onStatus = onStatus || (() => {});
    this.parks = new Map();
    this.ok = false;
    const ml = window.maplibregl;
    if (!ml) { this.onStatus('The globe could not load here.'); return; }
    try {
      this.map = new ml.Map({
        container: el,
        style: {
          version: 8,
          projection: { type: 'globe' },
          sources: {
            sat: { type: 'raster', tiles: [IMAGERY_URL], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' },
            dem: { type: 'raster-dem', tiles: [TERRAIN_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Terrain: Mapzen, AWS Open Data' },
            parks: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: '© OpenStreetMap contributors' },
          },
          sky: { 'sky-color': '#5d8fd6', 'horizon-color': '#cfe0f2', 'fog-color': '#cfe0f2', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 6, 0.6, 12, 0] },
          terrain: { source: 'dem', exaggeration: 1.1 },
          layers: [
            { id: 'sat', type: 'raster', source: 'sat' },
            { id: 'parks-halo', type: 'circle', source: 'parks', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 5, 16, 12], 'circle-color': '#c8ff2e', 'circle-opacity': 0.25, 'circle-blur': 0.6 } },
            { id: 'parks', type: 'circle', source: 'parks', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 3, 16, 7], 'circle-color': '#c8ff2e', 'circle-stroke-color': '#14160a', 'circle-stroke-width': 1.5 } },
          ],
        },
        center: [-40, 30], zoom: 1.6, pitch: 0, maxPitch: 80, attributionControl: { compact: true },
      });
      this.map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-left');
      this.pad();
      this.ok = true;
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
    this.map.on('zoom', () => { const z = this.map.getZoom(); for (const m of this.markers) m.getElement().classList.toggle('small', z < 4); });
    this.map.on('click', 'parks', (e) => {
      const f = e.features[0];
      this.showPark({ id: f.properties.id, name: f.properties.name, lat: e.lngLat.lat, lon: e.lngLat.lng, osm: true });
    });
    this.map.on('mouseenter', 'parks', () => { this.map.getCanvas().style.cursor = 'pointer'; });
    this.map.on('mouseleave', 'parks', () => { this.map.getCanvas().style.cursor = ''; });
    this.map.on('click', (e) => {
      if (this.map.queryRenderedFeatures(e.point, { layers: ['parks'] }).length) return;
      if (this.map.getZoom() < 15) { this.onStatus('Zoom in close to a street to start a spot anywhere, or pick a park pin.'); return; }
      const { lat, lng } = e.lngLat;
      this.popup.setLngLat(e.lngLat).setHTML(`<b>Street spot</b><p>No park here, so the game improvises ledges and rails on this spot.</p><button class="btn go" id="skateHere">Skate here</button>`).addTo(this.map);
      document.getElementById('skateHere').onclick = () => { this.popup.remove(); this.onSkate({ id: null, name: 'Street spot', lat, lon: lng }); };
    });
  }

  showPark(p) {
    this.fly(p.lat, p.lon, 17.2);
    this.popup.setLngLat([p.lon, p.lat]).setHTML(`<b>${esc(p.name)}</b>${p.city ? `<p>${esc(p.city)}</p>` : '<p>Skatepark from OpenStreetMap</p>'}<button class="btn go" id="skateIt">Skate it</button>`).addTo(this.map);
    document.getElementById('skateIt').onclick = () => { this.popup.remove(); this.onSkate(p); };
  }

  fly(lat, lon, zoom = 16, opts = {}) {
    if (!this.ok) return;
    this.map.flyTo({ center: [lon, lat], zoom, pitch: zoom > 14 ? 55 : 0, bearing: opts.bearing || 0, speed: 1.4, curve: 1.6, essential: true });
  }

  async refresh() {
    if (!this.ok) return;
    const z = this.map.getZoom();
    if (z < 9) return;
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
      this.onStatus(list.length ? `${list.length} skatepark${list.length > 1 ? 's' : ''} in view. Click one to skate it.` : 'No mapped skateparks in view. Zoom in on a street to skate anywhere.');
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
