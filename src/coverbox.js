// The covers you have made, kept on the device (IndexedDB); without one (a private window) none are kept and nothing is said. Of a month's picture that
// went on the front the best is the last to go. tests/covers.accuracy.test.js checks which go, tests/browser/cover.smoke.mjs the shelf itself.
const ask = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
/** Which to let go of so that `most` are left: the oldest that were never on the front, then the oldest of all. list: [{ id, when, cover }] */
export function toDrop(list, most) { const over = list.length - most; if (over <= 0) return []; return list.slice().sort((a, b) => !!a.cover - !!b.cover || a.when - b.when).slice(0, over).map((q) => q.id); }
/** The front page of a month: the best of its covers, or null */
export const frontOf = (list, month) => list.reduce((p, q) => (q.cover && q.month === month && (!p || q.sum > p.sum) ? q : p), null);
export class CoverBox {
  constructor(db = globalThis.indexedDB, most = 30) { this.idb = db; this.most = most; }
  async shelf(mode) { this.base = this.base || new Promise((yes, no) => { if (!this.idb) return no(new Error('none')); const r = this.idb.open('kickline-covers', 1); r.onupgradeneeded = () => r.result.createObjectStore('covers', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); return (await this.base).transaction('covers', mode).objectStore('covers'); }
  /** All of them, the newest first: [{ id, when, month, name, park, sum, cover, blob }] */
  async all() { try { return (await ask((await this.shelf('readonly')).getAll())).sort((a, b) => b.when - a.when); } catch { return []; } }
  async put(c) { try { const S = await this.shelf('readwrite'), id = await ask(S.add(c)); for (const k of toDrop((await ask(S.getAll())).filter((q) => q.id !== id), this.most - 1)) S.delete(k); return id; } catch { return 0; } }
  async drop(id) { try { await ask((await this.shelf('readwrite')).delete(id)); return true; } catch { return false; } }
}
