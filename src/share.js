// Phones send a link the phone way: the share sheet (Messages, WhatsApp, ...). Desktops, and phones
// without one, copy it. One helper for every share/copy button so they all behave the same.
export const canShare = (nav, touch) => !!(touch && nav && typeof nav.share === 'function');

// data: { title, text, url, copy } (copy = what goes on the clipboard; default url, else text).
// Returns 'shared' | 'cancelled' (the sheet was closed: do nothing) | 'copied' | 'failed'.
export async function shareOrCopy(data, { nav = globalThis.navigator, touch = false } = {}) {
  if (canShare(nav, touch)) {
    const d = {};
    for (const k of ['title', 'text', 'url']) if (data[k]) d[k] = data[k];
    try { await nav.share(d); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }   // anything else: copy instead
  }
  const text = data.copy != null ? data.copy : data.url || data.text || '';
  try { await nav.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
}

// what the button says for a moment afterwards (null = leave it)
export const shareLabel = (r) => ({ shared: 'Sent', copied: 'Copied', failed: 'Copy blocked' }[r] || null);
