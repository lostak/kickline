// License plates as each country has them: short ones in America, long white ones with a blue end in Europe, yellow
// behind in Britain and at both ends in Holland, green letters in Japan, a blue band along the top in South America.
// carview.js (FACE) draws them. Pure (tests/plates.accuracy.test.js).
export const PLATES = { america: 0, europe: 1, britain: 2, holland: 3, japan: 4, mercosur: 5 };
/** m: half as wide, from letter to letter, how far their middle is out of the plate's, by PLATES. (The space on the car is 52 cm: the European size) */
export const PLATE_SIZE = [[0.153, 0.04, 0], [0.258, 0.06, 0.02], [0.258, 0.066, 0], [0.258, 0.06, 0.02], [0.165, 0.042, 0], [0.2, 0.052, 0]];
const BOXES = [
  ['britain', 49.8, 50.95, -6.5, 1], ['britain', 50.95, 61, -8.2, 1.9], ['holland', 51.3, 53.6, 3.3, 7.1],
  ['europe', 34.5, 71.5, -25, 41], ['japan', 24, 46, 123, 146], ['mercosur', -56, 5.3, -74, -34],
];
/** Which kind the cars at a place have; america: also what the app's own town and the rest of the world get */
export function platesOf(lat, lon) { for (const [k, a, b, c, d] of BOXES) if (lat >= a && lat <= b && lon >= c && lon <= d) return PLATES[k]; return PLATES.america; }
