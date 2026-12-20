// OSM credit must make the Open Database License clear (legal review crew rule oss.osm_license_link).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATTRIBUTION, ATTRIBUTION_HTML, OSM_CREDIT_HTML, OSM_COPYRIGHT_URL, attributionHTML } from '../src/geodata.js';

test('the in-game credit names ODbL and links openstreetmap.org/copyright', () => {
  assert.equal(OSM_COPYRIGHT_URL, 'https://www.openstreetmap.org/copyright');
  assert.match(ATTRIBUTION, /OpenStreetMap contributors \(ODbL\)/);
  assert.ok(ATTRIBUTION_HTML.includes(`href="${OSM_COPYRIGHT_URL}"`));
  assert.match(ATTRIBUTION_HTML, />ODbL<\/a>/);
  // the same credits as the plain text, nothing dropped
  assert.equal(ATTRIBUTION_HTML.replace(/<[^>]+>/g, ''), ATTRIBUTION);
});

test('the globe map credits OSM with the copyright link on both OSM layers', () => {
  const globe = readFileSync(new URL('../src/globe.js', import.meta.url), 'utf8');
  assert.equal((globe.match(/attribution: OSM_CREDIT_HTML/g) || []).length, 2);
  assert.doesNotMatch(globe, /attribution: '© OpenStreetMap contributors'/);
  assert.ok(OSM_CREDIT_HTML.includes('rel="noopener"'));
});

test('main.js shows the linked credit, and links stay untappable mid-game on touch screens', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  // the credit for this build's sources (portal builds show no Esri imagery, so no Esri credit)
  assert.match(main, /\$\('attrib'\)\.innerHTML = attributionHTML\(\)/);
  assert.equal(attributionHTML({ esri: true, lidar: true }), ATTRIBUTION_HTML);
  assert.equal(attributionHTML({ esri: false, lidar: true }).replace(/<[^>]+>/g, ''), ATTRIBUTION.replace('Imagery © Esri, Maxar, Earthstar Geographics · ', ''));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#attrib a\{[^}]*pointer-events:auto/);
  assert.match(html, /body\.touch #attrib a\{pointer-events:none\}/);
});
