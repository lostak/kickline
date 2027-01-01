// The light over a map we made. One setting serves them all (Settings, "Kickline City light"), but a map can have a light it
// was made for, like Lantern Ward its night: that one it keeps until you pick another for it, and what you pick there changes
// no other map. Pure. tests/maplight.accuracy.test.js.
export const LIGHTS = ['golden', 'day', 'dusk', 'night'];
/** The light of map `id`, which was made for light `own` (or none in particular) */
export function lightFor(settings, id = null, own = null) { const st = settings || {}, mine = own && id && st.mapLight && st.mapLight[id]; return own ? (LIGHTS.includes(mine) ? mine : own) : st.cityMood || 'dusk'; }
/** What to store when `pick` is picked while you are on it */
export const pickLight = (settings, pick, id = null, own = null) => (own && id ? { mapLight: { ...settings.mapLight, [id]: pick } } : { cityMood: pick });
