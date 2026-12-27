// The kinds of car in the streets, and which are common where. Pure: no drawing. How each is drawn is in carview.js and
// render.js carGeometry, which tell them apart by their height for their width alone, so nothing else has to be passed on.
import { RIDDEN, SHARES } from './scooters.js';

export const KINDS = {
  sedan: { h: 1.45, lamp: [0.7, 0.735] },          // h: metres high; lamp: how high its lamps are, front and back, m
  taxi: { h: 1.5, lamp: [0.72, 0.76] },            // a sedan with a sign on its roof
  suv: { h: 1.75, lamp: [0.82, 0.86] },
  pickup: { h: 1.86, lamp: [0.82, 0.86] },
  van: { h: 2.1, lamp: [0.82, 0.86] },
};
export const CAR_WID = 1.82;
// height over width from which it is that kind (below the first: a sedan)
export const FROM = { taxi: 0.81, suv: 0.89, pickup: 0.99, van: 1.09 };
export const kindOf = ({ h, wid }) => { const k = h / wid; return k < FROM.taxi ? 'sedan' : k < FROM.suv ? 'taxi' : k < FROM.pickup ? 'suv' : k < FROM.van ? 'pickup' : 'van'; };

// how many of a hundred. na: North America; world: elsewhere (few pickups, more vans); cab: a city with yellow cabs
export const MIX = {
  na: { sedan: 41, suv: 34, pickup: 17, van: 8, taxi: 0 },
  world: { sedan: 58, suv: 26, pickup: 3, van: 13, taxi: 0 },
  cab: { sedan: 38, suv: 32, pickup: 10, van: 9, taxi: 11 },
};
const NAMES = Object.keys(MIX);
// New York's cabs are yellow by law; anywhere else on a real map we don't know, so there are none
export const mixAt = (lat, lon) => (lat > 40.49 && lat < 40.92 && lon > -74.05 && lon < -73.7 ? 'cab' : lat > 14 && lon > -170 && lon < -50 ? 'na' : 'world');
// Everybody in a session works out a moving car's looks from one shared seed, so the seed says which mix it is as well
// (3: the world's mix, with scooters among them; the two bits above say how many, scooters.js)
export const seedFor = (mix, r, climate = '') => { const k = Math.floor(r * 0x3fffffff), on = mix === 'world' && climate in RIDDEN; return (on ? ((k >>> 2) << 4) | (RIDDEN[climate] << 2) | 3 : (k << 2) | NAMES.indexOf(mix)) >>> 0; };
export const mixOf = (seed) => NAMES[(seed >>> 0) & 3] || 'world', mopedsOf = (seed) => (((seed >>> 0) & 3) === 3 ? SHARES[(seed >>> 2) & 3] : 0);

export const PAINT = ['#e9e9e6', '#1d1f22', '#9aa0a6', '#5c6167', '#2b3a55', '#8e1c1c', '#c9c2b0', '#ffffff', '#3e4a3d', '#2d2f33'], CAB = '#f0ab12';
const WORK = ['#f1f1ee', '#f1f1ee', '#ffffff', '#e9e9e6', '#f1f1ee', '#9aa0a6', '#2b3a55', '#ffffff', '#1d1f22', '#8e1c1c'];      // vans are mostly white
// u, v: 0 .. 1. What stands or drives there: { kind, h, suv, colour }
export function pick(mix, u, v) {
  const M = MIX[mix]; let n = u * 100, kind = 'sedan'; for (const k of Object.keys(M)) { if (n < M[k]) { kind = k; break; } n -= M[k]; }
  return { kind, h: KINDS[kind].h, suv: kind === 'suv', colour: kind === 'taxi' ? CAB : (kind === 'van' ? WORK : PAINT)[Math.floor(v * 10) % 10] };
}
