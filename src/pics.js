// The pictures of the places (data/pics, taken by scripts/pics.mjs). The town that is another one every day has one picture for all its days.
import { packed } from './packlist.js';

const MADE = ['town', 'fogline', 'dryfork', 'lanternward', 'harbor-plaza', 'moon-bowl', 'mega-ramp', 'mini-ramp', 'skyway-bomb', 'spillway', 'vert-yard', 'titan-mega', 'superpipe', 'rooftops', 'kicker-canyon'];
export const picOf = (id) => String(id).replace(/^town-\d+$/, 'town');
export const picURL = (id) => new URL(`../data/pics/${picOf(id)}.webp`, import.meta.url).href;
/** Has this place a picture? (The real parks that are in the app, and every made one) */
export const hasPic = (id) => !!id && (packed(id) || MADE.includes(picOf(id)));
