// The pictures of the places (data/pics, taken by scripts/pics.mjs). The town that is another one every day has one picture for all its days.
export const picOf = (id) => String(id).replace(/^town-\d+$/, 'town');
export const picURL = (id) => new URL(`../data/pics/${picOf(id)}.webp`, import.meta.url).href;
