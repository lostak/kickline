// The app's first page: three rooms (Play, Parks, Challenges) with a bar of tabs at your thumb, and a picture of every
// place, taken by the game itself (data/pics, scripts/pics.mjs). The website has its globe instead and loads none of this.
import { offlineGroups } from './appmode.js';
import { picOf, picURL } from './pics.js';

export const TABS = [
  { id: 'play', name: 'Play', d: 'M3 9c2.5 3 4 3.5 6 3.5h6c2 0 3.500-.5 6-3.500M7.500 16.500a1.500 1.500 0 1 0 0 .01M16.500 16.500a1.500 1.500 0 1 0 0 .01' },
  { id: 'parks', name: 'Parks', d: 'M12 21s-6.500-5.800-6.500-11a6.500 6.500 0 0 1 13 0c0 5.200-6.500 11-6.500 11zM12 7.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600' },
  { id: 'challenges', name: 'Challenges', d: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4c0 3 1.200 4.500 3.400 4.800M17 5.500h3c0 3-1.200 4.500-3.400 4.800M12 14v3.500M8.500 20h7M10 20c0-1.500.800-2.500 2-2.500s2 1 2 2.500' },
];
// what stands in which room, in the order in which it stands there
export const ROOMS = {
  play: ['homeTop', 'recapCard', 'highOffer', 'hero', 'stMenu', 'dailyCard', 'builtList', 'skaterCard', 'homeTools', 'saver', 'appUpd', 'homeFoot'],
  parks: ['homeChips', 'specialList'],
  challenges: ['circuitCard', 'tourCard', 'betCard', 'rivalCard', 'openCard', 'coverCard', 'overCard', 'gapCard'],
};
export const GROUPS = [['real', 'Real parks'], ['skate', 'Skateparks'], ['fun', 'Fun maps']];
export const CHIPS = [['all', 'All'], ...GROUPS, ['new', 'New to you']];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), fmt = (n) => Math.round(n).toLocaleString('en-US');

/**
 * Every place there is, as the page needs it.
 * @param {{ real: object[], city: object[], best?: Record<string, number>, been?: string[], stamp?: (id: string) => string }} d  been: keys of progress.js (a real park's id, 'city:' and a built one's)
 */
export function shelf({ real, city, best = {}, been = [], stamp = () => '' }) {
  const had = new Set(been.map((k) => picOf(String(k).replace(/^city:/, ''))));
  const made = (group) => (c) => ({ id: c.id, name: c.name, sub: c.blurb, kind: c.kind, group, attr: 'city', best: best[c.id] || 0, been: had.has(picOf(c.id)) || !!best[c.id], stamp: '' });
  const park = (f) => ({ id: f.id, name: f.name, sub: f.city, kind: 'Real park', group: 'real', attr: 'id', best: best[f.id] || 0, been: had.has(f.id) || !!best[f.id], stamp: stamp(f.id) || '' });
  const { parks, fun } = offlineGroups(city); return [...real.map(park), ...parks.map(made('skate')), ...fun.map(made('fun'))];
}
/** Where you skated last, and if that is gone or there was none, where everybody starts. (The Town of the Day is another one tomorrow: then it is that one) */
export const lastOf = (id, L) => L.find((q) => q.id === id) || (id && L.find((q) => picOf(q.id) === picOf(id))) || L.find((q) => q.id === 'harbor-plaza') || L[0];
/** Two to try next: a real park you have not been to (another one every day; once you know them all, the one where you have scored least), and a map that isn't real, the same way */
export function tryNext(L, last, day = 0) {
  const pick = (M) => { const all = M.filter((q) => q.id !== last), fresh = all.filter((q) => !q.been); return fresh.length ? fresh[((day % fresh.length) + fresh.length) % fresh.length] : all.reduce((a, q) => (!a || q.best < a.best ? q : a), null); };
  return [pick(L.filter((q) => q.group === 'real')), pick(L.filter((q) => q.group !== 'real'))].filter(Boolean);
}

/** What a long press on the app's icon offers (MainActivity.java, goes): the place you skated last, today's challenge, the story. go: the address of each (main.js fromHash) */
export function quickList(L, last, dailyAt) {
  const q = last && L.find((o) => o.id === last) || (last && L.find((o) => picOf(o.id) === picOf(last))), d = L.find((o) => picOf(o.id) === picOf(dailyAt || ''));
  return [q && { id: 'last', name: q.name, long: `Skate on: ${q.name}`, go: q.id, pic: picOf(q.id) }, { id: 'daily', name: 'Daily', long: d ? `Today's challenge: ${d.name}` : "Today's challenge", go: 'daily', pic: d ? picOf(d.id) : '' }, { id: 'story', name: 'Story', long: 'Story: Loose Ends', go: 'story', pic: '' }].filter(Boolean);
}

const img = (id, lazy = true) => `<img src="${esc(picURL(id))}" alt="" decoding="async"${lazy ? ' loading="lazy"' : ''} width="480" height="300">`;
export const cardHTML = (q, text = (s) => s) => `<button class="spot pic${q.group === 'real' ? '' : ' wide'}${q.been ? ' been' : ''}" data-${q.attr}="${esc(q.id)}"><span class="im">${img(q.id)}${q.stamp ? '<em class="stp">Stamped</em>' : ''}</span><span class="tx"><h3>${esc(q.name)}</h3>${q.group === 'real' ? '' : `<small>${esc(q.kind)}</small>`}<p>${esc(text(q.sub))}</p>${q.best ? `<p class="hb">Best ${fmt(q.best)}</p>` : ''}</span></button>`;
export const heroHTML = (q, known) => `<button class="hero" type="button" data-${q.attr}="${esc(q.id)}">${img(q.id, false)}<span class="tx"><small>${known ? 'Skate on' : 'Start here'}</small><b>${esc(q.name)}</b><span>${esc(q.group === 'real' ? q.sub : q.kind)}${q.best ? ` · best ${fmt(q.best)}` : ''}</span></span><i class="btn go">Drop in</i></button>`;
export const nextHTML = (L) => `<div class="try">${L.map((q) => `<button class="spot pic" type="button" data-${q.attr}="${esc(q.id)}"><span class="im">${img(q.id)}</span><span class="tx"><small>${q.been ? 'Beat your best' : 'New to you'}</small><h3>${esc(q.name)}</h3></span></button>`).join('')}</div>`;
export const chipsHTML = (L, on) => CHIPS.map(([id, name]) => { const n = L.filter((q) => id === 'all' || (id === 'new' ? !q.been : q.group === id)).length; return n ? `<button type="button" data-only="${id}" aria-pressed="${id === on}">${name} <span>${n}</span></button>` : ''; }).join('');
export const listHTML = (L, text, credit) => GROUPS.map(([g, name]) => `<div class="sec" data-g="${g}">${name}</div><div class="cts${g === 'real' ? ' real' : ''}" data-g="${g}">${L.filter((q) => q.group === g).map((q) => cardHTML(q, text)).join('')}</div>${g === 'real' ? `<p class="cred" data-g="${g}">${credit}</p>` : ''}`).join('');

const CSS = `
.appmode #map{display:flex;flex-direction:column}.appmode #map.hide{display:none}
.appmode #panel{position:static;flex:1;min-height:0;width:auto!important;max-height:none!important;margin:0;border:0;border-radius:0;background:linear-gradient(rgba(9,12,32,.5),rgba(9,12,32,.82));backdrop-filter:none;-webkit-backdrop-filter:none;display:grid;grid-template-columns:minmax(0,1fr);align-content:start;grid-auto-rows:max-content;gap:12px;padding:calc(12px + var(--sat)) calc(14px + var(--sar)) 16px calc(14px + var(--sal));scrollbar-width:none;overscroll-behavior:contain}
.appmode #panel::-webkit-scrollbar{display:none}.appmode #panel>.off,.appmode #gStatus{display:none!important}
#homeTabs{flex:none;pointer-events:auto;display:flex;background:#0b0e24;border-top:1px solid var(--line);padding:4px calc(6px + var(--sar)) calc(4px + var(--sab)) calc(6px + var(--sal))}
#homeTabs button{flex:1;display:grid;justify-items:center;gap:1px;border:0;background:none;color:var(--dim);font:700 12px Manrope;padding:5px 0;min-height:52px;border-radius:12px;align-content:center}#homeTabs svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}#homeTabs [aria-selected=true]{color:var(--lime);background:rgba(200,255,46,.1)}
#homeTop{display:flex;align-items:center;gap:14px}.appmode #brand{position:static;padding:0;background:none;border:0;backdrop-filter:none;-webkit-backdrop-filter:none;flex:none}.appmode #brand h1{font-size:26px;line-height:1.2}.appmode #brand p{display:none!important}.appmode #lvlChip{margin:0 0 0 auto;max-width:190px;min-height:40px}
.hero{position:relative;display:block;width:100%;padding:0;border:0;border-radius:18px;overflow:hidden;text-align:left;color:#fff;background:#232a4d;aspect-ratio:16/10;box-shadow:0 10px 30px rgba(0,0,0,.35)}.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(6,8,22,0) 38%,rgba(6,8,22,.86))}
.hero .tx{position:absolute;z-index:1;left:16px;right:132px;bottom:14px;display:block}.hero small{display:block;color:var(--lime);font-weight:700;font-size:13px}.hero b{display:block;font:700 25px/1.12 "Chakra Petch",sans-serif;margin:1px 0 2px;text-wrap-style:balance}.hero .tx span{font-size:13.5px;line-height:1.35;display:block;opacity:.9}.hero .btn{position:absolute;z-index:1;right:14px;bottom:14px;display:grid;place-items:center;font-style:normal;padding:0 18px}
.try{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
#panel .spot.pic{padding:0;display:flex;flex-direction:column;gap:0;overflow:hidden;align-content:normal;min-height:0;border-radius:14px;background:rgba(24,29,62,.95)}
.pic .im{display:block;position:relative;width:100%;padding-top:62.5%;background:#232a4d;flex:none}.pic .im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.pic .tx{display:block;padding:8px 9px 10px;min-width:0}
#panel .spot.pic h3{font-size:15px;line-height:1.2;white-space:normal;overflow:visible;text-wrap-style:balance}#panel .spot.pic p{font-size:12.5px;line-height:1.4;white-space:normal;overflow:visible;margin:2px 0 0}#panel .spot.pic .hb{color:var(--lime);font-weight:700}.pic small{display:block;color:#ffbf8a;font-weight:700;font-size:12px}
.pic .stp{position:absolute;right:7px;top:7px;font:700 11px Manrope;font-style:normal;padding:3px 8px;border-radius:999px;background:var(--lime);color:#14160a}
#specialList .cts{grid-auto-rows:auto;gap:10px}#specialList .cts.real{grid-template-columns:repeat(auto-fill,minmax(min(168px,44%),1fr))}#specialList .cts:not(.real){grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}#panel .spot.pic.wide{flex-direction:row}.wide .im{width:39%;padding-top:0;min-height:104px}.wide .tx{flex:1}
#homeChips{position:sticky;top:calc(-12px - var(--sat));z-index:3;display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;margin:calc(-12px - var(--sat)) calc(-14px - var(--sar)) -4px calc(-14px - var(--sal));padding:calc(12px + var(--sat)) calc(14px + var(--sar)) 10px calc(14px + var(--sal));background:#0d1130}#homeChips::-webkit-scrollbar{display:none}
#homeChips button{flex:none;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:var(--ink);font:700 13.5px Manrope}#homeChips span{opacity:.6;font-weight:600;margin-left:3px}#homeChips [aria-pressed=true]{background:var(--lime);border-color:transparent;color:#14160a}
#specialList[data-only=real]>:not([data-g=real]),#specialList[data-only=skate]>:not([data-g=skate]),#specialList[data-only=fun]>:not([data-g=fun]),#specialList[data-only=new] .been,#specialList[data-only=new] .none{display:none}
.cred{margin:0;font-size:11.5px;line-height:1.45;opacity:.65}
.appmode .daily{position:relative;border-color:var(--line);background:rgba(24,29,62,.95);overflow:hidden;display:flex;flex-direction:column}.appmode .daily>.row,.appmode .daily>.btn{margin-top:auto}.appmode .daily h2,.appmode .daily .meta,.appmode .daily .goals,.appmode .daily .rvh{position:relative}
.daily.has{padding-top:84px}.daily .ban{position:absolute;left:0;top:0;width:100%;height:124px;object-fit:cover;-webkit-mask-image:linear-gradient(#000 40%,transparent);mask-image:linear-gradient(#000 40%,transparent)}.daily.has h2{text-shadow:0 2px 10px rgba(0,0,0,.75)}
#homeTools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0!important}#homeTools .btn{padding:0 8px}.appmode #panel #saver,.appmode #panel #appUpd{margin:0;justify-content:space-between;flex-wrap:nowrap}.appmode #panel #appUpd:has(.go){order:-1}.appmode #panel #homeTop{order:-2}#builtList:empty{display:none}.appmode #panel .st-start{margin:0;background:linear-gradient(135deg,rgba(255,154,77,.28),rgba(200,255,46,.12)),#1b2047}#homeFoot{margin:0;font-size:11.5px;opacity:.6;text-align:center}
@media (min-width:600px){.appmode #panel[data-tab=play],.appmode #panel[data-tab=challenges]{grid-template-columns:1fr 1fr}#panel[data-tab] #homeTop,#panel[data-tab] #homeFoot,#panel[data-tab] #recapCard,#panel[data-tab] #highOffer{grid-column:1/-1}#homeTools{align-content:start}#panel[data-tab] #hero{grid-row:span 2}}
@media (max-height:520px){.appmode .st-start small{grid-column:1/-1}.appmode .st-start .btn{grid-row:2/4}.appmode .st-start span{display:block;overflow:visible}.hero{aspect-ratio:16/9}}
@media (orientation:landscape) and (max-height:560px){.appmode #map{flex-direction:row-reverse}#homeTabs{flex-direction:column;justify-content:center;gap:6px;border-top:0;border-right:1px solid var(--line);padding:calc(6px + var(--sat)) 6px calc(6px + var(--sab)) calc(6px + var(--sal))}#homeTabs button{flex:none;width:82px;min-height:62px}.appmode #panel{padding-left:14px;padding-bottom:calc(14px + var(--sab))}#homeChips{margin-left:-14px;padding-left:14px}}
@media (min-width:1000px) and (min-height:561px){.appmode #panel{padding-left:max(24px,calc(50vw - 560px));padding-right:max(24px,calc(50vw - 560px))}.appmode #panel[data-tab=challenges]{grid-template-columns:1fr 1fr 1fr}}
@media (max-width:359px){#specialList .cts.real{grid-template-columns:minmax(0,1fr)}#panel .cts.real .spot.pic{flex-direction:row}.cts.real .im{width:39%;padding-top:0;min-height:84px}.hero .tx{right:16px;bottom:66px}.hero{aspect-ratio:4/3}.hero .btn{left:14px}}
`;

export class Home {
  /** @param {{ sound?: () => void }} [d] */
  constructor(doc, d = {}) {
    this.doc = doc; this.d = d; this.tab = 'play'; this.only = 'all'; this.at = {}; this.items = [];
    const $ = (id) => doc.getElementById(id), make = (tag, id) => Object.assign(doc.createElement(tag), { id }); this.$ = $;
    doc.head.append(Object.assign(make('style', 'homeCSS'), { textContent: CSS }));
    const P = $('panel'), tools = $('mHelp').parentElement, top = make('div', 'homeTop'); tools.id = 'homeTools'; top.append($('brand'), $('lvlChip'));
    const own = { homeTop: top, hero: make('div', 'hero'), stMenu: make('div', 'stMenu'), saver: Object.assign(make('div', 'saver'), { className: 'appupd hide' }), homeFoot: make('p', 'homeFoot'), homeChips: make('div', 'homeChips') };
    for (const [room, ids] of Object.entries(ROOMS)) for (const id of ids) { const e = own[id] || $(id); e.dataset.room = room; P.append(e); }
    for (const e of P.children) if (!e.dataset.room) e.classList.add('off');
    const bar = this.bar = make('nav', 'homeTabs'); bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Rooms');
    bar.innerHTML = TABS.map((t) => `<button type="button" role="tab" data-tab="${t.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${t.d}"/></svg>${t.name}</button>`).join(''); P.after(bar);
    bar.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) this.go(b.dataset.tab, true); };
    own.homeChips.onclick = (e) => { const b = e.target.closest('[data-only]'); if (b) this.show(b.dataset.only); };
    this.go('play');
  }
  /** To that room, where you left it; tapping the one you are in goes back up */
  go(tab, tapped = false) {
    const P = this.$('panel'); if (!ROOMS[tab]) return; if (tapped && tab === this.tab) { P.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    this.at[this.tab] = P.scrollTop; this.tab = P.dataset.tab = tab;
    for (const e of P.children) e.classList.toggle('off', e.dataset.room !== tab); for (const b of this.bar.children) b.setAttribute('aria-selected', b.dataset.tab === tab);
    P.scrollTop = this.at[tab] || 0;
  }
  /** The room beside this one: 1 to the right, -1 to the left (a gamepad's bumpers) */
  step(n) { const i = TABS.findIndex((t) => t.id === this.tab) + n; if (TABS[i]) this.go(TABS[i].id); }
  /** One step back: true if there was one (Parks, Challenges: to Play) */
  back() { if (this.tab === 'play') return false; this.go('play'); return true; }
  show(only) { this.only = only; const L = this.$('specialList'), P = this.$('panel'); L.dataset.only = only; for (const b of this.$('homeChips').children) { const on = b.dataset.only === only; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } for (const g of L.querySelectorAll('.cts')) { const none = !g.querySelector('.spot:not(.been)'); for (const e of L.querySelectorAll(`[data-g="${g.dataset.g}"]`)) e.classList.toggle('none', none); } P.scrollTop = 0; }
  /** @param {object} d  what shelf() takes, and: last (the id of the place skated last), day, text (a blurb in the words for your hands), credit, next: { circuitCard: 'harbor-plaza', … }, foot */
  draw(d) {
    const { $ } = this, L = this.items = shelf(d), last = lastOf(d.last, L), has = new Set(L.map((q) => picOf(q.id)));
    try { const t = JSON.stringify(quickList(L, d.last, (d.next || {}).dailyCard)); if (t !== this.quick) { window.KicklineApp?.goes?.(t); this.quick = t; } } catch { /* an older app */ }
    if (this.only === 'new' && !L.some((q) => !q.been)) this.only = 'all';
    $('hero').innerHTML = heroHTML(last, !!d.last) + nextHTML(tryNext(L, last.id, d.day)); $('homeFoot').textContent = d.foot || '';
    $('homeChips').innerHTML = chipsHTML(L, this.only); $('specialList').innerHTML = listHTML(L, d.text, d.credit); const top = $('panel').scrollTop; this.show(this.only); $('panel').scrollTop = top;
    for (const [card, id] of Object.entries(d.next || {})) { const e = $(card), ok = !!id && has.has(picOf(id)); e.classList.toggle('has', ok); if (ok) e.insertAdjacentHTML('afterbegin', img(id).replace('<img', '<img class="ban"')); }
  }
}
