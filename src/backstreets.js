// Small streets where nobody lays sidewalks. Japan and Korea: asphalt from wall to wall, a white line along each side and everybody on foot
// outside of it, the power poles at the very edge. Indonesia and Africa: a roadway without curbs or lines, whatever room there is beside it.
// The map says nothing about sidewalks there, and elsewhere that means there are two.
// Pure (tests/backstreets.accuracy.test.js); streets.js lays them, render.js draws them.
export const BACK = { strip: 0.75, least: 1.6, look: 4.6, line: [0.1, 0.13], foot: 0.42, pole: 0.6 };
// m; strip: asphalt outside the roadway, on each side; least: half the roadway, at least; look: how far to each side the walls are looked for; line: how far inside
// the roadway's edge the line lies, and how wide it is; foot, pole: how far outside that edge people walk and poles stand
// lined: with a white line along each side; most: half the roadway at the most; open: also where there is room for a sidewalk
export const LANES = { japan: { lined: true, most: 2.45, open: false }, south: { lined: false, most: 3, open: true } };
const WHERE = [['japan', 30.9, 45.6, 129.4, 146], ['japan', 33, 38.7, 126, 129.6], ['south', -11, 7.6, 95, 128], ['south', -36, 14, -18, 52]], KIND = /^(residential|unclassified|living_street|service)$/;
/** What the small streets are like here: one of LANES, or null where they have sidewalks */
export const backHere = (lat, lon) => { const w = WHERE.find(([, a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d); return w ? LANES[w[0]] : null; };
/** Could this one be: a small street the map has no sidewalk for, nor two lanes or more */
export const maybeBack = (t) => KIND.test(t.highway || '') && !Object.keys(t).some((k) => /^sidewalk/.test(k) && !/^(no|none)$/.test(t[k])) && !(parseInt(t.lanes, 10) > 1);
/** Half its roadway, m, or 0: it has sidewalks. hw: as wide as it would be; free: how far it is to the walls on the tighter side, looked for as far as BACK.look; here: from backHere */
export function backWidth(t, hw, free, here) {
  if (!here || !maybeBack(t) || free === null || (free >= BACK.look - 0.01 && !here.open)) return 0;
  const told = parseFloat(t.width), room = free - BACK.strip; return Math.max(BACK.least, Math.min(room, told > 2 && told < 12 ? told / 2 : here.open ? Math.min(hw, here.most) : here.most));
}
