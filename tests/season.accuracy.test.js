// The year of the trees at real places (src/season.js) against about when it happens in a dozen cities (rough dates set down by hand, no measured averages: every year differs by a week or two).
import test from 'node:test';
import assert from 'node:assert/strict';
import { treeYear, treeState, seasonsAt, seasonDay, lawnSleep, crownColor, TURNS, FALLS } from '../src/season.js';
import { HABITS, habitOf, localTrees } from '../src/habits.js';
import { strawed } from '../src/daylit.js';
import { FEATURED } from '../src/featured.js';

const day = (m, d) => seasonDay(new Date(Date.UTC(2026, m - 1, d)), 1);
test('leaves and colors come when they do there, within two weeks and a half', () => {
  // first full leaf and best color, roughly
  for (const [name, lat, lon, leaf, turn] of [['Washington', 38.9, -77, [4, 12], [11, 5]], ['New York', 40.7, -74, [4, 22], [11, 5]], ['Denver', 39.7, -105, [4, 28], [10, 22]], ['Boston', 42.4, -71.1, [4, 30], [10, 25]], ['Seattle', 47.6, -122.3, [4, 12], [10, 28]],
    ['London', 51.5, -0.1, [4, 18], [11, 3]], ['Copenhagen', 55.7, 12.6, [5, 1], [10, 22]], ['Oslo', 59.9, 10.7, [5, 10], [10, 5]], ['Madrid', 40.4, -3.7, [3, 28], [11, 20]], ['Tokyo', 35.7, 139.7, [4, 3], [11, 28]], ['Vienna', 48.2, 16.4, [4, 14], [10, 27]]]) {
    const y = treeYear(lat, lon); assert.ok(Math.abs(y.leaf - day(...leaf)) <= 17, `${name}: in leaf on day ${y.leaf.toFixed(0)}, not about ${day(...leaf)}`); assert.ok(Math.abs(y.turn - day(...turn)) <= 17, `${name}: turned on day ${y.turn.toFixed(0)}, not about ${day(...turn)}`);
  }
});
const streets = (date, lat, lon) => { const S = seasonsAt(date, lat, lon), n = {}; let all = 0; for (const [habit, share] of localTrees(lat, lon)) for (let i = 0; i < 40; i++) { const s = S(habit, (i * 0.618) % 1, (i * 0.377) % 1); n[s.at] = (n[s.at] || 0) + share / 40; all += share / 40; } for (const k in n) n[k] /= all; return (k) => n[k] || 0; };
test('the streets on a day: bare in Denver on New Year, green in Sydney, colored in October, green in July, never bare in Singapore', () => {
  const at = (m, d) => new Date(Date.UTC(2027, m - 1, d, 12));
  const denver = streets(at(1, 1), 39.7, -105); assert.ok(denver('bare') > 0.85 && denver('green') === 0, `bare ${denver('bare')}`); assert.ok(denver('dead') > 0.02, 'an oak or two keep brown leaves');
  const sydney = streets(at(1, 1), -33.9, 151.2); assert.ok(sydney('green') > 0.95, 'high summer'); assert.ok(streets(at(7, 10), -37.8, 145)('bare') > 0.25, 'and in July the planes of Melbourne are bare, its gums not');
  assert.ok(streets(at(10, 28), 42.4, -71.1)('turn') > 0.8); assert.ok(streets(at(7, 1), 52.5, 13.4)('green') > 0.99); assert.ok(streets(at(4, 25), 52.5, 13.4)('fresh') > 0.6);
  for (let m = 1; m <= 12; m++) { const s = streets(at(m, 15), 1.3, 103.8); assert.equal(s('bare') + s('turn') + s('dead'), 0); }
  assert.ok(streets(at(1, 15), 33.9, -118.3)('bare') < 0.75 && streets(at(1, 15), 33.9, -118.3)('green') > 0.3, 'Los Angeles keeps half its green');
});
test('a tree goes through its year in order, a little every day, and ends where it began', () => {
  for (const [lat, lon] of [[39.7, -105], [55.7, 12.6], [41.4, 2.2], [30.3, -97.7], [-37.8, 145]]) for (const habit of Object.keys(HABITS)) for (const [u, v] of [[0, 0.1], [0.5, 0.6], [1, 0.95]]) {
    const y = treeYear(lat, lon), order = []; for (let d = 1; d <= 365; d++) { const s = treeState(y, d, habit, u, v); assert.ok(s && s.at); if (s.k !== undefined) assert.ok(s.k >= 0 && s.k <= 1); if (order[order.length - 1] !== s.at) order.push(s.at); }
    if (order.length > 1 && order[0] === order[order.length - 1]) order.pop();
    const want = { small: ['flower', 'fresh', 'green', 'turn', 'bare'], oak: ['fresh', 'green', 'turn', v < 0.4 ? 'dead' : 'bare'], bloom: ['green', 'flower'], spread: ['green'], gum: ['green'], olive: ['green'] }[habit] || ['fresh', 'green', 'turn', 'bare'];
    assert.equal(order.length, want.length, `${habit} at ${lat}: ${order}`); const i = want.indexOf(order[0]); assert.deepEqual(order, want.map((_, k) => want[(i + k) % want.length]));
  }
  assert.ok(TURNS + FALLS > 30);
});
test('colors: summer is as it was, autumn passes through yellow, blossom is pale, a jacaranda is purple for its seven weeks only', () => {
  const green = [0.27, 0.42, 0.24]; assert.deepEqual(crownColor({ at: 'green' }, green), green);
  const half = crownColor({ at: 'turn', k: 0.6, to: [0.035, 0.68, 0.27] }, green); assert.ok(half[0] > 0.08 && half[0] < 0.2); assert.ok(crownColor({ at: 'turn', k: 1, to: [0.035, 0.68, 0.27] }, green)[0] < 0.05);
  assert.ok(crownColor({ at: 'flower', k: 0.2 }, green)[2] > 0.6); assert.ok(crownColor({ at: 'fresh', k: 1 }, green)[2] > green[2] + 0.05);
  const la = (m, d) => seasonsAt(new Date(Date.UTC(2026, m - 1, d)), 34, -118)('bloom', 0.5, 0.5).at; assert.equal(la(6, 1), 'flower'); assert.equal(la(1, 1), 'green'); assert.equal(la(9, 1), 'green');
  assert.equal(seasonsAt(new Date(Date.UTC(2026, 10, 25)), -33.9, 151.2)('bloom', 0.5, 0.5).at, 'flower', 'November in Sydney');
});
test('what the map names keeps its leaves where it does', () => {
  for (const g of ['Olea europaea', 'Citrus × aurantium', 'Magnolia grandiflora', 'Laurus nobilis', 'Ligustrum lucidum', 'Quercus ilex', 'Cinnamomum camphora', 'Ilex aquifolium']) assert.equal(treeState(treeYear(41, 2), 20, habitOf({ species: g })).at, 'green', g);
  for (const g of ['Prunus serrulata', 'Magnolia kobus', 'Platanus × acerifolia', 'Acer platanoides', 'Tilia cordata']) assert.equal(treeState(treeYear(41, 2), 30, habitOf({ species: g })).at, 'bare', g);
  for (const p of FEATURED) assert.ok(seasonsAt(new Date(), p.lat, p.lon)('round', 0.5, 0.5).at);
});
test('lawns: straw in Denver and Tokyo in January, green in Los Angeles then and everywhere in June, and back by May', () => {
  const at = (m, d, lat, lon) => lawnSleep(new Date(Date.UTC(2027, m - 1, d)), lat, lon);
  assert.ok(at(1, 2, 39.7, -105) > 0.8); assert.ok(at(1, 20, 35.7, 139.7) > 0.8); assert.equal(at(1, 2, 34, -118.4), 0); assert.ok(at(1, 2, 52.5, 13.4) > 0.2 && at(1, 2, 52.5, 13.4) < 0.3);
  for (const [lat, lon] of [[39.7, -105], [35.7, 139.7], [52.5, 13.4], [30.3, -97.7], [1.3, 103.8], [-33.9, 151.2]]) { assert.equal(at(6, 20, lat, lon), 0); let was = at(12, 31, lat, lon); for (let d = 1; d <= 365; d++) { const v = at(1, d, lat, lon); assert.ok(Math.abs(v - was) < 0.06, 'no day it jumps'); was = v; } }
  assert.ok(at(5, 5, 39.7, -105) < 0.02);
  const [r, g, b] = strawed(0.08, 0.13, 0.035, 1); assert.ok(r > g && g > b * 1.5 && g > 0.11, `${[r, g, b]}`); assert.deepEqual(strawed(0.2, 0.2, 0.2, 1), [0.2, 0.2, 0.2]); assert.deepEqual(strawed(0.3, 0.2, 0.1, 1), [0.3, 0.2, 0.1], 'earth stays'); assert.deepEqual(strawed(0.08, 0.13, 0.035, 0), [0.08, 0.13, 0.035]);
});
