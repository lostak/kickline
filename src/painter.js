// The painter: a thread of its own that makes the pictures of paints.js, one after the other, and sends each as it is dry (brush.js).
import { JOBS } from './paints.js';
self.onmessage = (e) => { for (const name of e.data) { const made = JOBS[name](); self.postMessage({ name, made }, [].concat(made).map((m) => (m.data || m).buffer)); } };
