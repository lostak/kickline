// What people have on for the weather (people.js says who they are): a T-shirt and often shorts in the heat, long sleeves when it is cool, and in the cold
// a coat down to the thighs, gloves, some a scarf and a wool hat. Everybody feels it a little differently, and always the same way.
// Pure, no DOM, no three (tests/clothes.accuracy.test.js); peopleview.js draws it.
export const FEEL = { shorts: 22, bare: 19, sleeves: 14, coat: 8, hat: 3, spread: 4 };      // °C: from where up, or from where down, somebody in the middle does it; how far apart people are, either way
export const COATS = ['#1d2026', '#23304f', '#3a4034', '#5a4632', '#6b6f76', '#7a1f24', '#2f4b46', '#8a6a3c', '#a8402c', '#3c3550'];
export const BIT = { shorts: 4096, coat: 8192, scarf: 16384, hat: 32768, wool: 65536 };      // (wool: 0..7 of these, which color)
const hash = (s, k) => { let h = 2166136261 ^ Math.imul(k, 0x9e3779b1); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** look: people.js personLook().look; temp: °C, or null for no weather in particular. Back: the look with what they have on, and `on`, its bits for the shader */
export function dressed(look, temp) {
  if (!Number.isFinite(temp)) return { ...look, on: 0 };
  const id = [look.skin, look.hair, look.top, look.legs, look.cut, look.sleeves, look.cap, look.bag, look.white, look.brolly].join(), r = (k) => hash(id, k), t = temp + (r(1) * 2 - 1) * FEEL.spread;
  const coat = t < FEEL.coat, hat = t < FEEL.hat && !look.helmet, scarf = coat && t < FEEL.coat - 3 && r(2) < 0.5, shorts = t > FEEL.shorts && r(3) < 0.6, sleeves = t < FEEL.sleeves || (t < FEEL.bare && look.sleeves);
  return { ...look, sleeves, cap: look.cap && !hat, top: coat ? COATS[Math.floor(r(4) * COATS.length)] : look.top, on: (shorts ? BIT.shorts : 0) + (coat ? BIT.coat : 0) + (scarf ? BIT.scarf : 0) + (hat ? BIT.hat : 0) + Math.floor(r(5) * 8) * BIT.wool };
}
/** How warm an ordinary day is there by the sea, °C: by the latitude, warmest some weeks after the longest day */
export function seaside(lat, date) {
  const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5, a = Math.abs(lat), summer = Math.cos(((day - (lat < 0 ? 31 : 213)) / 365.25) * Math.PI * 2), swing = Math.max(0, Math.min(10, (a - 8) * 0.27)); return 31 - Math.max(0, a - 15) * 0.42 + swing * summer;
}
