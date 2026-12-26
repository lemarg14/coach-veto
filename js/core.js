// Moteur du coach : géométrie, physique, séances, décisions. Aucun accès au DOM.
import { phrase, PHRASES } from './phrases.js';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rad = Math.PI / 180;
export function hav(aLat, aLon, bLat, bLon) {
  const s = Math.sin((bLat - aLat) * rad / 2), t = Math.sin((bLon - aLon) * rad / 2);
  return 12742000 * Math.asin(Math.sqrt(s * s + Math.cos(aLat * rad) * Math.cos(bLat * rad) * t * t));
}
export function bearing(aLat, aLon, bLat, bLon) {
  const y = Math.sin((bLon - aLon) * rad) * Math.cos(bLat * rad);
  const x = Math.cos(aLat * rad) * Math.sin(bLat * rad) - Math.sin(aLat * rad) * Math.cos(bLat * rad) * Math.cos((bLon - aLon) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
export function destination(lat, lon, brg, m) {
  return [lat + m * Math.cos(brg * rad) / 111195, lon + m * Math.sin(brg * rad) / (111195 * Math.cos(lat * rad))];
}
const angDiff = (a, b) => ((b - a + 540) % 360) - 180;

// ================= Parcours =================
const STEP = 20; // grille d'altitude, en mètres

// coords : [[lon, lat, ele]], hints : [{ i, cmd, exit }]
export function prepareRoute({ name = 'Parcours', coords, hints = null }) {
  const pts = [];
  const remap = [];
  let d = 0;
  coords.forEach(([lon, lat, ele]) => {
    const p = pts[pts.length - 1];
    if (p) {
      const s = hav(p.lat, p.lon, lat, lon);
      if (s < 0.3) { remap.push(pts.length - 1); return; }
      d += s;
    }
    pts.push({ lat, lon, ele: Number.isFinite(ele) ? ele : null, d });
    remap.push(pts.length - 1);
  });
  if (pts.length < 2) throw new Error('Parcours vide');
  let last = pts.find(p => p.ele !== null)?.ele ?? 0;
  pts.forEach(p => { if (p.ele === null) p.ele = last; last = p.ele; });
  const length = d;

  const n = Math.max(2, Math.ceil(length / STEP) + 1);
  let E = [];
  for (let k = 0, j = 0; k < n; k++) {
    const x = Math.min(length, k * STEP);
    while (j < pts.length - 2 && pts[j + 1].d < x) j++;
    const a = pts[j], b = pts[j + 1];
    E.push(a.ele + (b.ele - a.ele) * clamp((x - a.d) / (b.d - a.d || 1), 0, 1));
  }
  for (let pass = 0; pass < 2; pass++) E = E.map((_, k) => {
    let s = 0, c = 0;
    for (let q = Math.max(0, k - 3); q <= Math.min(n - 1, k + 3); q++) { s += E[q]; c++; }
    return s / c;
  });
  const G = E.map((_, k) => {
    const a = Math.max(0, k - 2), b = Math.min(n - 1, k + 2);
    return (E[b] - E[a]) / ((b - a) * STEP);
  });
  let ascent = 0, ref = E[0];
  for (const e of E) { if (e > ref + 2) { ascent += e - ref; ref = e; } else if (e < ref) ref = e; }

  const route = { name, pts, length, ele: E, grade: G, ascent, climbs: findClimbs(E, G, length) };
  route.hints = (hints ? hints.map(h => ({ d: pts[remap[Math.min(h.i, remap.length - 1)]].d, cmd: h.cmd, exit: h.exit || 0 })) : geometryHints(pts))
    .filter(h => h.cmd !== 1 && h.d > 15 && h.d < length - 15);
  return route;
}

function findClimbs(E, G, length) {
  const out = [];
  let k = 0;
  while (k < E.length) {
    if (G[k] < 0.025) { k++; continue; }
    let top = k, j = k;
    for (; j < E.length; j++) {
      if (E[j] > E[top]) top = j;
      if (E[top] - E[j] > 8 || (j - top) * STEP > 300) break;
    }
    // coupe les faux plats en bout de montée
    while (top > k + 5 && (E[top] - E[top - 5]) / (5 * STEP) < 0.015) top--;
    const len = (top - k) * STEP, gain = E[top] - E[k], g = len ? gain / len : 0;
    if ((len >= 300 && gain >= 14 && g >= 0.028) || (len >= 160 && gain >= 11 && g >= 0.055))
      out.push({ start: k * STEP, end: Math.min(length, top * STEP), len, gain, grade: g });
    k = Math.max(top, k) + 1;
  }
  return out;
}

// Secours pour les GPX sans indications : virages déduits de la forme du tracé
function geometryHints(pts) {
  const out = [];
  const at = (d, i, dir) => { while (pts[i + dir] && Math.abs(pts[i].d - d) < 25) i += dir; return pts[i]; };
  for (let i = 1; i < pts.length - 1; i++) {
    const a = at(pts[i].d, i, -1), b = at(pts[i].d, i, 1);
    const t = angDiff(bearing(a.lat, a.lon, pts[i].lat, pts[i].lon), bearing(pts[i].lat, pts[i].lon, b.lat, b.lon));
    if (Math.abs(t) < 50) continue;
    const cmd = Math.abs(t) > 165 ? 15 : t < 0 ? (t < -115 ? 4 : 2) : (t > 115 ? 7 : 5);
    const prev = out[out.length - 1];
    if (prev && pts[i].d - prev.d < 40) { if (Math.abs(t) > prev.t) Object.assign(prev, { d: pts[i].d, cmd, t: Math.abs(t) }); }
    else out.push({ d: pts[i].d, cmd, exit: 0, t: Math.abs(t) });
  }
  // prepareRoute attend des distances : déjà bonnes ici
  return out;
}

export const gradeAt = (r, d) => r.grade[clamp(Math.round(d / STEP), 0, r.grade.length - 1)];
export const eleAt = (r, d) => r.ele[clamp(Math.round(d / STEP), 0, r.ele.length - 1)];
export function pointAt(r, d) {
  let a = 0, b = r.pts.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (r.pts[m].d <= d) a = m; else b = m; }
  const p = r.pts[a], q = r.pts[b], f = clamp((d - p.d) / (q.d - p.d || 1), 0, 1);
  return { lat: p.lat + (q.lat - p.lat) * f, lon: p.lon + (q.lon - p.lon) * f, brg: bearing(p.lat, p.lon, q.lat, q.lon), i: a };
}
// Point du tracé le plus proche, entre from et to. expect évite de sauter sur la route du retour.
// course : cap réel, pour distinguer l'aller du retour sur la même route.
export function match(r, lat, lon, from, to, expect = null, course = null) {
  const kx = 111195 * Math.cos(lat * rad), ky = 111195;
  let best = { off: Infinity, d: 0, score: Infinity };
  for (let i = from > 0 ? pointAt(r, from).i : 0; i < r.pts.length - 1; i++) {
    const p = r.pts[i], q = r.pts[i + 1];
    if (p.d > to) break;
    const ax = (p.lon - lon) * kx, ay = (p.lat - lat) * ky, bx = (q.lon - lon) * kx, by = (q.lat - lat) * ky;
    const dx = bx - ax, dy = by - ay, f = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const off = Math.hypot(ax + f * dx, ay + f * dy), d = p.d + (q.d - p.d) * f;
    let score = off + (expect === null ? 0 : 0.08 * Math.max(0, Math.abs(d - expect) - 20));
    if (course !== null && Math.abs(angDiff(course, bearing(p.lat, p.lon, q.lat, q.lon))) > 120) score += 30;
    if (score < best.score - 1e-6) best = { off, d, score };
  }
  return best;
}
// Remplace le début du parcours par un détour qui rejoint l'ancien tracé à la distance d
export function splice(route, detour, d) {
  const tail = route.pts.filter(p => p.d > d + 1);
  const coords = [...detour.pts.map(p => [p.lon, p.lat, p.ele]), ...tail.map(p => [p.lon, p.lat, p.ele])];
  const r = prepareRoute({ name: route.name, coords, hints: [] });
  r.hints = [...detour.hints, ...route.hints.filter(h => h.d > d + 10).map(h => ({ ...h, d: h.d - d + detour.length }))];
  return r;
}

// ================= Physique =================
// Pas de capteur : on estime les watts avec vitesse, pente, poids et vent.
const RHO = 1.22, CDA = 0.36, CRR = 0.005, EFF = 0.97;
export function powerFor(v, grade, head, mass) {
  const air = v + head;
  return (mass * 9.81 * (grade + CRR) * v + 0.5 * RHO * CDA * air * Math.abs(air) * v) / EFF;
}
export function speedFor(p, grade, head, mass) {
  let a = 0.5, b = 25;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (powerFor(m, grade, head, mass) < p) a = m; else b = m; }
  return a;
}
export const DEFAULT_USER = { weight: 75, cruise: 25, talk: 'normal' };
export const massOf = u => u.weight + 11;               // vélo + bidons + habits
export const ftpOf = u => powerFor(u.cruise / 3.6, 0, 0, massOf(u)) / 0.68;
export const cruiseFromFtp = (ftp, u) => speedFor(ftp * 0.68, 0, 0, massOf(u)) * 3.6;

export const ZONES = {
  1: { name: 'Récupération', f: 0.5, rpe: '2/10' },
  2: { name: 'Endurance', f: 0.68, rpe: '3-4/10' },
  3: { name: 'Tempo', f: 0.84, rpe: '5-6/10' },
  4: { name: 'Seuil', f: 0.98, rpe: '7-8/10' },
  5: { name: 'Très dur', f: 1.15, rpe: '9/10' },
  6: { name: 'Sprint', f: 1.7, rpe: '10/10' },
};
export function estimate(route, user) { // [{d, t}] cumulés, en endurance
  const P = ftpOf(user) * 0.7, m = massOf(user), out = [0];
  for (let k = 1; k < route.grade.length; k++) out.push(out[k - 1] + STEP / Math.min(speedFor(P, route.grade[k], 0, m), 12.5));
  return out;
}

// ================= Séances =================
const rep = (n, work, rest) => Array.from({ length: n }, (_, i) => [
  { ...work, n: i + 1, tot: n }, ...(i < n - 1 ? [rest] : [])]).flat();
const rest = d => ({ key: d <= 60 ? 'b_rest_short' : 'b_rest', z: 1, d });
export const SESSIONS = {
  plaisir: { name: 'Sortie plaisir', min: 0, desc: "Pas d'exercice imposé. Le coach guide, commente le relief et garde l'œil sur l'allure.",
    main: () => [{ key: 'b_free', z: 2, d: Infinity }] },
  endurance: { name: 'Endurance et technique', min: 40, desc: "La base pour progresser : allure confortable, avec de petits exercices de pédalage.",
    main: T => { const b = [], n = clamp(Math.floor(T / 720), 1, 6), s = ['b_spin', 'b_oneleg', 'b_force'];
      for (let i = 0; i < n; i++) b.push({ key: 'b_steady', z: 2, d: 480 }, { key: s[i % 3], z: 2, d: s[i % 3] === 'b_force' ? 180 : 120, skill: true });
      return b; } },
  cotes: { name: 'Chasseur de côtes', min: 40, desc: "Chaque montée du parcours devient un effort soutenu, récupération partout ailleurs. À faire en Suisse Normande.",
    main: () => [{ key: 'b_hills', z: 2, d: Infinity, hills: true }] },
  tempo: { name: 'Tempo', min: 55, desc: "Des blocs de 10 minutes soutenus mais contrôlés. Pour rouler plus vite sans s'épuiser.",
    main: T => rep(clamp(Math.floor((T + 240) / 840), 1, 4), { key: 'b_tempo', z: 3, d: 600, hard: true }, rest(240)) },
  seuil: { name: 'Seuil', min: 60, desc: "Des blocs de 8 minutes au bord de l'inconfort. Le plus efficace pour monter sa moyenne.",
    main: T => rep(clamp(Math.floor((T + 240) / 720), 1, 4), { key: 'b_threshold', z: 4, d: 480, hard: true }, rest(240)) },
  trente: { name: '30/30', min: 45, desc: "30 secondes très fort, 30 secondes souple, par séries de 8. Court, intense, efficace.",
    main: T => { const n = clamp(Math.floor((T + 240) / 720), 1, 3), b = [];
      for (let i = 0; i < n; i++) { b.push(...rep(8, { key: 'b_vo2', z: 5, d: 30, hard: true }, rest(30))); if (i < n - 1) b.push(rest(240)); } return b; } },
  sprints: { name: 'Sprints', min: 45, desc: "Des sprints de 12 secondes avec récupération complète. Pour le punch, et parce que c'est drôle.",
    main: T => rep(clamp(Math.floor(T / 300), 3, 8), { key: 'b_sprint', z: 6, d: 12, hard: true }, rest(270)) },
  test: { name: 'Test 20 minutes', min: 60, desc: "Un effort maximal de 20 minutes pour régler le coach sur ton vrai niveau. À refaire toutes les 6 semaines.",
    main: () => [{ key: 'b_test', z: 4, d: 1200, hard: true, test: true }] },
};
export function buildSession(id, totalSec) {
  const s = SESSIONS[id] || SESSIONS.plaisir;
  const warm = clamp(totalSec * 0.18, 240, 720);
  const main = s.main(Math.max(0, totalSec - warm - 420));
  const blocks = [{ key: 'b_warm', z: 2, f: 0.58, d: Math.round(warm / 60) * 60 }, ...main];
  if (blocks[blocks.length - 1].d !== Infinity) blocks.push({ key: 'b_steady', z: 2, d: Infinity, bonus: true });
  return blocks;
}
export const BLOCK_NAMES = { b_warm: 'Échauffement', b_steady: 'Endurance', b_free: 'Libre', b_tempo: 'Tempo', b_threshold: 'Seuil', b_vo2: '30 s fort', b_sprint: 'Sprint', b_spin: 'Vélocité', b_force: 'Force', b_oneleg: 'Coup de pédale', b_test: 'Test 20 min', b_hills: 'Côtes', b_rest: 'Récupération', b_rest_short: 'Récup', b_cool: 'Retour au calme' };

// ================= Mots =================
export function sayDur(s) {
  if (s < 60) return `${Math.round(s)} secondes`;
  if (s >= 3600) { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return `${h === 1 ? 'une heure' : h + ' heures'}${m ? (m < 10 ? ` et ${m} minutes` : ' ' + m) : ''}`; }
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return `${m === 1 ? 'une minute' : m + ' minutes'}${r === 30 ? ' trente' : ''}`;
}
export function sayDist(m) {
  if (m < 950) return `${Math.max(50, Math.round(m / 50) * 50)} mètres`;
  const k = Math.round(m / 100) / 10;
  return k >= 10 ? `${Math.round(k)} kilomètres` : `${String(k).replace('.', ',')} kilomètre${k >= 2 ? 's' : ''}`;
}
const dec = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
const ORD = ['', 'première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième'];
export function sayTurn(h) {
  switch (h.cmd) {
    case 2: return 'tourne à gauche';
    case 3: return 'tourne légèrement à gauche';
    case 4: return 'tourne franchement à gauche';
    case 5: return 'tourne à droite';
    case 6: return 'tourne légèrement à droite';
    case 7: return 'tourne franchement à droite';
    case 8: case 17: return 'reste à gauche';
    case 9: case 18: return 'reste à droite';
    case 13: case 14: return h.exit && ORD[Math.abs(h.exit)] ? `au rond-point, prends la ${ORD[Math.abs(h.exit)]} sortie` : 'traverse le rond-point';
    case 10: case 11: case 15: return 'fais demi-tour dès que possible';
    default: return 'continue tout droit';
  }
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// ================= Le coach =================
// emit({ key, text, mood, prio, ttl }) : prio 3 = guidage, 2 = exercices et relief, 1 = conseils, 0 = bavardage
const GAP = { discret: 100, normal: 50, bavard: 28 };
const POINT = { discret: 300, normal: 150, bavard: 80 }; // un verdict de vitesse toutes les X secondes

export class Coach {
  constructor({ route, session = 'plaisir', user = {}, wind = null, emit = () => {}, onOff = () => {} }) {
    this.user = { ...DEFAULT_USER, ...user };
    this.route = route; this.sessionId = session; this.wind = wind;
    this.emit = emit; this.onOff = onOff;
    this.mass = massOf(this.user); this.ftp = ftpOf(this.user);
    this.k = 1; // réglage "trop dur / trop facile"
    const est = estimate(route, this.user);
    this.blocks = buildSession(session, est[est.length - 1]);
    this.bi = -1; this.blockT = 0;
    Object.assign(this, { d: 0, ridden: 0, moving: 0, t0: null, last: null, v: 0, win: [], off: false, offN: 0, offAt: -1e9,
      stopped: false, stillT: 0, finished: false, lastSay: -1e9, kmMark: 0, drinkT: 0, eatT: 0, advT: 0, tipT: 0, flags: new Set(),
      bs: [0, 0, 0], waitT: 0, climbed: 0, pSum: 0, pT: 0, testP: null, maxV: 0, track: [], onRoute: false, everOn: false, target: null });
  }
  say(key, vars = {}, { prio = 1, ttl = 8 } = {}) {
    // Dans un mur ou une descente, une vitesse cible ne veut rien dire : consigne à la sensation
    if (vars.lo !== undefined && (vars.hi < 9 || vars.lo > 32) && PHRASES[key + '_feel']) key += '_feel';
    const m = phrase(key, vars);
    this.lastSay = this.now;
    this.emit({ key, ...m, prio, ttl, cur: vars.cur, lo: vars.lo, hi: vars.hi });
  }
  once(id) { if (this.flags.has(id)) return false; this.flags.add(id); return true; }
  get block() { return this.blocks[this.bi]; }
  get left() { return Math.max(0, this.route.length - this.d); }
  get climb() { return this.onRoute ? this.route.climbs.find(c => this.d >= c.start && this.d < c.end) : undefined; }

  setRoute(r) { // après recalcul
    this.route = r; this.d = 0; this.est = this.estBase = undefined; this.off = false; this.offN = 0; this.onRoute = true;
    for (const f of [...this.flags]) if (/^[tcd]:/.test(f)) this.flags.delete(f);
    this.say('rerouted', {}, { prio: 3 });
  }
  feel(delta) { this.k = clamp(this.k + delta, 0.7, 1.3); this.now ??= 0; this.say(delta < 0 ? 'easier' : 'harder', {}, { prio: 2 }); }

  headwind(brg) { return this.wind ? this.wind.speed / 3.6 * 0.6 * Math.cos((this.wind.from - brg) * rad) : 0; } // 0.6 : vent au ras du sol
  zoneNow() {
    const b = this.block; if (!b) return { z: 2, f: ZONES[2].f };
    if (this.climb && (b.hills || b.key === 'b_free' || b.key === 'b_steady')) { const z = b.hills ? 4 : 3; return { z, f: ZONES[z].f }; }
    return { z: b.z, f: b.f || ZONES[b.z].f };
  }
  targetSpeed(grade, head) {
    return Math.min(speedFor(this.ftp * this.zoneNow().f * this.k, grade, head, this.mass) * 3.6, 45);
  }

  // Fourchette lisible sur un compteur : effort visé à 12 % près, toujours au moins 2 km/h d'écart
  range(grade, head) {
    const P = this.ftp * this.zoneNow().f * this.k, sp = x => speedFor(P * x, grade, head, this.mass) * 3.6;
    let lo = Math.round(sp(0.88)), hi = Math.round(sp(1.12));
    if (hi - lo < 2) { const m = sp(1); lo = Math.max(4, Math.round(m - 1)); hi = lo + 2; }
    return { lo, hi };
  }
  // Annoncée d'avance : pente moyenne des 300 prochains mètres, pas celle de l'instant
  ahead() {
    if (!this.onRoute) return this.range(0, 0);
    let g = 0; for (let x = 0; x <= 300; x += 50) g += gradeAt(this.route, this.d + x) / 7;
    return this.range(g, this.head);
  }
  // Où en est-on ? Vitesse stable des 10 dernières secondes contre la fourchette de ce même terrain
  status() {
    const w = this.win.filter(x => this.now - x.t <= 10); if (w.length < 6 || this.p == null) return null;
    const av = k => w.reduce((s, x) => s + x[k], 0) / w.length, g = av('g');
    if (Math.abs(av('v') - this.v) > 0.5) return null; // la vitesse bouge : le chiffre ne collerait plus au compteur
    const cur = Math.round(this.v * 3.6), R = this.range(g, av('h'));
    return { cur, ...R, g: Math.round(g * 100), grade: g, is: cur > R.hi ? 'fast' : cur < R.lo ? 'slow' : 'ok' };
  }
  // Temps restant et avance ou retard sur l'estimation de départ
  timing() {
    const e = this.est ??= estimate(this.route, this.user), at = e[Math.min(e.length - 1, Math.round(this.d / STEP))];
    this.estBase ??= this.moving - at;
    const plan = this.estBase + at, delta = plan - this.moving, m = Math.round(Math.abs(delta) / 60);
    const f = clamp(at > 600 ? (this.moving - this.estBase) / at : 1, 0.7, 1.5);
    return { left: (e[e.length - 1] - at) * f, pace: m < 1 ? 'Pile dans les temps prévus.' : delta > 0 ? `Tu as ${sayDur(m * 60)} d'avance sur mon estimation.` : `Tu as ${sayDur(m * 60)} de retard sur mon estimation, rien de grave.` };
  }
  update(fix) { // { lat, lon, speed (m/s ou null), acc, t (ms) }
    if (this.finished || (fix.acc && fix.acc > 60)) return;
    const t = fix.t / 1000; this.now = t;
    if (this.t0 === null) this.t0 = t;
    const L = this.last;
    let dt = L ? t - L.t : 0;
    if (L && dt <= 0) return;
    const step = L ? hav(L.lat, L.lon, fix.lat, fix.lon) : 0;
    let raw = fix.speed != null && fix.speed >= 0 ? fix.speed : (dt ? step / dt : 0);
    raw = Math.min(raw, 28);
    if (L && dt > 15) this.say('gps_gap', {}, { prio: 3 });
    this.v += (raw - this.v) * (dt > 15 ? 1 : 1 - Math.exp(-dt / 2.5));
    this.last = { lat: fix.lat, lon: fix.lon, t };

    // Arrêts
    if (raw < 0.7) this.stillT += dt; else this.stillT = 0;
    if (!this.stopped && this.stillT > 8) { this.stopped = true; this.stopPos = fix; if (this.ridden > 200 && this.now - (this.stopSay ?? -1e9) > 240) { this.stopSay = this.now; this.saidStop = true; this.say('stop', {}, { prio: 1 }); } }
    if (this.stopped && (raw > 1.8 || hav(this.stopPos.lat, this.stopPos.lon, fix.lat, fix.lon) > 25)) { this.stopped = false; this.win = []; if (this.saidStop) this.say('go', {}, { prio: 1 }); this.saidStop = false; }
    const mdt = this.stopped ? 0 : dt;
    if (!this.stopped) { this.ridden += dt > 15 ? step : raw * dt; this.moving += mdt; this.maxV = Math.max(this.maxV, this.v); }
    const lt = this.track[this.track.length - 1];
    if (!lt || t - lt[3] >= 3) this.track.push([+fix.lat.toFixed(6), +fix.lon.toFixed(6), fix.alt != null ? Math.round(fix.alt) : null, Math.round(t)]);

    this.locate(fix, dt);
    if (this.finished) return;
    const pos = pointAt(this.route, this.d);
    this.grade = this.onRoute ? gradeAt(this.route, this.d) : 0;
    this.head = this.onRoute ? this.headwind(pos.brg) : 0;
    this.target = this.onRoute ? this.targetSpeed(this.grade, this.head) : null;
    this.measure(t, mdt);
    if (this.bi < 0) this.begin();
    if (this.onRoute) this.navigate();
    if (this.stopped) return;
    this.exercise(mdt);
    if (this.onRoute) this.terrain();
    this.chat(mdt);
  }

  locate(fix, dt) {
    const exp = this.d + this.v * dt;
    const A = this.anchor;
    if (!A) this.anchor = fix;
    else if (hav(A.lat, A.lon, fix.lat, fix.lon) > 15) { this.course = bearing(A.lat, A.lon, fix.lat, fix.lon); this.anchor = fix; }
    let m = match(this.route, fix.lat, fix.lon, this.d - 40, exp + 400, exp, this.course ?? null);
    const lim = Math.max(35, Math.min(60, (fix.acc || 0) * 1.5));
    if (m.off > lim) {
      this.offN++;
      if (this.offN >= 3 || !this.everOn) {
        const g = match(this.route, fix.lat, fix.lon, 0, this.route.length);
        if (g.off < 25) m = g; // raccourci, ou départ au milieu du parcours
      }
    }
    if (m.off <= lim) {
      if (this.off) this.say('back_on', {}, { prio: 3 });
      if (this.onRoute && m.d > this.d) {
        const up = eleAt(this.route, m.d) - eleAt(this.route, this.d); if (up > 0) this.climbed += up;
      }
      this.off = false; this.offN = 0; this.onRoute = this.everOn = true; this.d = m.d;
      if (this.d > this.route.length - 25 && this.ridden > 300) this.finish();
    } else if (this.offN >= 6) {
      this.onRoute = false;
      if (!this.off) { this.off = true; this.say('off', {}, { prio: 3 }); this.offAt = -1e9; }
      if (this.now - this.offAt > 40 && !this.stopped) { this.offAt = this.now; this.onOff({ lat: fix.lat, lon: fix.lon, d: this.d, started: this.everOn }); }
    }
  }

  measure(t, dt) {
    if (!dt || !this.onRoute) return;
    this.win.push({ t, v: this.v, g: this.grade, h: this.head });
    while (this.win.length && t - this.win[0].t > 20) this.win.shift();
    const w = this.win, T = t - w[0].t;
    if (T < 12) { this.p = null; return; }
    const avg = w.reduce((s, x) => s + powerFor(x.v, x.g, x.h, this.mass), 0) / w.length;
    const ke = 0.5 * this.mass * (w[w.length - 1].v ** 2 - w[0].v ** 2) / T;
    this.p = clamp(avg + ke, 0, 1200);
    this.pSum += this.p * dt; this.pT += dt;
    this.bs[0] += this.v * dt; this.bs[1] += dt; this.bs[2] += this.p / (this.ftp * this.zoneNow().f * this.k) * dt;
    if (this.block?.test) { this.tp ??= [0, 0]; this.tp[0] += this.p * dt; this.tp[1] += dt; }
  }

  begin() {
    this.say('start', { km: Math.round(this.route.length / 1000), asc: Math.round(this.route.ascent / 10) * 10, session: SESSIONS[this.sessionId].name }, { prio: 2, ttl: 20 });
    if (this.wind?.speed >= 15) {
      const h = Math.cos((this.wind.from - pointAt(this.route, Math.min(1500, this.route.length / 3)).brg) * rad);
      if (Math.abs(h) > 0.4) this.say(h > 0 ? 'wind_head' : 'wind_tail', { w: Math.round(this.wind.speed) }, { prio: 2, ttl: 30 });
    }
    this.bi = 0; this.blockT = 0;
    this.say('b_warm', { dur: sayDur(this.block.d), ...this.ahead() }, { prio: 2, ttl: 40 });
  }

  nextTurn() { return this.route.hints.find(h => h.d > this.d - 5); }
  navigate() {
    const v = Math.max(this.v, 3), hs = this.route.hints;
    const i = hs.findIndex(h => h.d > this.d + 3); if (i < 0) return;
    const h = hs[i], m = h.d - this.d, soft = [8, 9, 17, 18].includes(h.cmd), key = h.d.toFixed(0);
    const prev = hs[i - 1];
    if (prev && this.d - prev.d > 60 && this.d - prev.d < 300 && m > 1500 && this.once('t:s' + key)) this.say('straight', { len: sayDist(m) }, { prio: 2, ttl: 10 });
    const near = clamp(v * 6, 30, 80), far = clamp(v * 24, 120, 300);
    if (m <= near) {
      if (this.once('t:n' + key)) {
        this.flags.add('t:f' + key);
        const n = hs[i + 1];
        if (n && n.d - h.d < 70 && ![8, 9].includes(n.cmd)) { this.flags.add('t:f' + n.d.toFixed(0)); this.say('turn_near_then', { Dir: cap(sayTurn(h)), dir2: sayTurn(n) }, { prio: 3, ttl: 4 }); }
        else this.say('turn_near', { Dir: cap(sayTurn(h)) }, { prio: 3, ttl: 4 });
      }
    } else if (!soft && m <= far && m > near + 40 && this.once('t:f' + key))
      this.say('turn_far', { m: Math.round(m / 50) * 50 || 50, dir: sayTurn(h) }, { prio: 3, ttl: 5 });
  }
  // Un virage approche : on se tait (sauf guidage)
  turnSoon(sec = 12) { const h = this.nextTurn(); return this.onRoute && h && h.d - this.d < Math.max(60, this.v * sec); }

  exercise(dt) {
    const b = this.block, before = this.blockT;
    this.blockT += dt;
    const cross = s => before < s && this.blockT >= s;
    // Retour au calme en fin de parcours
    const coolAt = clamp(this.route.length * 0.06, 800, 2500);
    if (b.key !== 'b_cool' && this.onRoute && this.left < coolAt && this.ridden > 2000 && !b.test) {
      this.blocks = [...this.blocks.slice(0, this.bi + 1), { key: 'b_cool', z: 1, f: 0.55, d: Infinity }];
      this.bi++; this.blockT = 0; this.say('b_cool', {}, { prio: 2, ttl: 20 }); return;
    }
    if (b.d === Infinity) return;
    if (b.hard) {
      if (b.d >= 240 && cross(b.d / 2)) this.say('half_work', {}, { prio: 2, ttl: 6 });
      if (b.d >= 180 && cross(b.d - 60)) this.say('minute_left', {}, { prio: 2, ttl: 6 });
      if (b.d >= 30 && cross(b.d - 11)) this.say('ten_left', {}, { prio: 2, ttl: 3 });
    }
    if (this.blockT < b.d) return;
    const next = this.blocks[this.bi + 1];
    // Un effort ne démarre pas dans une descente ni juste avant un virage
    if (next.hard || next.skill) {
      const ahead = this.onRoute ? [0, 100, 200, 300].map(x => gradeAt(this.route, this.d + x)) : [0];
      const down = ahead.reduce((a, x) => a + x, 0) / ahead.length < -0.012 || ahead[0] < -0.03;
      const bad = down || this.turnSoon(next.d <= 30 ? 12 : 8) || !this.onRoute || this.v < 3;
      if (bad && this.waitT < (down ? 900 : 240)) { this.waitT += dt; if (this.waitT > 12 && this.once('w:' + this.bi)) this.say('b_wait', {}, { prio: 1 }); return; }
    }
    this.waitT = 0;
    if (b.test && this.tp?.[1] > 600) this.testP = this.tp[0] / this.tp[1];
    if (b.test) this.say('test_done', {}, { prio: 2, ttl: 10 });
    else if (b.hard && b.d >= 60 && this.bs[1] > 60) {
      const q = this.bs[2] / this.bs[1];
      this.say(q > 1.13 ? 'report_high' : q < 0.87 ? 'report_low' : 'report_ok', { avg: dec(this.bs[0] / this.bs[1] * 3.6) }, { prio: 2, ttl: 10 });
    }
    this.bs = [0, 0, 0]; this.lastIs = null; this.bi++; this.blockT = 0; this.advT = 0;
    if (next.bonus) { this.say('session_done', {}, { prio: 2, ttl: 15 }); return; }
    this.say(next.key, { dur: sayDur(next.d), n: next.n, tot: next.tot, ...this.ahead() }, { prio: 2, ttl: 12 });
  }

  terrain() {
    const c = this.climb, busy = (this.block.hard && !this.block.hills) || this.block.z === 1, quiet = this.now - this.lastSay;
    const next = this.route.climbs.find(x => x.start > this.d);
    if (next) {
      const m = next.start - this.d;
      if (m < 350 && m > 60 && !this.turnSoon(8) && this.once('c:s' + next.start)) {
        const g = Math.round(next.grade * 100);
        this.say(g >= 8 ? 'climb_soon_steep' : 'climb_soon', { m: Math.round(m / 50) * 50, len: sayDist(next.len), g }, { prio: 2, ttl: 10 });
      }
    }
    if (c) {
      const x = this.d - c.start, left = c.end - this.d, id = c.start;
      if (this.inClimb !== c) { this.inClimb = c; this.climbT = this.moving; this.climbD = this.d; }
      if (!busy && c.len > 400 && x > 100 && x < c.len * 0.4 && quiet > 8 && !this.turnSoon() && this.once('c:i' + id)) { this.say('climb_in', this.ahead(), { prio: 2, ttl: 6 }); this.advT = 0; }
      if (c.len > 800 && x > c.len / 2 && quiet > 8 && !this.turnSoon() && this.once('c:h' + id)) this.say('climb_half', {}, { prio: 1, ttl: 6 });
      if (left < Math.min(200, c.len * 0.35) && left > 50 && !this.turnSoon(8) && this.once('c:e' + id)) this.say('climb_end', { m: Math.round(left / 50) * 50 || 50 }, { prio: 2, ttl: 5 });
    } else if (this.inClimb) {
      const k = this.inClimb; this.inClimb = null;
      if (this.d >= k.end && this.once('c:t' + k.start) && k.gain > 25 && this.moving - this.climbT >= 60) this.say('climb_top', { gain: Math.round(k.gain), time: sayDur(Math.round((this.moving - this.climbT) / 30) * 30), avg: Math.round((k.end - this.climbD) / Math.max(1, this.moving - this.climbT) * 3.6) }, { prio: 2, ttl: 8 });
    }
    const slot = 'd:' + Math.floor(this.d / 1500);
    if (gradeAt(this.route, this.d) < -0.035 && gradeAt(this.route, this.d + 150) < -0.035 && gradeAt(this.route, this.d + 300) < -0.03 && !this.turnSoon(8) && this.now - (this.descAt ?? -1e9) > 400 && this.once(slot)) {
      this.descAt = this.now; this.say('descent', {}, { prio: 2, ttl: 6 });
    }
  }

  chat(dt) {
    this.advT += dt; this.drinkT += dt; this.eatT += dt; this.tipT += dt;
    const total = this.ridden + this.left, km = Math.floor(this.ridden / 5000);
    if (this.onRoute && this.left < 1000 && this.ridden > 3000 && !this.turnSoon(6) && this.once('last')) this.say('last_km', {}, { prio: 2, ttl: 15 });
    const gap = GAP[this.user.talk] || GAP.normal, quiet = this.now - this.lastSay;
    if (quiet < 10 || this.turnSoon()) return;
    const b = this.block;

    if (b.key === 'b_warm' && this.blockT > 60 && this.brief !== false && this.once('brief')) return this.say('brief', {}, { ttl: 20 });
    // Verdict de vitesse : où tu en es, où tu dois être
    const every = b.hard ? (this.lastIs ? 75 : 25) : (this.lastIs && this.lastIs !== 'ok' ? 0.6 : 1) * (POINT[this.user.talk] || POINT.normal);
    if (this.onRoute && this.advT > every && quiet > (b.hard ? 12 : 15) && b.d - this.blockT > 20 && b.d > 60 && this.v > 1.5) {
      const s = this.status(), next = (gradeAt(this.route, this.d + 60) + gradeAt(this.route, this.d + 120)) / 2;
      // terrain stable, sinon la fourchette serait périmée avant la fin de la phrase
      if (s && s.grade > -0.01 && s.lo <= 30 && Math.abs(next - s.grade) < (this.advT > every * 1.6 ? 0.03 : 0.015)) {
        const easy = b.z === 1 || b.key === 'b_warm', is = easy && s.is === 'slow' ? 'ok' : s.is, was = this.lastIs;
        this.advT = 0; this.lastIs = is;
        if (easy && b.z === 1 && is === 'ok') return;
        const hard = b.hard || (b.hills && this.climb);
        if (easy && s.is === 'slow') return this.say('warm_ok', s);
        if (s.grade >= 0.03) return this.say('climb_' + is, s);
        if (is === 'fast') return this.say(hard ? 'too_fast_hard' : 'too_fast', s);
        if (is === 'slow') return this.say(hard ? 'too_slow_hard' : 'too_slow', s);
        if (this.head > 2.8 && this.now - (this.windAt ?? -1e9) > 900) { this.windAt = this.now; return this.say('headwind', s); }
        return this.say(was && was !== 'ok' ? 'back_target' : hard ? 'on_target_hard' : 'on_target', s);
      }
    }
    if (b.hard) return;
    if (quiet < gap * 0.5) return;
    if (this.ridden > total / 2 && this.ridden > 4000 && this.left > 2000 && this.once('half')) return this.say('half', {}, { ttl: 20 });
    if (this.eatT > 3000) { this.eatT = 0; this.drinkT = 0; return this.say('eat'); }
    if (this.drinkT > 1080) { this.drinkT = 0; return this.say('drink'); }
    if (km > this.kmMark && this.left > 2000) { this.kmMark = km; const tm = this.timing(); return this.say('km', { km: km * 5, avg: dec(this.avg()), left: sayDist(this.left), pace: tm.pace, eta: sayDur(Math.max(1, tm.left > 3600 ? Math.round(tm.left / 300) * 5 : Math.round(tm.left / 60)) * 60) }); }
    if (quiet > gap && this.tipT > gap * 8) { this.tipT = 0; return this.say(this.lastIs === 'ok' && this.moving > 1200 && Math.random() < 0.4 ? 'cheer' : 'tip', {}, { prio: 0 }); }
  }
  avg() { return this.moving ? this.ridden / this.moving * 3.6 : 0; }

  finish() {
    if (this.finished) return;
    if (this.block?.test && this.tp?.[1] > 600) this.testP = this.tp[0] / this.tp[1];
    this.finished = true;
    this.say('finish', { km: dec(this.ridden / 1000), avg: dec(this.avg()) }, { prio: 3, ttl: 20 });
  }
  summary() {
    const p = this.pT ? this.pSum / this.pT : 0;
    const out = { date: Date.now(), name: this.route.name, session: this.sessionId, km: this.ridden / 1000, moving: this.moving, total: this.last ? this.last.t - this.t0 : 0,
      avg: this.avg(), max: this.maxV * 3.6, climbed: Math.round(this.climbed),
      eq: p ? speedFor(p, 0, 0, this.mass) * 3.6 : 0 }; // vitesse "sur plat sans vent" : comparable d'une sortie à l'autre
    if (this.testP) out.newCruise = Math.round(cruiseFromFtp(this.testP * 0.95, this.user) * 10) / 10;
    return out;
  }
  // Sauvegarde / reprise si Safari recharge la page
  snapshot() {
    const o = {};
    for (const k of ['d', 'ridden', 'moving', 't0', 'bi', 'blockT', 'blocks', 'k', 'climbed', 'pSum', 'pT', 'tp', 'testP', 'maxV', 'track', 'kmMark', 'drinkT', 'eatT', 'everOn']) o[k] = this[k];
    o.blocks = this.blocks.map(b => ({ ...b, d: b.d === Infinity ? -1 : b.d })); o.flags = [...this.flags];
    return o;
  }
  restore(o) { Object.assign(this, o); this.blocks = o.blocks.map(b => ({ ...b, d: b.d < 0 ? Infinity : b.d })); this.flags = new Set(o.flags); this.onRoute = this.everOn; }
}

// ================= Cycliste virtuel (tests et simulation) =================
export class SimRider {
  constructor(coach, { t = Date.now(), effort = 1 } = {}) { this.c = coach; this.d = 0; this.v = 0; this.t = t; this.effort = effort; this.n = 0; this.stop = 0; }
  step(dt = 1) {
    const c = this.c, r = c.route, m = c.mass, g = gradeAt(r, this.d), pos = pointAt(r, this.d);
    const f = c.zoneNow().f * c.k * this.effort * (1 + 0.12 * Math.sin(this.n / 37));
    let goal = clamp(speedFor(c.ftp * f, g, c.headwind(pos.brg), m), 1.5, 14);
    const h = r.hints.find(x => x.d > this.d); if (h && h.d - this.d < 40) goal = Math.min(goal, 4.5);
    if (this.stop > 0) { this.stop -= dt; goal = 0; }
    this.v += clamp(goal - this.v, -2 * dt, 0.6 * dt);
    this.d = Math.min(r.length, this.d + this.v * dt); this.t += dt * 1000; this.n += dt;
    const p = pointAt(r, this.d), j = () => (Math.random() - 0.5) * 0.00005;
    return { lat: p.lat + j(), lon: p.lon + j(), speed: this.v, acc: 6, alt: eleAt(r, this.d), t: this.t };
  }
}
