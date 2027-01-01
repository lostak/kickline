// Profile page: who you are as a skater. Level and title, lifetime numbers, records, your best lines,
// trophies and the fit you wear, for you and (signed in) as a public page other skaters can open
// from a #skater/NAME link. Pure: main.js supplies the data and puts the HTML on screen.
import { said } from './controls.js';
import { ACHIEVEMENTS, GEAR, SLOTS, BODY, levelFor, gearById, DEFAULT_LOOK } from './progress.js';

// titles by level: a word for where you are on the road to 40
export const TITLES = [[1, 'Grom'], [5, 'Local'], [10, 'Shredder'], [15, 'Ripper'], [20, 'Sponsored'], [28, 'Pro'], [35, 'Legend'], [40, 'Icon']];
export const titleFor = (level) => TITLES.reduce((t, [l, name]) => (level >= l ? name : t), TITLES[0][1]);

// The public part of progress: what a profile shows and what the server hands out for a name.
// Never the list of parks skated (that is where someone skates), only how many.
export function cardFrom(d) {
  d = d || {};
  const stars = d.stars || {};
  return {
    xp: d.xp || 0,
    stats: { ...(d.stats || {}) },
    done: [...(d.done || [])],
    look: { ...DEFAULT_LOOK, ...(d.look || {}) },
    top: (d.top || []).slice(0, 5),
    parks: Array.isArray(d.parks) ? d.parks.length : d.parks || 0,
    stars: typeof stars === 'number' ? stars : Object.values(stars).reduce((n, ids) => n + ids.length, 0),
    fullParks: d.fullParks != null ? d.fullParks : Object.values(stars).filter((ids) => ids.length >= 3).length,
  };
}

const n0 = (v) => Math.round(v || 0).toLocaleString('en-US');
export function fmtDist(m, units) {
  if (units === 'mph') { const mi = (m || 0) / 1609.344; return `${mi >= 100 ? n0(mi) : mi.toFixed(1)} mi`; }
  const km = (m || 0) / 1000; return `${km >= 100 ? n0(km) : km.toFixed(1)} km`;
}
export function fmtTime(s) {
  s = Math.round(s || 0);
  if (s >= 3600) return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} m`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtHeight(m, units) { return units === 'mph' ? `${((m || 0) * 3.281).toFixed(1)} ft` : `${(m || 0).toFixed(1)} m`; }

// gear you own from a card alone (same rules as Progress.unlocked)
export function ownedGear(card) {
  const L = levelFor(card.xp).level, done = new Set(card.done);
  return GEAR.filter((g) => (g.unlock.level ? L >= g.unlock.level : done.has(g.unlock.ach)));
}
export function lookOf(card) {
  const own = new Set(ownedGear(card).map((g) => g.id)), out = {};
  for (const slot of SLOTS) { const g = gearById(card.look[slot]); out[slot] = g && own.has(g.id) ? g : gearById(DEFAULT_LOOK[slot]); }
  for (const slot of BODY) { const g = gearById(card.look[slot]); out[slot] = g && g.slot === slot ? g : gearById(DEFAULT_LOOK[slot]); }
  return out;
}

// everything the page shows, worked out (tested for accuracy)
export function profileModel(card, who = {}, units = 'kmh') {
  const st = card.stats || {}, L = levelFor(card.xp);
  const doneSet = new Set(card.done);
  const owned = ownedGear(card);
  return {
    name: who.name || 'You', color: who.color || '#c8ff2e', guest: !!who.guest, since: who.since || null,
    level: L.level, title: titleFor(L.level), xp: card.xp, into: L.into, need: L.need,
    pct: L.need ? Math.round(100 * L.into / L.need) : 100,
    stats: [
      ['Distance', fmtDist(st.distance, units)],
      ['Lines banked', n0(st.combos)],
      ['Points', n0(st.points)],
      ['Flip tricks', n0(st.flips)],
      ['Grinds', n0(st.grinds)],
      ['On rails', fmtTime(st.grindTime)],
      ['Manuals', fmtTime(st.manualTime)],
      ['Grabs', n0(st.grabs)],
      ['Perfect landings', n0(st.perfect)],
      ['Parks skated', n0(card.parks)],
      ['Park stars', `${n0(card.stars)} ★`],
      ['Daily challenges', n0(st.dailies)],
      ['Sessions with others', n0(st.sessions)],
      ['Jams won', n0(st.jamsWon)],
      ['Bails', n0(st.bails)],
    ],
    records: [
      ['Best line', n0(st.bestCombo)],
      ['Biggest spin', `${n0(st.bestSpin)}°`],
      ['Biggest air', fmtHeight(st.bestHeight, units)],
      ['Three-star parks', n0(card.fullParks)],
    ],
    top: (card.top || []).map((h, i) => ({ rank: i + 1, value: n0(h.v), tricks: h.l || '', park: h.p || '', count: h.n || 0, day: h.t ? new Date(h.t).toISOString().slice(0, 10) : '' })),
    achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, name: a.name, desc: said(a.desc), done: doneSet.has(a.id) })),
    achDone: ACHIEVEMENTS.filter((a) => doneSet.has(a.id)).length, achTotal: ACHIEVEMENTS.length,
    gearOwned: owned.length, gearTotal: GEAR.length,
    look: lookOf(card),
  };
}

// You vs them, stat by stat (shown on someone else's profile). Higher wins on every row;
// bails are not a contest. Returns rows plus a tally.
export const COMPARE = [
  ['Level', (c) => levelFor(c.xp).level, (v) => n0(v)],
  ['XP', (c) => c.xp, (v) => n0(v)],
  ['Best line', (c) => c.stats.bestCombo, (v) => n0(v)],
  ['Biggest spin', (c) => c.stats.bestSpin, (v) => `${n0(v)}°`],
  ['Biggest air', (c) => c.stats.bestHeight, (v, u) => fmtHeight(v, u)],
  ['Distance', (c) => c.stats.distance, (v, u) => fmtDist(v, u)],
  ['Parks skated', (c) => c.parks, (v) => n0(v)],
  ['Park stars', (c) => c.stars, (v) => `${n0(v)} ★`],
  ['Trophies', (c) => c.done.filter((id) => ACHIEVEMENTS.some((a) => a.id === id)).length, (v) => n0(v)],
  ['Flip tricks', (c) => c.stats.flips, (v) => n0(v)],
  ['Grinds', (c) => c.stats.grinds, (v) => n0(v)],
  ['Lines banked', (c) => c.stats.combos, (v) => n0(v)],
  ['Jams won', (c) => c.stats.jamsWon, (v) => n0(v)],
];
export function compareCards(me, them, units = 'kmh') {
  const rows = COMPARE.map(([label, get, fmt]) => {
    const a = +get(me) || 0, b = +get(them) || 0;
    const max = Math.max(a, b);
    return { label, a, b, fa: fmt(a, units), fb: fmt(b, units), win: a > b ? 'me' : b > a ? 'them' : 'tie', pa: max ? Math.round(100 * a / max) : 0, pb: max ? Math.round(100 * b / max) : 0 };
  });
  return { rows, me: rows.filter((r) => r.win === 'me').length, them: rows.filter((r) => r.win === 'them').length, ties: rows.filter((r) => r.win === 'tie').length };
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SLOT_NAME = { deck: 'Deck', wheels: 'Wheels', hoodie: 'Hoodie', pants: 'Pants', hat: 'Hat', shoes: 'Shoes' };
export function profileHTML(m, opts = {}) {
  const col = /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#c8ff2e';
  const look = m.look;
  const swatch = (g) => { const c = g.color === 'deck' ? look.deck.color : g.color; return c ? `background:${esc(c)}` : 'background:transparent;border:1px dashed #888'; };
  return `<div class="pf-hero">${opts.portrait ? `<img src="${esc(opts.portrait)}" alt="${esc(m.name)}'s skater">` : '<div class="pf-ph"></div>'}
    <div><div class="pf-title">${esc(m.title)}</div><h2 style="color:${col}">${esc(m.name)}</h2>
    <div class="pf-lv"><span>Level ${m.level}</span><span class="pf-bar"><u style="width:${m.pct}%"></u></span><span>${m.need ? `${n0(m.into)} / ${n0(m.need)} XP` : 'Max level'}</span></div>
    <div class="pf-sub">${m.achDone} of ${m.achTotal} trophies · ${m.gearOwned} of ${m.gearTotal} gear${m.since ? ` · skating since ${esc(m.since)}` : ''}${m.guest ? ' · guest (sign in for a public profile)' : ''}</div></div></div>
    <div class="pf-sec">Records</div><div class="pf-stats">${m.records.map(([k, v]) => `<div><b>${esc(v)}</b><small>${esc(k)}</small></div>`).join('')}</div>
    <div class="pf-sec">Best lines</div>${m.top.length ? `<ol class="pf-list">${m.top.map((h) => `<li><b>${h.rank}</b><span>${esc(h.tricks)}<small>${esc([h.park, h.count ? `${h.count} tricks` : '', h.day].filter(Boolean).join(' · '))}</small></span><b>${h.value}</b></li>`).join('')}</ol>` : `<p class="pf-sub">Bank a line of 1,000 points or more and it shows up here.</p>`}
    <div class="pf-sec">Career</div><div class="pf-stats">${m.stats.map(([k, v]) => `<div><b>${esc(v)}</b><small>${esc(k)}</small></div>`).join('')}</div>
    <div class="pf-sec">Trophies · ${m.achDone} of ${m.achTotal}</div><div class="pf-ach">${m.achievements.map((a) => `<i class="${a.done ? 'done' : ''}" data-n="${esc(a.name)}" title="${esc(a.name)}: ${esc(a.desc)}${a.done ? ' (earned)' : ''}"></i>`).join('')}</div>
    ${opts.compare ? compareHTML(opts.compare, m.name) : ''}
    ${opts.following ? followingHTML(opts.following) : ''}
    <div class="pf-sec">The fit</div><div class="pf-fit">${SLOTS.map((s) => `<span><i style="${swatch(look[s])}"></i>${SLOT_NAME[s]}: ${esc(look[s].name)}</span>`).join('')}</div>`;
}

export function compareHTML(c, name) {
  const verdict = c.me > c.them ? `You lead ${c.me}–${c.them}` : c.them > c.me ? `${esc(name)} leads ${c.them}–${c.me}` : `Dead even ${c.me}–${c.them}`;
  return `<div class="pf-sec">You vs ${esc(name)} · ${verdict}</div><div class="pf-vs"><div class="hd"><b>You</b><span></span><small></small><span></span><b>${esc(name)}</b></div>${c.rows.map((r) => `<div class="${r.win}"><b>${esc(r.fa)}</b><span><i style="width:${r.pa}%"></i></span><small>${esc(r.label)}</small><span><i style="width:${r.pb}%"></i></span><b>${esc(r.fb)}</b></div>`).join('')}</div>`;
}
export function followingHTML(names) {
  return `<div class="pf-sec">Following · ${names.length}</div>${names.length ? `<div class="pf-follow">${names.map((n) => `<button type="button" data-skater="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '<p class="pf-sub">Follow skaters from their profile to keep them one tap away.</p>'}`;
}

// #skater/NAME links (names: 3 to 16 of A-Z a-z 0-9 _ -, as profiles allow)
export const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
export function parseSkaterHash(hash) {
  const m = /^#skater\/([^/?#&]+)$/.exec(String(hash || ''));
  if (!m) return null;
  let n; try { n = decodeURIComponent(m[1]); } catch { return null; }
  return NAME_RE.test(n) ? n : null;
}
export const skaterLink = (base, name) => `${String(base).replace(/#.*$/, '')}#skater/${encodeURIComponent(name)}`;

/** A name is never broken in the middle where a little smaller it stays whole (Android's bigger letters, a small screen): down to 15 px, and only then it may break. */
export function wholeName(h, least = 15) {
  h.classList.remove('long'); h.style.fontSize = '';
  let px = parseFloat(getComputedStyle(h).fontSize);
  while (h.scrollWidth > h.clientWidth && px > least) h.style.fontSize = `${px = Math.max(least, px - 1)}px`;
  h.classList.toggle('long', h.scrollWidth > h.clientWidth);
}
