// The page where you choose your own keys (keymap.js): each key on a cap beside what it does. Click one, press another, and
// the two change places. Keys you hold down light up, all at once if your keyboard sends them all. Fetched when it is
// opened. tests/browser/keymap.smoke.mjs.
import { takenBy } from './takenkeys.js';
import { ACTIONS, MIRROR, MAY, choose, realKey, gameKey, mirrored, nameOf, doesWhat } from './keymap.js';

const CSS = `#keyRoom .glass{width:min(760px,94vw)}#keyRoom h3{margin:14px 0 6px;font-size:14px;color:var(--lime)}#krList{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}#krList button{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:46px;padding:5px 8px 5px 12px;border-radius:12px;border:1px solid var(--line,#ffffff26);background:rgba(255,255,255,.05);color:#fff;font:600 14px Manrope}#krList button>*{pointer-events:none}#krList kbd{min-width:34px;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.12);font:700 14px Manrope;text-align:center}#krList .ask{border-color:var(--lime)}#krList .ask kbd{color:var(--lime)}#krList .down kbd{background:var(--lime);color:#10130a}#krList .own kbd{border-color:var(--lime)}#krList h3{grid-column:1/-1;margin:8px 0 0}#krSay{min-height:42px;margin:10px 0 0;font-size:14px;line-height:1.45}#krSay.no{color:#ff9d8a}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); for (const k of kids) e.append(k); return e; };

/** Why a key can't be had, '' when it can */
export function refused(real) {
  if (/^Arrow/.test(real)) return 'The arrows always steer'; if (/^Digit[1-6]$/.test(real)) return '1 to 6 are your quick reactions'; if (/^(Escape|Enter|NumpadEnter|Page\w+|Home|End|Delete|Insert)$/.test(real)) return 'That one is for menus'; if (MAY.test(real)) return '';
  const name = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: 'Win', MetaRight: 'Win', CapsLock: 'Caps Lock', NumLock: 'Num Lock', ScrollLock: 'Scroll Lock', PrintScreen: 'PrtSc', Slash: '/', Quote: "'", Backquote: '`' }[real] || real, why = takenBy(name);
  return why ? `Your computer uses ${name} itself (${why.replace(/^[^:]*: ?/, '')})` : 'That one can\'t be used';
}
export class KeyRoom {
  /** h: { keys(): the map now, keep(map), labels(): what is printed on them, closed() } */
  constructor(h) {
    this.h = h; this.ask = ''; this.down = new Set(); document.head.append(el('style', { textContent: CSS }));
    const b = (id, text, title, fn) => { const q = el('button', { type: 'button', className: 'btn', id, textContent: text, title }); q.onclick = fn; return q; };
    this.list = el('div', { id: 'krList' }); this.say = el('p', { id: 'krSay' }); this.say.setAttribute('role', 'status');
    const done = b('krDone', 'Done', 'Back to where you were', () => this.close()); done.classList.add('go');
    this.box = el('div', { id: 'keyRoom', className: 'modal hide' }, el('div', { className: 'glass' }, el('h2', { textContent: 'Your keys' }), this.list, this.say, el('div', { className: 'row' }, done,
      b('krMirror', 'Swap hands', 'Steer with your right hand, tricks with your left', () => this.take(mirrored(), 'You steer with your right hand now, and do the tricks with your left.')), b('krReset', 'As they came', 'Every key where it was', () => this.take({}, 'Every key is where it was.')))));
    this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-label', 'Your keys'); document.body.append(this.box);
    this.list.onclick = (e) => { const q = e.target.closest('[data-key]'); if (q) { this.ask = this.ask === q.dataset.key ? '' : q.dataset.key; this.draw(); this.tell(this.ask ? `Press the key you want for ${doesWhat(this.ask)}. Esc leaves it as it is.` : ''); } };
    this.box.addEventListener('click', (e) => { if (e.target === this.box) this.close(); });
    // (before anything else hears it: a key pressed here is only ever looked at)
    this.press = (e) => {
      if (!this.on || e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight' || e.metaKey && !/^Meta/.test(e.code)) return; const k = e.real || e.code;
      if (e.type === 'keyup') { this.down.delete(k); this.light(); return; }
      if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (this.ask) { this.ask = ''; this.draw(); this.tell(''); } else this.close(); return; }
      if (!this.ask) { if (/^(Tab|Enter|NumpadEnter|F\d+|Page\w+|Arrow\w+)$/.test(k) || (k === 'Space' && e.target.closest && e.target.closest('#keyRoom button') && e.target.matches(':focus-visible'))) return; e.preventDefault(); e.stopImmediatePropagation(); this.down.add(k); this.light(); return; }
      e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const no = refused(k); if (no) return this.tell(`${no}. Press another.`, true);
      const g = this.ask, to = this.h.keys(), was = realKey(to, g), had = gameKey(to, k); this.ask = ''; if (had === g) { this.draw(); return this.tell(''); }
      this.take(choose(to, g, k), `${doesWhat(g)} is on ${this.name(k)} now${doesWhat(had) ? `, and ${doesWhat(had)} on ${this.name(was)}` : ''}.`);
    };
  }
  name(k) { return nameOf(k, this.h.labels()); }
  get on() { return !this.box.classList.contains('hide'); }
  open() { for (const n of ['keydown', 'keyup']) window.addEventListener(n, this.press, true); this.box.classList.remove('hide'); this.ask = ''; this.down.clear(); this.draw(); this.tell(''); this.box.querySelector('.glass').scrollTop = 0; this.box.querySelector('#krDone').focus({ preventScroll: true }); }
  close() { if (!this.on) return; for (const n of ['keydown', 'keyup']) window.removeEventListener(n, this.press, true); this.box.classList.add('hide'); this.h.closed(); }
  take(to, text) { this.ask = ''; this.h.keep(to); this.draw(); this.tell(text); }
  tell(text, no = false) { this.say.textContent = text || 'Click one, then press the key you want: the two change places. Or hold some down together, to see whether your keyboard sends them all.'; this.say.classList.toggle('no', no); }
  draw() {
    const to = this.h.keys(); this.list.replaceChildren(...ACTIONS.flatMap(([head, rows]) => [el('h3', { textContent: head }), ...rows.map(([g, what]) => { const k = realKey(to, g), q = el('button', { type: 'button', className: `${this.ask === g ? 'ask ' : ''}${k !== g ? 'own' : ''}` }, el('span', { textContent: what }), el('kbd', { textContent: this.ask === g ? '…' : this.name(k) })); q.dataset.key = g; q.dataset.real = k; return q; })])); this.light();
    this.box.querySelector('#krMirror').setAttribute('aria-pressed', MIRROR.every(([a, b]) => to[a] === b && to[b] === a));
  }
  light() { for (const q of this.list.querySelectorAll('[data-real]')) q.classList.toggle('down', this.down.has(q.dataset.real)); }
}
