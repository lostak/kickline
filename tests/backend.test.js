// net/online.js: the two account/session backends. LocalBackend (guest, this browser) is run for real over
// Node's BroadcastChannel; CloudBackend is run against a recorded fake Supabase client, so the exact rows
// and queries it sends are pinned without a network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalBackend, CloudBackend, NAME_RE, COLORS, guestName } from '../src/net/online.js';
import { fakeSupabase, withStorage } from './fakesupa.js';

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
// BroadcastChannel delivery is asynchronous: wait (up to 2 s) for a condition instead of a fixed sleep
async function until(fn) { const t0 = Date.now(); while (!(await fn())) { if (Date.now() - t0 > 2000) return false; await tick(5); } return true; }
const closeAll = (...bs) => { for (const b of bs) { clearInterval(b.ann); if (b.bc) b.bc.close(); } };

test('guestName: word + animal + two digits, from the rng', () => {
  assert.equal(guestName(() => 0), 'KickRat10');
  assert.equal(guestName(() => 0.9999), 'BankEel99');
  const seq = [0.35, 0.5, 0.5]; let i = 0;
  assert.equal(guestName(() => seq[i++]), 'BowlCat55');      // a[3], b[4], floor(0.5*90+10)
  for (let k = 0; k < 200; k++) assert.ok(NAME_RE.test(guestName()), 'always a valid skater name');
});

test('LocalBackend: a guest profile is made once, saved, and survives a reload', () => withStorage(async (store) => {
  const a = new LocalBackend();
  const b = new LocalBackend();
  try {
    assert.equal(a.kind, 'local');
    assert.equal(a.signedIn, false);
    assert.equal(a.profile.guest, true);
    assert.ok(NAME_RE.test(a.profile.skater_name));
    assert.ok(COLORS.includes(a.profile.board_color));
    assert.deepEqual(JSON.parse(store.get('kl-profile')), a.profile);
    assert.deepEqual(b.me(), a.me(), 'second backend reads the same stored profile');
    assert.deepEqual(await a.friends(), []);
    assert.equal(await a.loadProgress(), null, 'guests keep progress on the device');
    assert.equal(await a.saveProgress({ x: 1 }), undefined);
  } finally { closeAll(a, b); }
}));

test('LocalBackend.saveProfile: validates names, merges fields, persists', () => withStorage(async (store) => {
  const b = new LocalBackend();
  try {
    for (const bad of ['ab', 'seventeen_chars_x', 'has space', 'émile', '']) {
      if (bad === '') continue;                                // empty name means "not changing the name"
      await assert.rejects(b.saveProfile({ skater_name: bad }), /3 to 16 letters/, bad);
    }
    const id = b.profile.id;
    const p = await b.saveProfile({ skater_name: 'Deck_Wizard-9' });
    assert.equal(p.skater_name, 'Deck_Wizard-9');
    assert.equal(p.id, id);
    await b.saveProfile({ board_color: '#ff5a36' });
    assert.deepEqual([b.profile.skater_name, b.profile.board_color], ['Deck_Wizard-9', '#ff5a36']);
    assert.equal(JSON.parse(store.get('kl-profile')).board_color, '#ff5a36');
  } finally { closeAll(b); }
}));

test('LocalBackend sessions: public ones are announced to other tabs, private ones are not, ending removes it', () => withStorage(async () => {
  const host = new LocalBackend(), other = new LocalBackend();
  try {
    const s = await host.createSession({ parkKey: 'osm:way/1', parkName: 'Plaza', lat: 1, lon: 2, visibility: 'public' });
    assert.equal(s.invite_code, null);
    assert.equal(s.host_name, host.profile.skater_name);
    await until(async () => (await other.publicSessions()).length === 1);
    const seen = await other.publicSessions('osm:way/1');
    assert.equal(seen.length, 1);
    assert.equal(seen[0].id, s.id);
    assert.equal(seen[0].park_name, 'Plaza');
    assert.deepEqual(await other.publicSessions('osm:way/2'), [], 'filtered by park');
    assert.equal((await other.publicSessions()).length, 1, 'no park key: every session');
    // an announcement older than 8 s is stale
    other.lobby.get(s.id).seen = Date.now() - 8001;
    assert.deepEqual(await other.publicSessions(), []);
    other.lobby.get(s.id).seen = Date.now();
    await host.endSession();
    await until(async () => (await other.publicSessions()).length === 0);
    assert.deepEqual(await other.publicSessions(), [], 'end removes it');
    assert.equal(host.mine, null);

    const p = await host.createSession({ parkKey: 'osm:way/1', parkName: 'Plaza', lat: 1, lon: 2, visibility: 'private' });
    assert.match(p.invite_code, /^[A-HJ-NP-Z2-9]{6}$/);
    // a public announcement sent after the private one arrives in order: once it is here, the private one would have been too
    const probe = new LocalBackend();
    await probe.createSession({ parkKey: 'probe', parkName: 'P', lat: 0, lon: 0, visibility: 'public' });
    await until(async () => (await other.publicSessions('probe')).length === 1);
    await probe.endSession(); closeAll(probe);
    assert.deepEqual(await other.publicSessions('osm:way/1'), [], 'private sessions are never announced');
    assert.deepEqual(await other.sessionByInvite('abc234'), { id: 'invite-abc234', invite_code: 'ABC234', visibility: 'private' });
    await host.endSession();
  } finally { closeAll(host, other); }
}));

// ---------- CloudBackend (signed in, fake client) ----------

function cloud(answer, user = { id: 'me' }) {
  const b = new CloudBackend();
  b.client = fakeSupabase(answer);
  b.user = user;
  return b;
}
const ops = (entry) => entry.chain.map((c) => c[0]);

test('CloudBackend.saveProfile: upserts the row, a duplicate name says "taken", signed out falls back to the device', () => withStorage(async () => {
  let reply = { data: { id: 'me', skater_name: 'NewName', board_color: '#58c4ff', home_park: null }, error: null };
  const b = cloud(() => reply);
  try {
    b.cloudProfile = { skater_name: 'OldName', board_color: '#58c4ff' };
    const p = await b.saveProfile({ skater_name: 'NewName' });
    assert.equal(p.skater_name, 'NewName');
    assert.equal(b.cloudProfile, p);
    const q = b.client.log[0];
    assert.equal(q.table, 'profiles');
    assert.deepEqual(q.chain[0], ['upsert', { id: 'me', skater_name: 'NewName', board_color: '#58c4ff', home_park: null }]);
    assert.deepEqual(ops(q), ['upsert', 'select', 'single']);
    await assert.rejects(b.saveProfile({ skater_name: 'x' }), /3 to 16 letters/);
    reply = { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
    await assert.rejects(b.saveProfile({ skater_name: 'Taken1' }), /^Error: That name is taken$/);
    reply = { data: null, error: { code: '42501', message: 'permission denied' } };
    await assert.rejects(b.saveProfile({ board_color: '#000000' }), /permission denied/);
    b.user = null;
    const local = await b.saveProfile({ skater_name: 'Offline_1' });
    assert.equal(local.skater_name, 'Offline_1');
    assert.equal(b.client.log.length, 3, 'bad names and signed-out saves never reach the server');
  } finally { closeAll(b); }
}));

test('CloudBackend.ensureProfile: an existing profile is kept; a new account takes the guest name, adding digits while taken', () => withStorage(async () => {
  // existing profile
  const existing = { id: 'me', skater_name: 'Already', board_color: '#ff6fb5' };
  const a = cloud((t) => (t === 'profiles' ? { data: existing, error: null } : null));
  try {
    assert.equal(await a.ensureProfile(), existing);
    assert.equal(a.client.log.length, 1, 'only the lookup');
  } finally { closeAll(a); }

  // new account: the guest name is taken twice, then a numbered one is free
  const tries = [];
  const b = cloud((t, chain) => {
    if (chain[0][0] === 'select') return { data: null, error: null };
    const row = chain[0][1]; tries.push(row.skater_name);
    return tries.length < 3 ? { data: null, error: { code: '23505' } } : { data: row, error: null };
  });
  try {
    b.profile.skater_name = 'GrindMoth4242'; b.profile.board_color = '#3ee6b0';
    const p = await b.ensureProfile();
    assert.equal(tries[0], 'GrindMoth4242');
    for (const n of tries.slice(1)) { assert.match(n, /^GrindMoth424\d{4}$/); assert.ok(n.length <= 16 && NAME_RE.test(n)); }
    assert.equal(p.skater_name, tries[2]);
    assert.equal(p.board_color, '#3ee6b0', 'keeps the guest colour');
  } finally { closeAll(b); }

  // five taken names in a row: gives up with null; any other error is thrown
  const c = cloud((t, chain) => (chain[0][0] === 'select' ? { data: null, error: null } : { data: null, error: { code: '23505' } }));
  try { assert.equal(await c.ensureProfile(), null); assert.equal(c.client.log.filter((e) => ops(e)[0] === 'upsert').length, 5); } finally { closeAll(c); }
  const d = cloud((t, chain) => (chain[0][0] === 'select' ? { data: null, error: null } : { data: null, error: { code: 'XX', message: 'db down' } }));
  try { await assert.rejects(d.ensureProfile(), /db down/); } finally { closeAll(d); }
}));

test('CloudBackend friends: who asked whom, names from the other side, accept/block and add by name', () => withStorage(async () => {
  const rows = [
    { requester: 'me', addressee: 'u2', status: 'accepted', a: { skater_name: 'Me', board_color: '#1' }, b: { skater_name: 'Bo', board_color: '#2' } },
    { requester: 'u3', addressee: 'me', status: 'pending', a: { skater_name: 'Cy', board_color: '#3' }, b: { skater_name: 'Me', board_color: '#1' } },
  ];
  const b = cloud((t, chain) => {
    if (t === 'friendships' && chain[0][0] === 'select') return { data: rows, error: null };
    if (t === 'profiles') return { data: chain.some((c) => c[0] === 'eq' && c[2] === 'Ghost') ? null : { id: 'u9' }, error: null };
    return { data: null, error: null };
  });
  try {
    assert.deepEqual(await b.friends(), [
      { id: 'u2', name: 'Bo', color: '#2', status: 'accepted', incoming: false },
      { id: 'u3', name: 'Cy', color: '#3', status: 'pending', incoming: true },
    ]);
    await b.answerFriend('u3', true);
    await b.answerFriend('u4', false);
    const upd = b.client.log.filter((e) => ops(e)[0] === 'update');
    assert.deepEqual(upd.map((e) => e.chain), [
      [['update', { status: 'accepted' }], ['eq', 'requester', 'u3'], ['eq', 'addressee', 'me']],
      [['update', { status: 'blocked' }], ['eq', 'requester', 'u4'], ['eq', 'addressee', 'me']],
    ]);
    await assert.rejects(b.addFriend('Ghost'), /No skater called Ghost/);
    await b.addFriend('Real');
    assert.deepEqual(b.client.log.at(-1).chain, [['insert', { requester: 'me', addressee: 'u9' }]]);
    b.user = null;
    assert.deepEqual(await b.friends(), [], 'signed out: no friends list');
  } finally { closeAll(b); }
}));

test('CloudBackend sessions: insert with host membership, invite only when private, public list query, end stamps ended_at', () => withStorage(async () => {
  let n = 0;
  const b = cloud((t, chain) => {
    if (t === 'sessions' && chain[0][0] === 'insert') return { data: { id: 's' + ++n, ...chain[0][1] }, error: null };
    if (t === 'sessions' && chain[0][0] === 'select') return { data: [{ id: 's9', host_profile: { skater_name: 'Al' } }, { id: 's8', host_profile: null }], error: null };
    return { data: null, error: null };
  });
  try {
    const pub = await b.createSession({ parkKey: 'osm:way/5', parkName: 'Bowl', lat: 1.5, lon: 2.5, visibility: 'public' });
    assert.deepEqual(pub, { id: 's1', park_key: 'osm:way/5', park_name: 'Bowl', lat: 1.5, lon: 2.5, host: 'me', visibility: 'public', invite_code: null });
    assert.deepEqual(b.client.log[1], { table: 'session_members', chain: [['insert', { session_id: 's1', user_id: 'me' }]] });
    const priv = await b.createSession({ parkKey: 'osm:way/5', parkName: 'Bowl', lat: 1.5, lon: 2.5, visibility: 'private' });
    assert.match(priv.invite_code, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(b.mine, priv);

    const list = await b.publicSessions('osm:way/5');
    assert.deepEqual(list.map((s) => [s.id, s.host_name]), [['s9', 'Al'], ['s8', null]]);
    const q = b.client.log.at(-1);
    assert.deepEqual(q.chain, [
      ['select', '*, host_profile:host(skater_name)'], ['is', 'ended_at', null], ['eq', 'visibility', 'public'],
      ['order', 'created_at', { ascending: false }], ['limit', 30], ['eq', 'park_key', 'osm:way/5'],
    ]);
    await b.publicSessions();
    assert.ok(!b.client.log.at(-1).chain.some((c) => c[1] === 'park_key'), 'no park filter without a key');

    await b.endSession();
    const end = b.client.log.at(-1);
    assert.equal(end.chain[0][0], 'update');
    assert.match(end.chain[0][1].ended_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.deepEqual(end.chain[1], ['eq', 'id', priv.id]);
    assert.equal(b.mine, null);
  } finally { closeAll(b); }
}));

test('CloudBackend scores: postLine keeps the device best and submits with tricks capped at 400; signed out stays local', () => withStorage(async () => {
  let fail = false;
  const b = cloud((t) => (t === 'rpc:session_by_invite' ? { data: [{ id: 'sX' }], error: null } : { data: null, error: fail ? { message: 'slow down' } : null }));
  try {
    await b.postLine('osm:1', 5000, 12);
    await b.postLine('osm:1', 3000, 999);
    assert.deepEqual(b.client.log.map((e) => e.args), [
      { p_park: 'osm:1', p_score: 5000, p_combo: 5000, p_tricks: 12 },
      { p_park: 'osm:1', p_score: 3000, p_combo: 3000, p_tricks: 400 },
    ]);
    assert.deepEqual(b.localLines(), { 'osm:1': 5000 }, 'device best is the max');
    fail = true;
    await assert.rejects(b.postLine('osm:1', 6000, 1), { message: 'slow down' });   // the raw Supabase error; main.js retries on its message
    assert.equal(b.localLines()['osm:1'], 6000, 'device best saved before the network call');
    fail = false;
    assert.deepEqual(await b.sessionByInvite('ABC234'), { id: 'sX' });
    assert.deepEqual(b.client.log.at(-1), { rpc: 'session_by_invite', args: { code: 'ABC234' } });
    await b.submitScore('osm:1', 100, 50, 3);
    assert.deepEqual(b.client.log.at(-1).args, { p_park: 'osm:1', p_score: 100, p_combo: 50, p_tricks: 3 });
    const before = b.client.log.length;
    b.user = null;
    await b.postLine('osm:2', 700, 3);
    await b.submitScore('osm:2', 700, 700, 3);
    assert.equal(b.client.log.length, before, 'signed out: nothing sent');
    assert.equal(b.localLines()['osm:2'], 700);
  } finally { closeAll(b); }
}));

test('CloudBackend progress: load the saved blob, save with a timestamp, errors surface', () => withStorage(async () => {
  let err = null;
  const b = cloud((t, chain) => (err ? { data: null, error: err } : ops({ chain })[0] === 'select' ? { data: { data: { parks: { a: 1 } } }, error: null } : { data: null, error: null }));
  try {
    assert.deepEqual(await b.loadProgress(), { parks: { a: 1 } });
    assert.deepEqual(b.client.log[0].chain, [['select', 'data'], ['eq', 'user_id', 'me'], ['maybeSingle']]);
    await b.saveProgress({ parks: { b: 2 } });
    const row = b.client.log[1].chain[0][1];
    assert.equal(row.user_id, 'me');
    assert.deepEqual(row.data, { parks: { b: 2 } });
    assert.ok(Math.abs(Date.parse(row.updated_at) - Date.now()) < 5000);
    err = new Error('offline');
    await assert.rejects(b.loadProgress(), /offline/);
    await assert.rejects(b.saveProgress({}), /offline/);
  } finally { closeAll(b); }
}));
