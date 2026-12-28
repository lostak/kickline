// The game's code without its comments and without the blanks it does not need, for a build that players download (build.mjs --portal). Reads the
// code letter by letter: what stands in a string, a template or a pattern stays as it is, but for the comments in a shader's text
// (tests/portal.accuracy.test.js reads both versions as JavaScript and compares them, whole).

// after one of these a slash starts a pattern, not a division
const BEFORE = /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|yield|await)$/;
const opens = (out) => { let i = out.length - 1; while (i >= 0 && /\s/.test(out[i])) i--; if (i < 0) return true; const c = out[i]; return /[(,=:[!&|?{};+\-*%~^<>]/.test(c) || BEFORE.test(out.slice(Math.max(0, i - 11), i + 1)); };

// a blank between these has to stay: two words, or two signs that would make another one (a - -b, a / /x/)
const WORD = /[\w$\u0080-\uffff]/, SIGN = /[+\-/]/, apart = (a, b) => (WORD.test(a) && WORD.test(b)) || (SIGN.test(a) && SIGN.test(b));

// a shader's text, and the notes in it: "// " after a blank, to the end of the line. (A note with something put into it stays, and so does a mark like //LOCAL)
const SHADER = /\b(?:float|vec[234]|gl_\w+)\b/, NOTE = /[ \t]*(?<=[ \t\n])\/\/ [^\n]*(?=\n)/g, LAST = /[ \t]*(?<=[ \t\n])\/\/ [^\n]*$/;
const shader = (text, ends) => { if (!SHADER.test(text)) return text; const t = text.replace(NOTE, ''); return ends ? t.replace(LAST, '') : t; };

export function bare(js) {
  let out = '', i = 0; const n = js.length, deep = [];      // deep: per template we are inside a ${ } of, how many { are open in it
  const template = () => { let t = ''; while (i < n) { const c = js[i]; if (c === '\\') { t += c + js[i + 1]; i += 2; } else if (c === '`') { out += shader(t, true) + c; i++; return; } else if (c === '$' && js[i + 1] === '{') { out += shader(t, false) + '${'; i += 2; deep.push(0); return; } else { t += c; i++; } } };
  // the line so far has nothing on it: its blanks go, and so does the line if nothing follows
  const blank = () => /(?:^|\n)[ \t]*$/.test(out.slice(-80));
  while (i < n) {
    const c = js[i], d = js[i + 1];
    if (c === '/' && d === '/') { while (i < n && js[i] !== '\n') i++; let e = out.length; while (e && (out[e - 1] === ' ' || out[e - 1] === '\t')) e--; out = out.slice(0, e); continue; }
    if (c === '/' && d === '*') { const end = js.indexOf('*/', i + 2), has = js.slice(i, end).includes('\n'); i = end + 2; if (has && !blank()) out += '\n'; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (js[j] !== c) j += js[j] === '\\' ? 2 : 1; out += js.slice(i, j + 1); i = j + 1; continue; }
    if (c === '`') { out += c; i++; template(); continue; }
    if (c === '/' && opens(out)) { let j = i + 1, set = false; while (js[j] !== '/' || set) { if (js[j] === '\\') j++; else if (js[j] === '[') set = true; else if (js[j] === ']') set = false; j++; } out += js.slice(i, j + 1); i = j + 1; continue; }
    if (deep.length && c === '{') deep[deep.length - 1]++;
    if (deep.length && c === '}') { if (deep[deep.length - 1] === 0) { deep.pop(); out += c; i++; template(); continue; } deep[deep.length - 1]--; }
    if (c === ' ' || c === '\t') { while (js[i] === ' ' || js[i] === '\t') i++; if (i < n && out && apart(out[out.length - 1], js[i])) out += ' '; continue; }
    if (c === '\n' || c === '\r') { i++; if (out && !out.endsWith('\n')) out += '\n'; while (js[i] === ' ' || js[i] === '\t') i++; continue; }
    out += c; i++;
  }
  return out;
}
