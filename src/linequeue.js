// Lines on their way to the park boards. A banked line is owed to the board until the server has taken it:
// kept in localStorage, so a dropped connection, a closed tab or skating as a guest never loses one.
// A guest's lines go up under the account that signs in here next; an account's own lines wait for that account.
export const LINE_MIN = 1000, LINE_MAX = 400000;   // the server refuses more (submit_score)
const KEY = 'kl-owed';
const num = (v) => typeof v === 'number' && Number.isFinite(v);

// what the server said no to for good (sending it again can't help); anything else is worth another try
export function refused(e) {
  const m = String((e && e.message) || '');
  return /implausible/.test(m) || /^2[23]/.test(String((e && e.code) || ''));   // 22, 23: bad data, broken constraint
}

export class LineQueue {
  // storage: localStorage, or null to keep nothing past this page (the app and the portal have no board to post to)
  constructor(storage = null) {
    this.storage = storage; this.list = []; this.busy = null; this.fresh = true;
    try {
      const raw = storage && storage.getItem(KEY);
      if (raw) { this.fresh = false; this.list = JSON.parse(raw).filter((l) => l && typeof l.park === 'string' && num(l.value) && l.value >= LINE_MIN && l.value <= LINE_MAX).map((l) => ({ park: l.park, value: l.value, count: num(l.count) ? l.count : 1, user: l.user || null, tries: 0 })); }
    } catch { this.list = []; }
  }
  save() {
    if (!this.storage) return;
    try { this.storage.setItem(KEY, JSON.stringify(this.list.map(({ park, value, count, user }) => ({ park, value, count, user })))); } catch { /* full or blocked: this page still has them */ }
  }
  // the bests this device kept before lines were owed: a guest's, the first time this runs signed out
  adopt(bests, user) {
    if (!this.fresh) return;
    this.fresh = false;
    if (!user) for (const [park, v] of Object.entries(bests || {})) this.add(park, v, 1, null);
    this.save();
  }
  // only the best line per park and skater waits
  add(park, value, count = 1, user = null) {
    const v = Math.round(value);
    if (!park || !num(v) || v < LINE_MIN || v > LINE_MAX) return false;
    const cur = this.list.find((l) => l.park === park && l.user === (user || null));
    if (cur && cur.value >= v) return false;
    if (cur) Object.assign(cur, { value: v, count: count || 1, tries: 0 }); else this.list.push({ park, value: v, count: count || 1, user: user || null, tries: 0 });
    this.save();
    return true;
  }
  // the lines `user` may post now: their own and a guest's. One that keeps failing lets the others by, then the biggest first
  due(user) { return !user ? [] : this.list.filter((l) => !l.user || l.user === user).sort((a, b) => a.tries - b.tries || b.value - a.value); }
  waiting(user) { return new Set((user ? this.due(user) : this.list.filter((l) => !l.user)).map((l) => l.park)).size; }
  has(park, user) { return this.due(user).some((l) => l.park === park); }
  // post one (the server takes one a minute). post(park, value, count) throws when it didn't go up.
  flush(user, post) {
    if (this.busy) return this.busy;
    const l = this.due(user)[0];
    if (!l) return Promise.resolve(null);
    const { park, value, count } = l;
    const drop = () => { this.list = this.list.filter((x) => !(x.park === park && (!x.user || x.user === user) && x.value <= value)); this.save(); };   // (a better one banked meanwhile stays)
    this.busy = (async () => {
      try { await post(park, value, count); drop(); return 'posted'; } catch (e) {
        if (refused(e)) { this.list = this.list.filter((x) => !(x === l && x.value === value)); this.save(); return 'refused'; }
        if (!/slow down/.test((e && e.message) || '')) l.tries++;
        return 'waiting';
      } finally { this.busy = null; }
    })();
    return this.busy;
  }
}

// the board's line about them, '' when there is nothing to say
export function waitingText(n, signed) {
  if (!n) return '';
  const what = `${n} ${n === 1 ? 'line' : 'lines'}`;
  return signed ? `${what} still to post: one goes up a minute.` : `Your best ${n === 1 ? 'line' : 'lines'} at ${n} ${n === 1 ? 'park goes' : 'parks go'} up when you do.`;
}
