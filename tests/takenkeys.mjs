// Keys that Windows, macOS or a browser takes for itself before a page sees them, or acts on as well (Bradley, Jan 1 2027:
// "for any hotkeys moving forward - in any app - lets make sure they are actually usable and not overridden").
// takenBy('Shift') says who takes it, or null when it is ours to use. tests/keys.test.js asks it about every key the
// game names anywhere. Shift still slides, for hands that know it, but the key we name is F.
const TAKEN = [
  [/^Shift$/, 'Windows: five presses in a row open Sticky Keys, holding it opens Filter Keys'],
  [/^(Ctrl|Control)$/, 'the browser: with W, N or T held or pressed next it closes or opens tabs'],
  [/^Alt$/, 'Windows and the browser: it opens the menu'], [/^(Win|Meta|Cmd)$/, 'the system: it opens Start or a shortcut'],
  [/^(Caps ?Lock|Num ?Lock|Scroll ?Lock)$/, 'the keyboard: it switches a lock, and Num Lock held opens Toggle Keys'],
  [/^(PrtSc|PrintScreen)$/, 'Windows: a screenshot'], [/^Tab$/, 'the browser: it moves the focus'],
  [/^F([1-9]|1[0-2])$/, 'the browser: help, find, address bar, full screen, its tools'],
  [/^(\/|'|`|~)$/, 'Firefox: quick find; and it sits elsewhere on other keyboards'], [/^Backspace$/, 'older browsers: back a page'],
  // with Ctrl or Cmd: what a page can not have, or that people use for something else
  [/^(Ctrl|Cmd|Control) ?\+ ?(Shift ?\+ ?)?[A-Z0-9+-]$/, 'the browser'], [/^(Alt|Win|Meta) ?\+/, 'the system'],
];
export function takenBy(key) { const t = TAKEN.find(([re]) => re.test(String(key).trim())); return t ? t[1] : null; }
