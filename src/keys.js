// Standard desktop shortcuts next to the game keys (Bradley, Dec 18 2026: "standard hotkeys and
// right-click Cut/Copy/Paste in every app"). Pure: main.js wires it to the window.
// - Typing in a text field never fires a game key; Ctrl/Cmd/Alt combos are left to the browser
//   (copy, cut, paste, select all, undo, redo, right-click menu all work natively).
// - Esc closes dialogs (also from inside a field), Enter in a single-line field presses its button,
//   Ctrl+F jumps to the park/city search on the globe, F5 / Ctrl+R refresh the page's data without a reload.

const TEXT_TYPES = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number']);

export function isTextField(el) {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  return TEXT_TYPES.has(String(el.type || '').toLowerCase());
}

export function isEditing(el) {
  if (!el) return false;
  const tag = (el.tagName || '').toUpperCase();
  return isTextField(el) || tag === 'INPUT';
}

// What a keydown should do. ctx = { view: 'globe' | 'play', modal: bool }.
// Returns { act, prevent } where act is one of:
//   'close'   Esc: close the open dialog (blur the field first)
//   'search'  Ctrl+F: focus the park/city search
//   'refresh' F5 / Ctrl+R: refresh data in place
//   'submit'  Enter in a single-line field: press the button next to it
//   'text'    a key for the text field / browser: do nothing
//   'game'    hand the key to the game
export function route(e, ctx = {}) {
  const mod = !!(e.ctrlKey || e.metaKey);
  const k = e.code || '';
  const key = e.key || '';
  if (key === 'F5' || k === 'F5' || (mod && !e.shiftKey && (k === 'KeyR' || key.toLowerCase() === 'r'))) return { act: 'refresh', prevent: true };
  if (mod && (k === 'KeyF' || key.toLowerCase() === 'f')) {
    // the search lives on the globe; mid-session Ctrl+F stays the browser's find
    return ctx.view === 'play' ? { act: 'text', prevent: false } : { act: 'search', prevent: true };
  }
  if (key === 'Escape' || k === 'Escape') return { act: 'close', prevent: false, field: isEditing(e.target) };
  if (isEditing(e.target)) {
    const tag = (e.target.tagName || '').toUpperCase();
    if ((key === 'Enter' || k === 'Enter' || k === 'NumpadEnter') && tag === 'INPUT' && isTextField(e.target) && !mod && !e.shiftKey) return { act: 'submit', prevent: true };
    return { act: 'text', prevent: false };
  }
  if (mod || e.altKey) return { act: 'text', prevent: false };
  return { act: 'game', prevent: false };
}

// Enter in a field: submit its form, else press the first button beside it.
export function submitFor(input) {
  if (!input) return false;
  if (input.form) { if (input.form.requestSubmit) input.form.requestSubmit(); else input.form.submit(); return true; }
  const box = input.parentElement;
  const btn = box && box.querySelector && box.querySelector('button:not([disabled])');
  if (btn && !input.readOnly) { btn.click(); return true; }
  return false;
}
