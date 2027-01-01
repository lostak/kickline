// The radio's own thread: turns a song into sound a couple of seconds at a time, well ahead of when it is heard (radio.js
// asks, by number), so the game never waits for it.
import { song } from './compose.js';
import { LAYERS, Mixer } from './mix.js';
import { Press } from './press.js';
const press = new Press((id, n) => new Mixer(song(id, n)), LAYERS);
self.onmessage = (e) => { const out = press.ask(e.data); if (out) self.postMessage(out, out.sides.map((s) => s.buffer)); };
