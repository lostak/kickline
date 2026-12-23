// Redraw a panel in place. `el.innerHTML = html` throws every element away and makes new ones: a tap that
// started on the old button is lost, a half-typed message is wiped, the focus and the scroll jump. The party
// panel is redrawn whenever anyone joins, arrives or leads, so here the elements that are still wanted stay
// the same elements and only what differs is touched.
// `data-own` marks a box somebody else fills: it is kept (or added, empty) and its contents are left alone.

// what an element is "the same" by: its tag and its id, its data-key (rows of people: a tap that began on one
// person's button must never end on another's), or else the first of those inside it
const own = (n) => n.id || n.getAttribute('data-key') || '';
const keyOf = (n) => { if (n.nodeType !== 1) return ''; const k = own(n); if (k) return k; const q = n.querySelector('[id],[data-key]'); return q ? own(q) : ''; };
const like = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

function attrs(o, n) {
  let value = false;
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value) { o.setAttribute(a.name, a.value); if (a.name === 'value') value = true; }
  // what the player typed or picked lives beside the attributes: text stays unless we give it a new value,
  // ticks and choices follow the state
  if (o.nodeName === 'INPUT') { if (o.type === 'checkbox') { const on = n.hasAttribute('checked'); if (o.checked !== on) o.checked = on; } else if (value) o.value = n.getAttribute('value'); }
}
function sync(old, want) {
  let o = old.firstChild;
  for (const n of [...want.childNodes]) {
    let m = o;
    if (m && !like(m, n)) { const k = keyOf(n); m = null; if (k) for (let q = o; q; q = q.nextSibling) if (like(q, n)) { m = q; break; } }
    if (!m) { old.insertBefore(n, o); continue; }
    while (o !== m) { const next = o.nextSibling; o.remove(); o = next; }
    if (m.nodeType !== 1) { if (m.data !== n.data) m.data = n.data; } else { attrs(m, n); if (!m.hasAttribute('data-own')) sync(m, n); }
    o = m.nextSibling;
  }
  while (o) { const next = o.nextSibling; o.remove(); o = next; }
  if (old.nodeName === 'SELECT') { const i = Math.max(0, [...old.options].findIndex((q) => q.hasAttribute('selected'))); if (old.selectedIndex !== i) old.selectedIndex = i; }
}
export function patch(el, html) {
  const want = el.cloneNode(false); want.innerHTML = html;
  sync(el, want);
}
