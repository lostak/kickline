// How hard the story is, all in one place. 1 is the mission as written; 1.2 gives a fifth more time, a slower
// rival and a lower score to reach. `all` is every mission, `missions` single ones by id, on top of it.
// (tests/storyride.accuracy.test.js checks the clocks as they come out of here.)
export const TUNE = { all: 1, missions: {} };
// after this many misses on a mission it offers an easier try, a step at a time, up to a limit
export const EASIER = { after: 2, step: 1.2, max: 1.75 };

export const easeOf = (id, own = 1) => TUNE.all * (TUNE.missions[id] || 1) * own;
// the mission at that ease (medal times stay as they are: they are earned)
export function tuned(m, k) {
  if (k === 1) return m;
  return { ...m, stages: m.stages.map((st) => ({ ...st, ...(st.time && { time: Math.round(st.time * k) }), ...(st.rival && { rival: { ...st.rival, v: +(st.rival.v / k).toFixed(2) } }), ...(st.keep && { keep: +(st.keep * k).toFixed(1) }), ...(st.flood && { flood: { ...st.flood, v: +(st.flood.v / k).toFixed(2) } }), ...(st.lead && { lead: { ...st.lead, v: +(st.lead.v / k).toFixed(2) }, lose: +(st.lose * k).toFixed(1) }), ...(st.type === 'score' && { n: Math.max(100, Math.round(st.n / k / 100) * 100), text: st.text.replace(/\d[\d,]*(?= points)/, Math.max(100, Math.round(st.n / k / 100) * 100).toLocaleString('en-US')) }) })) };
}
