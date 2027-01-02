// The build of a leafy tree. All of them were one round crown on one brown trunk: a birch in Oslo, a plane in Barcelona and
// a jacaranda in Lisbon alike. The map often names the genus; for the rest it goes by what stands in the streets of that part
// of the world, and a street is mostly planted with one kind. Pure (tests/habits.accuracy.test.js); render.js draws them, the
// same few triangles as before: only how wide, how tall, what green and what bark.

// w: how wide the crown is and h: how high, both times that of a round one; up: how far up the trunk it starts, times the usual;
// girth: of the trunk; hue, sat, light: added to, and times, the green of the crown; bark: the trunk's color, a tenth of the light sent back as real bark does (darker, a trunk in the shade was black); bloom: its own hue, in flower
export const HABITS = {
  round: { w: 1, h: 1, up: 1, girth: 1, hue: 0, sat: 1, light: 1, bark: 0x6e6052 },             // maple, lime, horse chestnut
  oak: { w: 1.08, h: 0.92, up: 0.95, girth: 1.25, hue: 0.012, sat: 0.92, light: 0.84, bark: 0x665b4e },
  spread: { w: 1.15, h: 0.64, up: 1.05, girth: 1.3, hue: 0.03, sat: 0.95, light: 0.82, bark: 0x736a5c },   // live oak, fig, umbrella crowns
  vase: { w: 1, h: 1.16, up: 1.3, girth: 1, hue: 0.004, sat: 1, light: 0.96, bark: 0x6d6356 },     // elm, zelkova, hackberry
  plane: { w: 1.06, h: 1.14, up: 1.3, girth: 1.2, hue: -0.012, sat: 0.9, light: 1.1, bark: 0x948c74 },   // sycamore, its bark in pale patches
  slim: { w: 0.7, h: 1.3, up: 1.05, girth: 0.68, hue: -0.02, sat: 0.95, light: 1.16, bark: 0xaaa699 },   // birch
  column: { w: 0.52, h: 1.62, up: 0.62, girth: 0.85, hue: 0.006, sat: 0.95, light: 0.95, bark: 0x6f6457 },   // ginkgo, hornbeam and poplar grown narrow
  light: { w: 0.98, h: 0.88, up: 1.15, girth: 0.9, hue: -0.03, sat: 1.05, light: 1.25, bark: 0x655a4f },   // honey locust, ash, pagoda tree: small leaves, sun through them
  small: { w: 0.82, h: 0.84, up: 0.8, girth: 0.72, hue: 0.004, sat: 0.95, light: 1.02, bark: 0x5e4e47 },   // cherry, apple, pear, dogwood
  olive: { w: 0.84, h: 0.82, up: 0.8, girth: 0.85, hue: 0.03, sat: 0.6, light: 0.9, bark: 0x6a6257 },   // olive, orange, laurel, holm oak's small cousins: dull green all year
  gum: { w: 0.86, h: 1.24, up: 1.4, girth: 0.95, hue: 0.035, sat: 0.62, light: 1.0, bark: 0xb9ac98 },   // eucalyptus: gray-green, pale and bare below
  bloom: { w: 1.04, h: 0.78, up: 1.1, girth: 0.9, bloom: 0.705, hue: 0, sat: 1, light: 1, bark: 0x6b6055 },   // jacaranda in June
};
const GENUS = [
  [/^quercus (virginiana|ilex|agrifolia|suber)|^(ficus|prosopis|albizia|delonix|samanea|terminalia|parkinsonia|schinus|vachellia|acacia|enterolobium|ceratonia)\b/i, 'spread'],
  [/^(olea|citrus|laurus|ligustrum|cinnamomum|ilex|photinia|arbutus|nerium|magnolia grandiflora|prunus (laurocerasus|lusitanica))\b/i, 'olive'],
  [/^(quercus|fagus|castanea|juglans)\b/i, 'oak'], [/^(ulmus|zelkova|celtis)\b/i, 'vase'], [/^platanus\b/i, 'plane'], [/^(betula|populus tremul)/i, 'slim'],
  [/^(ginkgo|carpinus|ostrya|populus|liriodendron)\b/i, 'column'], [/^(gleditsia|fraxinus|styphnolobium|sophora|robinia|koelreuteria|salix|melia|tipuana)\b/i, 'light'],
  [/^(prunus|malus|pyrus|cornus|crataegus|cercis|amelanchier|sorbus|lagerstroemia|magnolia|olea|citrus|tamarix)\b/i, 'small'], [/^(eucalyptus|corymbia|melaleuca|callistemon)\b/i, 'gum'], [/^jacaranda\b/i, 'bloom'],
];
/** What the map says of a tree -> its habit, or null: it doesn't say */
export function habitOf(tags) {
  const n = tags && [tags.species, tags.taxon, tags.genus].filter(Boolean).map((v) => String(v).trim())[0]; if (!n) return null;
  const hit = GENUS.find(([r]) => r.test(n)); return hit ? hit[1] : 'round';
}

// What the leafy trees in the streets are where the map doesn't say: [lat, lat, lon, lon, [habit, share]...]; the first box that fits. Rough on purpose.
const LOCAL = [
  [32.4, 34.7, -121, -116, ['spread', 0.3], ['bloom', 0.14], ['plane', 0.2], ['gum', 0.1], ['small', 0.12], ['round', 0.14]],                  // southern California
  [36.5, 39.2, -123.6, -121.4, ['plane', 0.25], ['spread', 0.15], ['small', 0.2], ['gum', 0.1], ['column', 0.1], ['light', 0.1], ['round', 0.1]],   // San Francisco Bay
  [25, 37, -117, -88, ['spread', 0.35], ['oak', 0.2], ['vase', 0.2], ['small', 0.1], ['round', 0.15]],                                       // Texas, the Southwest
  [24, 31, -88, -79.5, ['spread', 0.6], ['small', 0.15], ['round', 0.25]],                                                               // Florida
  [31, 50, -130, -60, ['round', 0.28], ['light', 0.18], ['oak', 0.16], ['plane', 0.12], ['vase', 0.1], ['small', 0.1], ['column', 0.06]],         // the rest of North America
  [36, 44.2, -10, -6, ['plane', 0.25], ['bloom', 0.14], ['vase', 0.2], ['small', 0.15], ['spread', 0.1], ['round', 0.16]],                       // Portugal
  [27, 44.2, -19, 36, ['plane', 0.38], ['vase', 0.15], ['spread', 0.12], ['small', 0.15], ['light', 0.1], ['round', 0.1]],                        // round the Mediterranean
  [55, 71, -8, 42, ['slim', 0.34], ['round', 0.36], ['small', 0.14], ['vase', 0.1], ['column', 0.06]],                                        // Scotland and the Nordics
  [44.2, 55, -11, 40, ['round', 0.34], ['plane', 0.2], ['small', 0.14], ['light', 0.12], ['oak', 0.08], ['slim', 0.07], ['column', 0.05]],       // the middle of Europe
  [30, 46, 126, 146, ['vase', 0.32], ['column', 0.26], ['small', 0.24], ['round', 0.18]],                                                  // Japan and Korea: zelkova, ginkgo, cherry
  [-44, -10, 112, 155, ['gum', 0.36], ['spread', 0.2], ['bloom', 0.12], ['plane', 0.14], ['round', 0.18]],                                      // Australia
  [-36, -22, 15, 33, ['bloom', 0.2], ['spread', 0.3], ['plane', 0.2], ['round', 0.3]],                                                     // South Africa
  [-26, 26, -180, 180, ['spread', 0.55], ['small', 0.1], ['bloom', 0.05], ['round', 0.3]],                                                 // the tropics
];
const ELSEWHERE = [['round', 0.5], ['oak', 0.15], ['light', 0.15], ['small', 0.1], ['vase', 0.1]];
/** The leafy trees of a place: [[habit, share]...], the shares together 1 */
export function localTrees(lat, lon) { const hit = LOCAL.find(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d); return hit ? hit.slice(4) : ELSEWHERE; }

export const ONE_KIND = 0.8, STRETCH = 90;       // of the trees along a street, how many are of the kind planted there; m: as far as one planting goes
const dice = (x, z, n) => { const s = Math.sin(x * 127.1 + z * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
/** The habit of the leafy tree t at x, z: its own (t.habit), or by the list of the place; street: it stands along one */
export function habitAt(t, list, street = false) {
  if (t.habit && HABITS[t.habit]) return t.habit; if (!list) return 'round';
  const planted = street && dice(t.x, t.z, 1) < ONE_KIND; let u = planted ? dice(Math.floor(t.x / STRETCH), Math.floor(t.z / STRETCH), 2) : dice(t.x, t.z, 3);
  for (const [name, share] of list) if ((u -= share) < 0) return name;
  return list[list.length - 1][0];
}
/** A crown's leaves hang this much of its half height below its middle; a tall one has at most this much of its height clear of leaves, and is at most this much higher than it is wide */
export const SKIRT = 0.667, CLEAR = [1.9, 0.16], LANKY = 1.75;
/** A round tree's shape (species.js treeShape 'broad') as that of another habit; tall: the height the map gives, which stays: a taller tree has more crown, not a longer pole */
export function shaped(S, cr, habit, tall = null) {
  const H = HABITS[habit] || HABITS.round; let hh = S.hh * H.h, bare = Math.max((S.stem - S.hh * SKIRT) * H.up, 1.4 + 0.14 * S.hh * H.h);
  if (tall) {
    bare = Math.min(bare, (CLEAR[0] + CLEAR[1] * tall) * H.up, tall * 0.4); hh = (tall - bare) / (1 + SKIRT);
    const most = Math.max(S.w * H.w, cr * 0.8) * LANKY * Math.max(1, H.h); if (hh > most) { hh = most; bare = tall - hh * (1 + SKIRT); }
  }
  return { ...S, stem: bare + hh * SKIRT, w: S.w * H.w, hh, trunk: S.trunk * H.girth };
}
