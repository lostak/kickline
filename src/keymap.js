// Your own keys. The whole game is written for one set of keys (W, J, Space ...); here stands which real key is which of
// them, so a key you choose works everywhere at once, and every line that names a key names yours. Choosing one swaps the
// two: no key ever does two things, and nothing is left without one. On a keyboard laid out another way (AZERTY, QWERTZ,
// Dvorak) the keys stay where they are under your hands and are called what is printed on them.
// Pure but for what is set (main.js): tests/keymap.accuracy.test.js.
import { takenBy } from './takenkeys.js';

/** [what, [[the game's key, what it does]]]: every key that does something while you skate */
export const ACTIONS = [
  ['Riding', [['KeyW', 'Push'], ['KeyS', 'Brake'], ['KeyA', 'Left'], ['KeyD', 'Right'], ['Space', 'Ollie'], ['KeyF', 'Slide'], ['KeyE', 'Walk']]],
  ['Tricks', [['KeyJ', 'Flip'], ['KeyL', 'Shove-it'], ['KeyI', 'Special'], ['KeyK', 'Grab']]],
  ['The park', [['KeyR', 'Restart'], ['KeyB', 'Mark'], ['KeyV', 'Return'], ['KeyX', 'Map'], ['KeyC', 'Camera'], ['KeyZ', 'Replay'], ['KeyP', 'Photo'], ['KeyU', 'Build']]],
  ['Menus', [['KeyM', 'Menu'], ['KeyT', 'Trick list'], ['KeyG', 'Locker'], ['KeyN', 'Party'], ['KeyY', 'Top lines'], ['KeyH', 'Controls']]],
];
export const CODES = ACTIONS.flatMap(([, l]) => l.map(([c]) => c));
const DOES = Object.fromEntries(ACTIONS.flatMap(([, l]) => l));
/** Everything for the other hand: you steer with I J K L and do the tricks with W A S D */
export const MIRROR = [['KeyW', 'KeyI'], ['KeyA', 'KeyJ'], ['KeyS', 'KeyK'], ['KeyD', 'KeyL'], ['KeyF', 'KeyH'], ['KeyE', 'KeyU']];

// ---------------- which real key is which of the game's ----------------
// to: { real key: the game's key } for those that are not themselves. Always each key once on both sides
const MAY = /^(Key[A-Z]|Digit[07-9]|Space|Comma|Period|Semicolon|Bracket(Left|Right)|Minus|Equal|Backslash|Intl\w+|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal))$/;
export const gameKey = (to, real) => to[real] || real;
export const realKey = (to, game) => { for (const r of Object.keys(to)) if (to[r] === game) return r; return game; };
/** What was kept, made right again: anything that is not each key once is thrown out whole */
export function cleanKeys(kept) {
  const to = {}; for (const [r, g] of Object.entries(kept && typeof kept === 'object' ? kept : {})) if (r !== g) { if (!MAY.test(r) || typeof g !== 'string' || !MAY.test(g)) return {}; to[r] = g; }
  const a = Object.keys(to).sort(), b = Object.values(to).sort(); return a.length === b.length && a.every((k, i) => k === b[i]) ? to : {};
}
/** `game`'s key is `real` from now on; what `real` did goes to where it was. A new map */
export function choose(to, game, real) {
  const out = { ...to }, was = realKey(to, game), had = gameKey(to, real); out[real] = game; out[was] = had; for (const k of Object.keys(out)) if (out[k] === k) delete out[k]; return out;
}
export const mirrored = () => Object.fromEntries(MIRROR.flatMap(([a, b]) => [[a, b], [b, a]]));
/** Why a key can't be had, '' when it can */
export function refused(real) {
  if (/^Arrow/.test(real)) return 'The arrows always steer'; if (/^Digit[1-6]$/.test(real)) return '1 to 6 are your quick reactions'; if (/^(Escape|Enter|NumpadEnter|Page\w+|Home|End|Delete|Insert)$/.test(real)) return 'That one is for menus'; if (MAY.test(real)) return '';
  const name = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: 'Win', MetaRight: 'Win', CapsLock: 'Caps Lock', NumLock: 'Num Lock', ScrollLock: 'Scroll Lock', PrintScreen: 'PrtSc', Slash: '/', Quote: "'", Backquote: '`' }[real] || real, why = takenBy(name);
  return why ? `Your computer uses ${name} itself (${why.replace(/^[^:]*: ?/, '')})` : 'That one can\'t be used';
}
export const doesWhat = (game) => DOES[game] || '';

// ---------------- what they are called ----------------
const NAMED = { Space: 'Space', Comma: ',', Period: '.', Semicolon: ';', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backslash: '\\', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .' };
/** labels: a Map of what is printed on them (navigator.keyboard.getLayoutMap), null when the browser won't say */
export function nameOf(real, labels = null) {
  const own = labels && labels.get && labels.get(real); if (own && own.trim().length === 1 && !/^Num/.test(real)) return own.toUpperCase().length === 1 ? own.toUpperCase() : own;
  if (NAMED[real]) return NAMED[real]; const m = /^(?:Key|Digit)(.)$|^Numpad(\d)$/.exec(real); return m ? m[1] || `Num ${m[2]}` : real;
}
// what is set now, for the words of the whole game
const SET = { to: {}, labels: null, same: true };
export function setKeys(to, labels = SET.labels) { SET.to = to; SET.labels = labels; SET.same = [...CODES, 'KeyO', 'KeyQ'].every((c) => nameOf(realKey(to, c), labels) === (c === 'Space' ? c : c.slice(3))); }
export const theKeys = () => SET.to;
/** One of the game's own names for a key ('J', 'Space') as yours */
export const keyName = (name) => (SET.same ? name : nameOf(realKey(SET.to, name === 'Space' ? name : `Key${name}`), SET.labels));
// In a sentence of ours: a capital standing alone is a key, but not the A that begins a sentence ("A hand on the ground")
const WORD = /\bWASD\b|\b[WSAD](?:\+[AD])\b|\bSpace\b|\b(?<!['’])[A-Z]\b(?!['’])/g;
export function keyed(text) {
  if (SET.same) return text;
  return String(text).replace(/<[^>]+>|[^<]+/g, (part) => (part[0] === '<' ? part : part.replace(WORD, (t, at, all) => {
    if (t === 'WASD') { const n = [...t].map(keyName); return n.join(n.every((q) => q.length === 1) ? '' : ' '); }
    if (t === 'Space') return keyName(t); if (t.length === 3) return t.split('+').map(keyName).join('+');
    return t === 'A' && /(^|[.!?:>(]\s*)$/.test(all.slice(0, at)) && /^A (?!or |and |to )[a-z]/.test(all.slice(at)) ? t : keyName(t);
  })));
}
