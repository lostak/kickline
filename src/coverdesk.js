// The magazine's desk: what stands between the game and your covers. Opens the room (coverroom.js) on a replay, takes the page that is made there, keeps it
// (coverbox.js), and sees to the month's card on the first page, the shelf, and the word that a line had a cover in it. Fetched after the start; main.js
// gives it the ways into the game. tests/browser/cover.smoke.mjs.
import { COVER, briefOf, momentsOf } from './covers.js';
import { CoverBox, frontOf } from './coverbox.js';
import { wholeTape } from './tape.js';

const CSS = `#coverCard .cvTop{float:right;width:84px;border-radius:6px;margin:0 0 8px 12px;box-shadow:0 4px 14px rgba(0,0,0,.45)}#coverCard .row{clear:both}#cvShelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:14px}#cvShelf figure{margin:0;display:grid;gap:6px;align-content:start}#cvShelf figure>button{padding:0;border:0;background:none}#cvShelf img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;display:block}#cvShelf figcaption{display:grid;gap:3px}#cvShelf figcaption b{font:700 14px/1.25 Manrope,system-ui,sans-serif;overflow-wrap:anywhere}#cvShelf small{font-size:12.5px;color:var(--dim)}#cvShelf .btn{min-height:44px}`;
const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** h: { g, scene, level(), replays, sheet, takes, toast, open(id), closeAll(), stop(), me(), last(), goTo(hash), offer(), save(what, name), front(month): it went on the front, done(): the newest month you were on it, as 202701 } */
export function coverDesk(h) {
  const box = new CoverBox(); let room = null, list = [], urls = [], big = null, said = -1e9; document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const nameOf = () => { const L = h.level(); return (L.spot && L.spot.name) || L.name || 'Kickline'; };
  const D = {
    get on() { return !!room && room.on; }, get room() { return room; }, close() { if (room) room.close(); }, draw() {}, ended() {}, layout() { if (room) room.layout(); },
    /** The replay that is open, on the trick the month asks for. Returns what plays it, or null */
    async edit(clip) {
      const M = await import('./coverroom.js'); if (h.g.replay !== clip) return null; const old = h.takes.list.find((t) => t.frames === clip.f), frames = old ? clip.f : wholeTape(h.replays.f, clip.f.at(-1).t), moments = momentsOf(frames, old ? old.sheet.c : h.sheet.c); if (!moments.length) { h.toast('Land a trick first: then there is something to put on it'); return null; }
      room = room || new M.CoverRoom({ root: $('hud'), scene: h.scene, world: () => h.level().world, sun: () => (h.scene.dark || !h.scene.sky ? null : h.scene.sky.material.uniforms.sunDir.value), brief: () => briefOf(), stop: h.stop, took: (p) => D.took(p), say: h.toast,
        who: () => { const L = h.level(); return { who: h.me(), park: nameOf(), city: L.key === 'city' ? 'Kickline City' : (L.spot && L.spot.city) || '', no: list.length + 1, credit: L.geo && L.key !== 'city' ? $('attrib').textContent.split(' · Terrain')[0].trim() : '' }; } }); return room.open(frames, moments);
    },
    took({ canvas, moment, grade }) {
      canvas.toBlob(async (blob) => {
        if (!blob) return h.toast('The picture didn\'t work out. Try once more', 'bad'); const now = new Date(), month = briefOf(now).key; if (grade.cover) h.front(month); D.show({ blob, name: moment.name });
        await box.put({ when: +now, month, name: moment.name, park: nameOf(), sum: grade.sum, cover: grade.cover, blob }); D.card();
      }, 'image/jpeg', 0.93);
    },
    show(c) { if (big) URL.revokeObjectURL(big); big = URL.createObjectURL(c.blob); $('photoImg').src = big; $('photoImg').alt = `Magazine cover: ${c.name}`; $('photo').querySelector('h2').textContent = 'Your cover'; h.open('photo'); h.save(c.blob, `Cover ${c.name}`); },
    /** The month's card on the first page, and the shelf behind it */
    async card() {
      const b = briefOf(); list = await box.all(); const top = frontOf(list, b.key); for (const u of urls) URL.revokeObjectURL(u); urls = list.map((c) => URL.createObjectURL(c.blob));
      $('coverCard').innerHTML = `<h2>Cover of the month</h2>${top ? `<img class="cvTop" src="${urls[list.indexOf(top)]}" alt="Your cover of ${esc(b.name)}: ${esc(top.name)}">` : ''}<div class="meta"><b>${esc(b.name)}:</b> ${top ? `you are on it with a ${esc(top.name)}, ${top.sum.toFixed(1)} of 10. A better one takes its place.` : `${esc(b.ask)}. ${esc(b.how)}. Then open the replay and choose Cover.`}</div><div class="row"><button class="btn go" type="button" data-cover="go">${top ? 'Skate for a better one' : 'Skate for it'}</button>${list.length ? `<button class="btn" type="button" data-cover="all">Your covers · ${list.length}</button>` : ''}</div>`;
      if (!$('covers')) return; $('cvMonth').textContent = `${b.name}: ${b.ask.toLowerCase()}. ${b.how}.`; $('cvShelf').innerHTML = list.map((c, i) => `<figure><button type="button" data-cover="${i}"><img src="${urls[i]}" alt="Cover: ${esc(c.name)}"></button><figcaption><b>${esc(c.name)}</b><small>${esc(c.park)} · ${c.sum.toFixed(1)}${c.cover ? ' · Cover' : ''}</small><button type="button" class="btn" data-drop="${c.id}">Remove</button></figcaption></figure>`).join('') || '<p class="meta">None yet. Land a trick, open the replay and choose Cover.</p>';
    },
    /** A line was landed that began at t: did it have the trick this month is about, and you are not on the cover yet? Says so, now and then */
    landed(from) {
      const now = new Date(), t = h.g.time; if (h.done() >= now.getFullYear() * 100 + now.getMonth() + 1 || t - said < 150) return; const b = briefOf(now), f = h.replays.f.filter((q) => q.t >= from - 1.5 && q.t <= t);
      if (f.length > 1 && momentsOf(f, h.sheet.c).some((q) => b.ok(q) && q.points >= COVER.hint)) { said = t; h.offer(); }
    },
  };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-cover],[data-drop]'); if (!b) return; if (b.dataset.drop) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; return; } await box.drop(+b.dataset.drop); return D.card(); }
    const w = b.dataset.cover; if (w === 'all') return h.open('covers'); if (w === 'go') { h.closeAll(); return h.goTo(h.last()); } D.show(list[+w]);
  });
  return D;
}
