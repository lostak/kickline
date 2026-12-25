// Story mode's screen furniture: the objective card, radio lines, dialogue, the pointer, result cards and the
// city map. Built only when the app starts story mode, so the web page carries none of it.

const CSS = `
.st{display:none}body.story .st{display:block}
body:not(.story) #tCity{display:none!important}#tCity{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14'/%3E%3C/svg%3E")}
body.story #hCenter,body.story #tMark,body.story #hNotes{display:none!important}
#stTop{position:absolute;left:50%;top:calc(14px + var(--sat));transform:translateX(-50%);width:min(340px,44vw);display:none;flex-direction:column;gap:8px;pointer-events:none}
body.story #stTop{display:flex}
#stCard{pointer-events:auto;cursor:pointer;text-align:left;padding:9px 13px;color:var(--ink);width:100%;display:block}
#stCard small{display:flex;justify-content:space-between;gap:8px;font:700 12px Manrope;color:var(--lime)}#stCard small span{color:var(--dim);white-space:nowrap;font-variant-numeric:tabular-nums}
#stCard b{display:block;font:700 16px/1.25 "Chakra Petch",sans-serif;margin-top:2px}
#stCard p{margin:3px 0 0;font-size:12.5px;line-height:1.35;color:var(--dim)}
#stCard .chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}#stCard .chips i{font:700 11.5px Manrope;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.1)}#stCard .chips i.ok{background:var(--lime);color:#14160a}
#stCard .tb{height:5px;border-radius:5px;background:rgba(255,255,255,.15);margin-top:7px;overflow:hidden}#stCard .tb i{display:block;height:100%;background:var(--lime);transform-origin:0 50%}#stCard .tb.low i{background:var(--hot)}
#stCard.flash{animation:stf .5s}@keyframes stf{0%{box-shadow:0 0 0 0 rgba(200,255,46,.8)}100%{box-shadow:0 0 0 14px rgba(200,255,46,0)}}
#stRadio{padding:8px 12px;font-size:14px;line-height:1.35;border-left:3px solid var(--c,#fff)!important;transition:opacity .25s}#stRadio b{color:var(--c,#fff);margin-right:6px}#stRadio.off{opacity:0}
#stTalk{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(96px + var(--sab));pointer-events:auto;padding:0 20px;min-height:48px;border-radius:999px;border:0;background:var(--lime);color:#14160a;font:700 16px "Chakra Petch",sans-serif;white-space:nowrap;box-shadow:0 8px 26px rgba(0,0,0,.4)}
body.touch #stTalk{bottom:calc(236px + var(--sab))}
@media(max-width:700px) and (orientation:portrait){body.story #unlock{bottom:calc(296px + var(--sab))}}
#stPtr{position:absolute;left:0;top:0;display:flex;align-items:center;gap:5px;padding:3px 9px 3px 6px;border-radius:999px;background:rgba(10,12,30,.72);border:1px solid rgba(200,255,46,.6);font:700 12px Manrope;color:var(--lime);font-variant-numeric:tabular-nums;white-space:nowrap}#stPtr svg{display:block}
#stBox{position:fixed;left:50%;bottom:calc(14px + var(--sab));transform:translateX(-50%);width:min(640px,calc(100vw - 24px - var(--sal) - var(--sar)));padding:16px 18px 14px;z-index:12;pointer-events:auto;cursor:pointer;border-top:3px solid var(--c,#fff)!important;background:rgba(14,16,36,.88)}
#stBox h3{font-size:19px;color:var(--c)}#stBox h3 small{font:600 12.5px Manrope;color:var(--dim);margin-left:8px}
#stBox p{margin:7px 0 12px;font-size:17px;line-height:1.45;min-height:4.35em}
.st-row{display:flex;justify-content:space-between;align-items:center;gap:10px}#stBox .btn{min-height:44px}
#stFade{position:fixed;inset:0;background:#07080f;pointer-events:none;z-index:14;opacity:0}
#stCount{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);font:700 110px/1 "Chakra Petch",sans-serif;color:var(--lime);text-shadow:0 4px 30px rgba(0,0,0,.6)}
#stCine{position:fixed;inset:0;z-index:13;pointer-events:auto;cursor:pointer}#stCine::before,#stCine::after{content:"";position:absolute;left:0;right:0;height:calc(6vh + var(--sat));background:#05060c}#stCine::before{top:0}#stCine::after{bottom:0;height:calc(6vh + var(--sab))}
#stCine p{position:absolute;left:50%;bottom:calc(6vh + 28px + var(--sab));transform:translateX(-50%);width:min(620px,86vw);text-align:center;margin:0;font:600 clamp(19px,2.6vw,25px)/1.4 Manrope;text-shadow:0 2px 14px #000,0 0 3px #000}
#stCine h2{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);text-align:center;width:90vw;font-size:clamp(44px,9vw,84px);text-shadow:0 4px 30px rgba(0,0,0,.65)}#stCine h2 small{display:block;font:700 clamp(16px,2.2vw,20px) Manrope;color:var(--lime);margin-bottom:8px}
#stCine.wet{background:rgba(38,50,74,.5)}
#stCine button{position:absolute;right:calc(14px + var(--sar));top:calc(6vh + 12px + var(--sat));z-index:1}
#stWin{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);text-align:center;width:min(90vw,520px);text-shadow:0 2px 16px rgba(0,0,0,.8);transition:opacity .4s}#stWin.off{opacity:0}
#stWin b{display:block;font:700 clamp(28px,6vw,46px)/1.05 "Chakra Petch",sans-serif;color:var(--lime)}#stWin span{font-weight:700;font-size:15px}
body.talking #touch,body.talking #tools,body.talking #hud .tl,body.talking #hud .tr,body.talking #stTop,body.talking #combo,body.talking #stPtr,body.talking #stTalk,body.talking #meters,body.talking #feed,body.talking #unlock,body.talking #toast{visibility:hidden}
@media(max-width:700px) and (orientation:portrait){#stTop{left:calc(8px + var(--sal));transform:none;top:calc(84px + var(--sat));width:calc(100vw - 84px - var(--sal) - var(--sar))}}
@media(orientation:landscape) and (max-height:500px){#stTop{width:min(300px,34vw)}#stCard p{display:none}#stBox{padding:12px 16px 10px}#stBox p{min-height:2.9em;margin:4px 0 8px;font-size:16px}body.touch #stTalk{bottom:calc(18px + var(--sab))}#stCount{font-size:84px}}
.st-card h2{margin-bottom:4px}.st-card .sub{color:var(--dim);margin:0 0 14px}.st-card .time{font:700 46px/1 "Chakra Petch",sans-serif;color:var(--lime);font-variant-numeric:tabular-nums}
.medal{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;font:700 12px Manrope;background:rgba(255,255,255,.1);color:var(--dim)}.medal.gold{background:#ffcc33;color:#2a1d00}.medal.silver{background:#d9e3ea;color:#1c242b}.medal.bronze{background:#d08a55;color:#2b1506}
.st-medals{display:flex;gap:14px;margin:14px 0 2px;flex-wrap:wrap}.st-medals span{display:flex;align-items:center;gap:7px;font-variant-numeric:tabular-nums}
#stMap .glass{width:min(980px,100%);padding:16px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px;height:min(680px,calc(100vh - 32px - var(--sat) - var(--sab)));max-height:none;overflow:hidden}
#stMap canvas{width:100%;aspect-ratio:1;display:block;border-radius:12px;touch-action:manipulation;cursor:pointer;max-height:100%;object-fit:contain}
#stSide{overflow:auto;display:flex;flex-direction:column;gap:8px;scrollbar-width:thin}#stSide h2{font-size:22px;margin:0}#stSide .sum{color:var(--dim);font-size:13.5px;margin:0}#stSide .note{color:#ffbf8a}
.st-pb{height:6px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden;flex:none}.st-pb i{display:block;height:100%;background:var(--lime)}
.st-it{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;height:56px;padding:0 10px 0 12px;border-radius:12px;background:rgba(255,255,255,.05);flex:none}.st-it.main{background:rgba(200,255,46,.1)}
.st-it b,.st-it span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.st-it b{font:700 15px "Chakra Petch",sans-serif}.st-it span{font-size:12.5px;color:var(--dim)}.st-it .btn{min-height:44px;padding:0 14px;font-size:14px}.st-it .dot{width:14px;height:14px;border-radius:50%}
@media(max-width:760px) and (orientation:portrait){#stMap .glass{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr);height:calc(100vh - 32px - var(--sat) - var(--sab));padding:12px;gap:10px}}
@media(orientation:landscape) and (max-height:500px){#stMap{padding:calc(6px + var(--sat)) calc(8px + var(--sar)) calc(6px + var(--sab)) calc(8px + var(--sal))}#stMap .glass{grid-template-columns:auto minmax(0,1fr);grid-template-rows:minmax(0,1fr);height:100%;padding:10px}#stMap canvas{height:100%;width:auto;max-width:44vw}}
.st-start{display:block;width:100%;text-align:left;padding:15px 16px;border-radius:14px;border:1px solid rgba(255,154,77,.55);background:linear-gradient(135deg,rgba(255,154,77,.28),rgba(200,255,46,.12));margin:0 0 4px}.st-start small{color:#ffbf8a;font-weight:700}.st-start b{display:block;font:700 23px/1.1 "Chakra Petch",sans-serif;margin:2px 0 4px}.st-start span{font-size:13.5px;color:var(--ink);opacity:.85;display:block;line-height:1.4}.st-start .btn{display:inline-flex;align-items:center;margin-top:10px}
@media(max-height:520px){.st-start{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;padding:10px 12px}.st-start>*{grid-column:1}.st-start .btn{grid-column:2;grid-row:1/4;align-self:center;margin:0;padding:0 14px}.st-start b{font-size:19px}.st-start span{font-size:12.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}}
@media(prefers-reduced-motion:reduce){#stCard.flash{animation:none}}
`;
export const el = (id) => document.getElementById(id);
export function addStyles() { const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css); }
export function buildUI() {
  if (el('stTop')) return;
  el('hud').insertAdjacentHTML('beforeend', `
    <div id="stTop"><button id="stCard" class="glass" type="button" aria-live="polite" title="Open the city map"></button><div id="stRadio" class="glass off" role="status" aria-live="polite"></div></div>
    <div id="stPtr" class="st hide" aria-hidden="true"><svg viewBox="0 0 12 12" width="13" height="13"><path d="M2 1.5 11 6 2 10.5 4.6 6z" fill="currentColor"/></svg><span></span></div>
    <button id="stTalk" class="st hide" type="button"></button>
    <div id="stCount" class="st hide" aria-live="assertive"></div><div id="stWin" class="st off" role="status" aria-live="polite"></div>`);
  el('tMark').insertAdjacentHTML('beforebegin', '<button id="tCity" class="st" type="button" title="City map: people, side jobs, spots">Map</button>');
  document.body.insertAdjacentHTML('beforeend', `
    <div id="stBox" class="glass hide" role="dialog" aria-label="Conversation"><h3></h3><p aria-live="polite"></p><div class="st-row"><button class="btn" id="stSkip" type="button">Skip</button><button class="btn go" id="stNext" type="button">Next</button></div></div>
    <div id="stCine" class="hide"><h2></h2><p aria-live="polite"></p><button class="btn" id="stCineSkip" type="button">Skip</button></div>
    <div id="stFade"></div>
    <div class="modal hide" id="stResult"><div class="glass st-card"><div id="stResBody"></div><div class="row" id="stResBtns"></div></div></div>
    <div class="modal hide" id="stMap"><div class="glass"><canvas id="stMapC" width="960" height="960" aria-label="Map of Kickline City"></canvas><div id="stSide"></div></div></div>`);
}

// the city from above: streets, blocks, spots, people. Drawn once per opening.
// half: how far the town goes from its middle; water: z of the shore, where it has one
export function drawMap(cv, { town, half, water, places, people, me, target, found, stickers, streets, been, rivers = [], pockets = [] }) {
  // `u`: one screen pixel, in the picture's own: the words are the same size on a small phone and a big one
  const g = cv.getContext('2d'), S = cv.width, u = S / Math.max(200, cv.clientWidth ? Math.min(cv.clientWidth, cv.clientHeight) : S), k = S / (half * 2), X = (x) => (x + half) * k, line = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.x), X(p.z)) : g.moveTo(X(p.x), X(p.z)))); g.stroke(); };
  g.fillStyle = '#171a38'; g.fillRect(0, 0, S, S); if (water) { g.fillStyle = '#1d4a6b'; g.fillRect(0, X(water), S, S); } g.lineCap = 'butt'; g.lineJoin = 'round';
  // (a river of concrete: its banks, and its floor)
  for (const [f, c] of [[1, '#2b3f58'], [0.45, '#3d5a78']]) for (const w of rivers) { g.strokeStyle = c; g.lineWidth = w.hw * 2 * f * k; line(w.pts); }
  g.strokeStyle = '#3a3f6b'; for (const r of town.roads) { g.lineWidth = r.hw * 2 * k + 3; line(r.pts); }
  g.fillStyle = '#262a52'; for (const b of town.buildings) g.fillRect(X(b.x - b.sx / 2), X(b.z - b.sz / 2), b.sx * k, b.sz * k);
  // where you haven't been lies in the dark, soft at the edges: a pixel a square, drawn big
  if (been) {
    const N = been.n, f = document.createElement('canvas'); f.width = f.height = N; const c = f.getContext('2d'); c.fillStyle = 'rgba(7,8,20,.74)';
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!been.cell(i, j)) c.fillRect(i, j, 1, 1);
    g.imageSmoothingEnabled = true; g.drawImage(f, 0, 0, S, S);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${8.5 * u}px Manrope, sans-serif`; g.fillStyle = '#8f94c4';
  for (const n of streets) { g.save(); g.translate(X(n.x), X(n.z)); if (n.up) g.rotate(-Math.PI / 2); g.fillText(n.name, 0, 1); g.restore(); }
  for (const p of places) {
    const [x0, x1, z0, z1] = p.bounds; g.fillStyle = p.seen ? 'rgba(200,255,46,.2)' : 'rgba(255,255,255,.06)'; g.strokeStyle = p.seen ? '#c8ff2e' : '#565b8c'; g.lineWidth = 2;
    g.beginPath(); g.rect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); g.fill(); g.stroke();
  }
  g.font = `700 ${10.5 * u}px "Chakra Petch", sans-serif`;
  for (const p of places) {
    const [x0, x1, z0, z1] = p.bounds, t = p.seen ? p.name : '?', w = g.measureText(t).width / 2 + 4 * u, x = Math.max(w + 4, Math.min(S - w - 4, X((x0 + x1) / 2))), y = X((z0 + z1) / 2);
    g.fillStyle = 'rgba(12,14,32,.82)'; g.beginPath(); g.roundRect(x - w, y - 8 * u, w * 2, 16 * u, 5 * u); g.fill(); g.fillStyle = p.seen ? '#f3f1ec' : '#9aa0cc'; g.fillText(t, x, y + 1);
  }
  // the street spots: a dot once you have found one, a star when it is yours, a small question until then
  g.font = `700 ${8.5 * u}px "Chakra Petch", sans-serif`;
  for (const p of pockets) { const [x0, x1, z0, z1] = p.bounds, t = p.own ? '★' : p.found ? '•' : '?'; g.fillStyle = p.found ? 'rgba(255,154,77,.3)' : 'rgba(255,255,255,.07)'; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); g.fillStyle = p.found ? '#ffb27a' : '#aeb4dd'; g.fillText(t, X((x0 + x1) / 2), X((z0 + z1) / 2) + 1); }
  g.fillStyle = '#ff9a4d'; for (const i of found) { const [x, z] = stickers[i]; g.beginPath(); g.arc(X(x), X(z), 2.5 * u, 0, 7); g.fill(); }
  for (const p of people) {
    g.fillStyle = p.color; g.strokeStyle = p.mark ? '#fff' : 'rgba(0,0,0,.5)'; g.lineWidth = (p.mark ? 2 : 1) * u; g.beginPath(); g.arc(X(p.x), X(p.z), 8 * u, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#10122a'; g.font = `700 ${10 * u}px "Chakra Petch", sans-serif`; g.fillText(p.name[0], X(p.x), X(p.z) + 1);
  }
  if (target) { g.strokeStyle = '#c8ff2e'; g.lineWidth = 2 * u; g.beginPath(); g.arc(X(target.x), X(target.z), 12 * u, 0, 7); g.stroke(); }
  g.save(); g.translate(X(me.x), X(me.z)); g.rotate(-me.yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#10122a'; g.lineWidth = 2; g.scale(u, u);
  g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
}
