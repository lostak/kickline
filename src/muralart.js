// Twelve wall paintings, all our own: flat color, big shapes, made to be read from across the street. Each is a function
// that paints into a box of MW x MH. lose: how much of it a wall of another shape may cut off, across and up; run: its two
// ends can simply go on, so a longer wall gets more of the same color (murals.js). The last three are old painted advertisements for businesses there never were.
export const MW = 512, MH = 340, COLS = 4;
const TAU = Math.PI * 2;
const rnd = (n) => { let s = (n * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const fill = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, MW, MH); };
const disc = (x, c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
const oval = (x, c, a, b, rx, ry, t = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, t, 0, TAU); x.fill(); };
const shape = (x, c, d) => { x.fillStyle = c; x.fill(new Path2D(d)); };
const line = (x, c, w, d) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(d)); };
const words = (x, c, t, font, a, b, wide, o = {}) => { x.save(); x.fillStyle = c; x.font = font; x.textAlign = o.align || 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width, k = Math.min(1, wide / w); x.translate(a, b); if (o.turn) x.rotate(o.turn); x.scale(o.fill ? wide / w : k, 1); x.fillText(t, 0, 0); if (o.edge) { x.strokeStyle = o.edge; x.lineWidth = o.w || 4; x.strokeText(t, 0, 0); } x.restore(); };
const BIG = '"Arial Black", Impact, "Chakra Petch", sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

export const ART = [
  { id: 'heron', lose: [0.3, 0.04], run: true, paint(x) {                                    // a heron standing in a red sun
    fill(x, '#f4c95d'); disc(x, '#e4572e', 300, 150, 118); x.fillStyle = '#17616b'; x.fillRect(0, 262, MW, 78);
    for (let i = 0; i < 9; i++) line(x, i % 2 ? '#2b8c8c' : '#f4e3b2', 5, `M${(i * 97) % 470 - 10} ${274 + (i * 23) % 58} q 22 -8 44 0 t 44 0`);
    line(x, '#123c44', 7, 'M250 206 L246 296 M274 206 L282 296 M246 296 l-16 6 M246 296 l14 8 M282 296 l-14 6 M282 296 l16 7');
    shape(x, '#f7f3e8', 'M176 214 C196 158 250 128 306 142 C324 118 330 92 318 70 C306 46 326 26 352 34 C366 38 372 50 368 60 C352 54 342 62 346 82 C352 116 344 152 318 182 C292 212 232 226 176 214 Z');
    shape(x, '#2b6f86', 'M150 226 C186 170 240 152 292 160 C276 196 228 216 150 226 Z'); shape(x, '#123c44', 'M150 226 C190 200 232 190 268 192 C240 212 200 224 150 226 Z');
    shape(x, '#e4572e', 'M364 44 L438 58 L364 60 Z'); disc(x, '#123c44', 352, 47, 5); line(x, '#123c44', 5, 'M334 38 C310 26 288 30 268 22');
  } },
  { id: 'bands', lose: [0.5, 0.3], run: true, paint(x) {                                    // hills in bands, the road going through
    fill(x, '#fbe3b6'); disc(x, '#fff3d4', 256, 128, 62); ['#f6a04d', '#ec6b4a', '#b83a56', '#6b2a5b'].forEach((c, i) => shape(x, c, `M0 ${150 + i * 42} C${90 - i * 20} ${96 + i * 46} ${170 + i * 14} ${188 + i * 30} 256 ${146 + i * 44} S ${430 - i * 16} ${92 + i * 48} 512 ${140 + i * 42} V340 H0 Z`));
    shape(x, '#2c1a3d', 'M0 316 C120 286 200 330 300 304 S 460 296 512 310 V340 H0 Z'); shape(x, '#fbe3b6', 'M150 340 C230 300 330 300 300 272 C280 254 232 262 252 240 C262 262 330 252 336 278 C340 306 270 316 262 340 Z');
    for (const [a, h] of [[70, 74], [98, 56], [420, 66], [452, 84], [390, 46]]) shape(x, '#2c1a3d', `M${a} ${316 - h} L${a + 13} 320 H${a - 13} Z`);
  } },
  { id: 'push', lose: [0.42, 0.13], paint(x) {                                     // somebody pushing, off to somewhere
    fill(x, '#1d3557'); x.save(); x.translate(256, 176); for (let i = 0; i < 24; i++) { x.rotate(TAU / 24); if (i % 2) continue; x.fillStyle = i % 4 ? '#e63946' : '#f1a208'; x.beginPath(); x.moveTo(0, 0); x.lineTo(420, -55); x.lineTo(420, 55); x.fill(); } x.restore(); disc(x, '#f7efe0', 256, 170, 128);
    x.fillStyle = '#1d3557'; x.fillRect(0, 292, MW, 48); disc(x, '#1d3557', 296, 78, 21); shape(x, '#e63946', 'M274 72 C278 48 316 48 320 72 L336 74 L320 80 Z');
    line(x, '#1d3557', 32, 'M282 118 L248 176'); line(x, '#1d3557', 13, 'M284 114 L322 140 L350 126 M276 116 L236 126 L212 154'); line(x, '#1d3557', 18, 'M248 178 L292 206 L286 254 M246 178 L214 220 L160 238'); line(x, '#e63946', 13, 'M282 262 h22 M156 242 l-8 16');
    line(x, '#f1a208', 9, 'M196 262 C206 270 214 272 226 272 H338 C350 272 358 270 368 262'); disc(x, '#f7efe0', 244, 284, 9); disc(x, '#f7efe0', 324, 284, 9);
  } },
  { id: 'blocks', lose: [0.8, 0.55], paint(x) {                                   // circles, halves and bars on a grid
    const C = ['#f2e9dc', '#e85d3d', '#264653', '#2a9d8f', '#f0b83c', '#f2a6a0'], S = MH / 4, r = rnd(41); fill(x, C[0]);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const a = Math.floor(r() * 6), b = (a + 1 + Math.floor(r() * 5)) % 6, k = Math.floor(r() * 5), t = Math.floor(r() * 4); x.save(); x.translate(i * S - 42 + S / 2, j * S + S / 2); x.rotate((t * Math.PI) / 2); x.fillStyle = C[a]; x.fillRect(-S / 2 - 0.5, -S / 2 - 0.5, S + 1, S + 1); x.fillStyle = C[b]; x.beginPath();
      if (k === 0) x.arc(0, 0, S * 0.36, 0, TAU); else if (k === 1) { x.moveTo(-S / 2, -S / 2); x.arc(-S / 2, -S / 2, S, 0, Math.PI / 2); } else if (k === 2) x.arc(0, -S / 2, S / 2, 0, Math.PI); else if (k === 3) { x.rect(-S / 2, -S * 0.4, S, S * 0.2); x.rect(-S / 2, -S * 0.02, S, S * 0.2); x.rect(-S / 2, S * 0.34, S, S * 0.16); } else { x.moveTo(-S / 2, S / 2); x.lineTo(S / 2, S / 2); x.lineTo(S / 2, -S / 2); } x.fill();
      if (k === 0) disc(x, C[a], 0, 0, S * 0.15); x.restore(); }
  } },
  { id: 'poppies', lose: [0.45, 0.24], paint(x) {                                  // flowers as high as the house
    fill(x, '#0f4c4a'); const leaf = (a, b, l, t, c) => { x.save(); x.translate(a, b); x.rotate(t); shape(x, c, `M0 0 C${l * 0.3} ${-l * 0.26} ${l * 0.75} ${-l * 0.2} ${l} 0 C${l * 0.7} ${l * 0.12} ${l * 0.3} ${l * 0.16} 0 0 Z`); x.restore(); };
    for (const [a, b, l, t, c] of [[60, 340, 170, -1.9, '#1f7a5c'], [150, 344, 210, -1.2, '#2f9e6b'], [250, 344, 190, -1.8, '#1f7a5c'], [330, 344, 220, -1.25, '#2f9e6b'], [440, 344, 190, -1.75, '#1f7a5c'], [500, 340, 170, -1.9, '#2f9e6b'], [20, 344, 150, -1.1, '#2f9e6b']]) leaf(a, b, l, t, c);
    const bloom = (a, b, r, c, d) => { line(x, '#7fc98f', 6, `M${a} ${b} C${a + 8} ${b + 60} ${a - 14} ${b + 110} ${a - 4} 350`); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + a; oval(x, i % 2 ? c : d, a + Math.cos(t) * r * 0.5, b + Math.sin(t) * r * 0.42, r * 0.58, r * 0.46, t); } disc(x, '#2b1430', a, b, r * 0.28); for (let i = 0; i < 9; i++) disc(x, '#ffd97a', a + Math.cos(i * 0.7) * r * 0.36, b + Math.sin(i * 0.7) * r * 0.36, 3); };
    bloom(120, 150, 66, '#ff6b4a', '#e8432f'); bloom(268, 96, 78, '#ffb3a7', '#ff8a7a'); bloom(404, 158, 70, '#ff6b4a', '#e8432f'); bloom(200, 236, 40, '#ffd97a', '#f7b733'); bloom(330, 240, 44, '#ffb3a7', '#ff8a7a');
  } },
  { id: 'cat', lose: [0.1, 0.08], run: true, paint(x) {                                      // a very long cat, asleep on the moon
    fill(x, '#2a2356'); const r = rnd(9); for (let i = 0; i < 60; i++) disc(x, '#f6e7b4', r() * MW, r() * 200, 1 + r() * 2.2); disc(x, '#f6e7b4', 262, 330, 214); for (const [a, b, q] of [[180, 250, 22], [330, 214, 16], [282, 292, 30], [390, 290, 18]]) disc(x, '#e6cf8d', a, b, q);
    shape(x, '#f08a3c', 'M92 206 C96 150 156 126 214 132 C282 112 356 116 392 150 C430 160 448 190 430 214 C360 196 300 176 236 184 C190 190 150 214 128 236 C104 236 90 224 92 206 Z'); line(x, '#f08a3c', 20, 'M418 192 C466 214 478 262 440 284 C424 292 408 282 414 268');
    shape(x, '#f08a3c', 'M92 178 L84 128 L118 148 Z M150 142 L166 98 L180 142 Z'); oval(x, '#f59d56', 128, 180, 54, 44, -0.25); for (const d of ['M212 134 l-4 34', 'M246 128 l0 38', 'M282 124 l4 38', 'M320 126 l8 38', 'M356 134 l10 36', 'M390 150 l8 34']) line(x, '#c9601d', 9, d);
    line(x, '#2a2356', 5, 'M98 184 q10 9 20 0 M136 172 q10 9 20 -2 M124 196 q6 6 10 -2'); line(x, '#f6e7b4', 3, 'M84 200 L48 206 M86 208 L54 222 M166 178 L200 166 M168 186 L204 184'); words(x, '#f6e7b4', 'z', `700 40px ${SERIF}`, 74, 92, 60); words(x, '#f6e7b4', 'z', `700 58px ${SERIF}`, 42, 50, 60);
  } },
  { id: 'rolling', lose: [0.08, 0.08], run: true, paint(x) {                                  // letters
    fill(x, '#f3efe4'); ['#ffd23f', '#ff7a2e', '#e0301e'].forEach((c, i) => { x.fillStyle = c; x.fillRect(0, 262 + i * 26, MW, 26); }); for (const [t, y] of [['STILL', 88], ['ROLLING', 194]]) { for (let i = 9; i > 0; i--) words(x, '#17305e', t, `900 118px ${BIG}`, 256 + i * 1.3, y + i * 1.3, 430, { fill: true }); words(x, y < 100 ? '#1f8fd6' : '#e0301e', t, `900 118px ${BIG}`, 256, y, 430, { fill: true }); }
    disc(x, '#17305e', 60, 300, 22); disc(x, '#f3efe4', 60, 300, 9); disc(x, '#17305e', 452, 300, 22); disc(x, '#f3efe4', 452, 300, 9);
  } },
  { id: 'fish', lose: [0.2, 0.12], paint(x) {                                     // three fish going round
    fill(x, '#0b7a8a'); for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) { x.strokeStyle = '#1a96a3'; x.lineWidth = 4; x.beginPath(); x.arc(i * 48 + (j % 2) * 24, j * 40 + 26, 22, Math.PI, TAU); x.stroke(); }
    const one = (a, b, t, c, d) => { x.save(); x.translate(a, b); x.rotate(t); shape(x, d, 'M-70 0 C-100 -40 -128 -44 -142 -30 C-124 -12 -124 12 -142 30 C-128 44 -100 40 -70 0 Z M-10 -34 C0 -62 30 -64 44 -52 L28 -26 Z M-14 34 C-20 58 -4 66 10 62 L18 30 Z'); shape(x, '#fff6e6', 'M-86 0 C-56 -44 20 -54 78 -10 C84 -4 84 4 78 10 C20 54 -56 44 -86 0 Z'); shape(x, c, 'M-50 -28 C-28 -42 0 -44 14 -40 C4 -16 -20 -10 -50 -28 Z M-34 26 C-14 6 18 8 30 36 C10 44 -16 42 -34 26 Z M52 -26 C66 -20 76 -12 80 -4 L58 2 C48 -6 46 -16 52 -26 Z'); disc(x, '#0a2f3a', 60, -8, 5); line(x, d, 4, 'M34 -20 C44 -6 44 8 34 22'); x.restore(); };
    one(190, 92, 0.3, '#ff5a36', '#ff8a5c'); one(384, 168, 2.3, '#ffb02e', '#ffd36b'); one(196, 262, 3.5, '#ff5a36', '#ff8a5c');
  } },
  { id: 'hand', lose: [0.5, 0.03], run: true, paint(x) {                                     // a hand holding up a wheel
    fill(x, '#ffb3a7'); for (let i = 0; i < 12; i++) { x.save(); x.translate(256, 118); x.rotate((i / 12) * TAU); x.fillStyle = '#ffd97a'; x.fillRect(-9, 96, 18, 54); x.restore(); } shape(x, '#5b2a86', 'M196 340 L204 262 C172 236 160 204 166 186 C172 172 190 178 196 192 L206 212 L198 128 C198 110 222 108 226 126 L236 184 L240 112 C242 94 268 94 270 112 L272 184 L288 122 C294 106 318 112 314 130 L302 196 L324 162 C336 148 354 160 346 176 L316 254 C312 270 314 300 320 340 Z');
    disc(x, '#1c1440', 256, 100, 62); disc(x, '#f7f3e8', 256, 100, 56); disc(x, '#1fb5a8', 256, 100, 38); disc(x, '#1c1440', 256, 100, 16); disc(x, '#f7f3e8', 256, 100, 7); line(x, '#ff6b4a', 6, 'M214 78 A48 48 0 0 1 256 52'); x.fillStyle = '#1fb5a8'; x.fillRect(190, 306, 138, 20);
  } },
  { id: 'ad-wheels', lose: [0, 0], run: true, old: 0.55, paint(x) {
    fill(x, '#c9b48a'); x.strokeStyle = '#4b2b1c'; x.lineWidth = 8; x.strokeRect(22, 20, MW - 44, MH - 40); words(x, '#7a2318', 'HALLORAN & DAUGHTER', `700 40px ${SERIF}`, 256, 66, 420); words(x, '#23394d', 'WHEELS', `900 128px ${BIG}`, 256, 156, 420, { fill: true }); words(x, '#4b2b1c', 'ROUND SINCE 1911', `700 44px ${SERIF}`, 256, 244, 400); words(x, '#7a2318', 'ASK FOR THEM BY SHAPE', `italic 700 26px ${SERIF}`, 256, 290, 380);
  } },
  { id: 'ad-ice', lose: [0, 0.02], run: true, old: 0.7, paint(x) {
    fill(x, '#b9c6c4'); shape(x, '#8a2b22', 'M0 118 L512 66 V206 L0 258 Z'); words(x, '#efe6cf', 'Polar Bros.', `italic 700 104px ${SERIF}`, 256, 164, 440, { turn: -0.1 }); words(x, '#2a3f55', 'ICE & COAL', `900 58px ${BIG}`, 190, 58, 320); words(x, '#2a3f55', 'NOT IN THE SAME TRUCK', `700 32px ${SERIF}`, 300, 296, 380);
  } },
  { id: 'ad-soup', lose: [0.05, 0.05], run: true, old: 0.6, paint(x) {
    fill(x, '#3a4a3c'); oval(x, '#d8c48f', 256, 176, 216, 132); oval(x, '#7c2f22', 256, 176, 200, 118); words(x, '#f0e2b8', 'MRS. OKAFOR\'S', `700 42px ${SERIF}`, 256, 120, 330); words(x, '#f0e2b8', 'SOUP', `900 104px ${BIG}`, 256, 184, 300, { fill: true }); words(x, '#e5b14c', 'YOU LOOK COLD', `italic 700 32px ${SERIF}`, 256, 252, 280);
  } },
];
export const ROWS_OF = Math.ceil(ART.length / COLS);

// One of them into its place on the sheet, and then thirty winters over it: paint worn off to the wall in flecks, more
// of it near the ground, and an old one more than a new one.
export function paintOne(x, i, k = 1) {
  const a = ART[i], c = i % COLS, r = Math.floor(i / COLS), old = a.old || 0.12, R = rnd(i + 5);
  x.save(); x.setTransform(k, 0, 0, k, c * MW * k, r * MH * k); x.beginPath(); x.rect(0, 0, MW, MH); x.clip(); a.paint(x);
  if (a.old) { x.fillStyle = `rgba(222,216,204,${(0.42 * old).toFixed(2)})`; x.fillRect(0, 0, MW, MH); }
  for (let n = 0; n < 260 + old * 1500; n++) { const y = MH * (1 - Math.pow(R(), 1.5 - old * 0.7)), s = 0.6 + R() * R() * (2.4 + old * 4); x.fillStyle = `rgba(232,228,220,${(0.35 + R() * 0.5).toFixed(2)})`; x.fillRect(R() * MW, y, s * (1 + R() * 2), s); }
  for (let n = 0; n < 8 + old * 16; n++) { x.fillStyle = `rgba(60,52,46,${(0.03 + R() * 0.05).toFixed(3)})`; x.fillRect(R() * MW, 0, 2 + R() * 9, MH * (0.3 + R() * 0.7)); }
  // (the outermost lines of it stay clean: they are what goes on along a longer wall)
  x.beginPath(); x.rect(0, 0, 4, MH); x.rect(MW - 4, 0, 4, MH); x.clip(); a.paint(x); if (a.old) { x.fillStyle = `rgba(222,216,204,${(0.42 * old).toFixed(2)})`; x.fillRect(0, 0, MW, MH); }
  x.restore();
}
