// "Skating now": which open sessions have riders in them, anywhere in the world, so you can drop
// into one from the globe. One presence room for the whole game; a rider in an OPEN session shows
// up there with the park they're at. Private sessions and parties never do. Everyone else only
// listens (no presence of their own), so the room costs a presence message when someone starts or
// stops skating an open session, nothing while they ride.
import { cleanIn } from '../wordfilter.js';
export const LOBBY_ROOM = 'lobby-v1';
export const LIVE_MAX = 6;

// presence entries → live rooms, busiest first: { room, key, name, lat, lon, count, riders, here }
export function liveRooms(list, { myRoom = null, max = LIVE_MAX } = {}) {
  const rooms = new Map();
  for (const e of list || []) {
    const sp = e && e.spot;
    if (!sp || typeof sp.room !== 'string' || !sp.room.startsWith('pub-') || typeof sp.key !== 'string') continue;
    if (!Number.isFinite(sp.lat) || !Number.isFinite(sp.lon)) continue;
    let r = rooms.get(sp.room);
    if (!r) { r = { room: sp.room, key: sp.key, name: String(sp.name || 'Skatepark').slice(0, 60), lat: sp.lat, lon: sp.lon, count: 0, riders: [], ids: new Set() }; rooms.set(sp.room, r); }
    if (r.ids.has(e.id)) continue;
    r.ids.add(e.id); r.count++;
    if (e.name) r.riders.push(String(e.name).slice(0, 16));
  }
  return [...rooms.values()]
    .map(({ ids, ...r }) => ({ ...r, riders: r.riders.sort(), here: r.room === myRoom }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, max);
}
// "Ana, Bo and 3 more"
export function ridersLine(r, shown = 2) {
  const names = r.riders.slice(0, shown);
  const more = r.count - names.length;
  if (!names.length) return `${r.count} skating`;
  return more > 0 ? `${names.join(', ')} and ${more} more` : names.length === 2 ? `${names[0]} and ${names[1]}` : names[0];
}

export class Lobby {
  constructor(transport, { onChange } = {}) {
    this.t = transport; this.onChange = onChange || (() => {});
    this.list = []; this.spot = null; this.me = null; this.joined = false;
    transport.onPeers((l) => { this.list = cleanIn(l, 'Skater'); this.onChange(); });
    transport.onMessage(() => {});
  }
  async start(me) {
    this.me = { id: me.id, name: me.name, color: me.color, spot: null };
    await this.t.join(LOBBY_ROOM, this.me, { listen: true });
    this.joined = true;
    if (this.spot) this.push();
  }
  // where I'm skating an open session ({ room, key, name, lat, lon }), or null
  setSpot(spot) {
    const s = spot ? { room: spot.room, key: spot.key, name: spot.name, lat: Math.round(spot.lat * 1e5) / 1e5, lon: Math.round(spot.lon * 1e5) / 1e5 } : null;
    if (JSON.stringify(s) === JSON.stringify(this.spot)) return;
    this.spot = s;
    this.push();
    this.onChange();
  }
  push() {
    if (!this.joined || !this.t.update) return;
    this.me = { ...this.me, spot: this.spot };
    this.t.update(this.spot ? this.me : null);
  }
  rooms() {
    // my own entry isn't in the transport's list (it lists the others): count me in where I am
    const mine = this.spot && this.me ? [{ ...this.me, spot: this.spot }] : [];
    return liveRooms([...this.list, ...mine], { myRoom: this.spot && this.spot.room });
  }
  get skating() { return this.rooms().reduce((n, r) => n + r.count, 0); }
  stop() { if (this.joined) this.t.leave(); this.joined = false; }
}
