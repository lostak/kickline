// The offline app's home-screen update button (Bradley Dec 20: he dismissed Android's update prompt by
// mistake and had no way back). Pure: turns the app's updater state (KicklineApp.updateInfo(), see
// android Updater.infoJson) into what the button and the line under it say. main.js draws it.
export function updateView(info) {
  const i = info || {};
  const st = String(i.state || '');
  const v = i.version ? `Version ${i.version}` : 'Kickline Offline';
  if (i.checking || st === 'checking') return { line: `${v} · checking for updates...`, button: null, busy: true };
  if (/^downloading/.test(st)) return { line: `${v} · downloading ${st.replace(/^downloading\s*/, '')}...`, button: null, busy: true };
  if (st === 'installing' || st === 'turning on automatic updates') return { line: `${v} · installing. Kickline closes when it's done: open it again.`, button: null, busy: true };
  if (i.ready) {
    const name = i.latest || st.replace(/^update\s+|\s+ready$/g, '');
    return { line: `${v} · ${name} is ready`, button: { id: 'install', label: `Install ${name}` }, busy: false };
  }
  if (/offline/.test(st)) return { line: `${v} · no connection, try again with signal`, button: { id: 'check', label: 'Check for updates' }, busy: false };
  if (/failed/.test(st)) return { line: `${v} · the update didn't finish`, button: { id: 'check', label: 'Try again' }, busy: false };
  if (st === 'up to date' && i.latest) return { line: `${v} · up to date`, button: { id: 'check', label: 'Check for updates' }, busy: false };
  return { line: v, button: { id: 'check', label: 'Check for updates' }, busy: false };
}
// read the app's updater, if this page is inside the app
export function readUpdate(w = globalThis.window) {
  try { return w && w.KicklineApp && w.KicklineApp.updateInfo ? JSON.parse(w.KicklineApp.updateInfo()) : null; } catch { return null; }
}
