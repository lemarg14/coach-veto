// Profil altimétrique en SVG. Une seule teinte, plus foncée quand ça monte plus fort.
import { gradeAt, eleAt, estimate, buildSession, BLOCK_NAMES, clamp } from './core.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
export const slopeClass = g => (g >= 0.08 ? 's3' : g >= 0.05 ? 's2' : g >= 0.028 ? 's1' : 's0');
export function drawProfile(box, route, { session, user, axis = true, onHover } = {}) {
  box.innerHTML = '';
  const W = Math.max(280, box.clientWidth), H = box.clientHeight || 160, strip = session ? 26 : 0;
  const L = axis ? 38 : 0, B = (axis ? 18 : 0) + strip, T = 10, w = W - L, h = H - B - T;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', height: H, role: 'img', 'aria-label': `Profil : ${(route.length / 1000).toFixed(1)} km, ${Math.round(route.ascent)} m de dénivelé` });
  const lo = Math.min(...route.ele), hi = Math.max(...route.ele), span = Math.max(hi - lo, 40);
  const X = d => L + d / route.length * w, Y = e => T + h - (e - lo) / span * (h - 4) - 2;
  if (axis) for (const f of [0, 0.5, 1]) {
    const e = lo + span * f;
    svg.append(el('line', { x1: L, x2: W, y1: Y(e), y2: Y(e), class: 'grid' }), el('text', { x: L - 6, y: Y(e) + 4, 'text-anchor': 'end', class: 'tick' }, Math.round(e)));
  }
  // zones de pente homogène
  const N = Math.min(route.ele.length, Math.round(w)), inClimb = d => route.climbs.find(c => d >= c.start && d < c.end);
  const at = i => i / (N - 1) * route.length;
  let run = null; const flush = () => { if (run) svg.append(el('path', { class: 'area ' + run.c, d: `M${run.p[0][0]},${T + h}` + run.p.map(q => `L${q[0]},${q[1]}`).join('') + `L${run.p.at(-1)[0]},${T + h}Z` })); };
  let line = '';
  for (let i = 0; i < N; i++) {
    const d = at(i), p = [X(d).toFixed(1), Y(eleAt(route, d)).toFixed(1)], k = inClimb(d), c = k ? slopeClass(k.grade) : 's0';
    line += (i ? 'L' : 'M') + p;
    if (!run || run.c !== c) { run?.p.push(p); flush(); run = { c, p: [p] }; } else run.p.push(p);
  }
  flush(); svg.append(el('path', { d: line, class: 'ridge' }));
  if (axis) {
    const km = route.length / 1000, st = [1, 2, 5, 10, 20, 50].find(s => km / s <= 8) || 100;
    for (let k = 0; k <= km; k += st) if (k === 0 || X(k * 1000) < W - 24) svg.append(el('text', { x: X(k * 1000), y: T + h + 14, class: 'tick', 'text-anchor': k ? 'middle' : 'start' }, k ? k : '0 km'));
  }
  if (session) { // place approximative des exercices, en endurance
    const est = estimate(route, user), tot = est.at(-1), dist = t => { let i = est.findIndex(x => x >= t); if (i < 0) i = est.length - 1; return Math.min(route.length, i * 20); };
    const coolD = route.length - clamp(route.length * 0.06, 800, 2500);
    let t = 0; const items = [];
    for (const b of buildSession(session, tot)) { const a = dist(t); t += b.d; const z = Math.min(coolD, b.d === Infinity ? coolD : dist(t)); if (z > a) items.push([a, z, b]); }
    items.push([coolD, route.length, { key: 'b_cool', z: 1 }]);
    for (const [a, z, b] of items) {
      const g = el('g'), bw = Math.max(1, X(z) - X(a) - 2);
      g.append(el('rect', { x: X(a), y: H - 20, width: bw, height: 18, rx: 3, class: 'z' + b.z }));
      const n = BLOCK_NAMES[b.key]; if (bw > n.length * 6.4 + 8) g.append(el('text', { x: X(a) + 5, y: H - 7, class: 'zt z' + b.z + 't' }, n));
      g.append(el('title', {}, n)); svg.append(g);
    }
  }
  const cur = el('line', { y1: T, y2: T + h, class: 'cursor', visibility: 'hidden' }), dot = el('circle', { r: 5, class: 'dot', visibility: 'hidden' });
  svg.append(cur, dot); box.append(svg);
  const set = d => { const v = d == null ? 'hidden' : 'visible'; cur.setAttribute('visibility', v); dot.setAttribute('visibility', v); if (d == null) return;
    cur.setAttribute('x1', X(d)); cur.setAttribute('x2', X(d)); dot.setAttribute('cx', X(d)); dot.setAttribute('cy', Y(eleAt(route, d))); };
  if (onHover) {
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; box.append(tip);
    const mv = e => { const r = svg.getBoundingClientRect(), d = clamp(((e.clientX - r.left) * W / r.width - L) / w, 0, 1) * route.length; set(d); onHover(d);
      tip.hidden = false; tip.textContent = `${(d / 1000).toFixed(1).replace('.', ',')} km · ${Math.round(eleAt(route, d))} m · ${Math.round(gradeAt(route, d) * 100)} %`;
      tip.style.left = clamp(e.clientX - r.left, 70, r.width - 70) + 'px'; };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerleave', () => { set(null); tip.hidden = true; onHover(null); });
  }
  return { set };
}
