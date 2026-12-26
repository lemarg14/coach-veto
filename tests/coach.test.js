import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Coach, SimRider, prepareRoute, SESSIONS, speedFor, powerFor, splice, destination, pointAt, buildSession, estimate, DEFAULT_USER, cruiseFromFtp, ftpOf } from '../js/core.js';
import { PHRASES } from '../js/phrases.js';
const verbose = process.argv.includes('-v');
const only = process.argv.find(a => SESSIONS[a]); // ex. : node tests/coach.test.js seuil -v
const f = JSON.parse(fs.readFileSync(new URL('./suisse-normande.json', import.meta.url))).features[0];
const mk = () => prepareRoute({ name: 'Test', coords: f.geometry.coordinates, hints: f.properties.voicehints.map(h => ({ i: h[0], cmd: h[1], exit: h[2] })) });
const route = mk();
console.log(`Parcours : ${(route.length / 1000).toFixed(1)} km (BRouter ${f.properties['track-length'] / 1000}), D+ ${route.ascent.toFixed(0)} m (BRouter ${f.properties['filtered ascend']}), ${route.climbs.length} montées, ${route.hints.length} indications`);
for (const c of route.climbs) console.log(`  montée km ${(c.start / 1000).toFixed(1)} : ${c.len} m à ${(c.grade * 100).toFixed(1)} %`);
assert(Math.abs(route.length - f.properties['track-length']) < 200);
for (const g of [-0.02, 0, 0.05, 0.1]) { const v = speedFor(180, g, 1, 86); assert(Math.abs(powerFor(v, g, 1, 86) - 180) < 1); }
assert(Math.abs(cruiseFromFtp(ftpOf(DEFAULT_USER), DEFAULT_USER) - 25) < 0.1);

function run(session, { effort = 1, wind = { speed: 20, from: 220 }, hook, user = {} } = {}) {
  const log = []; let rider;
  const c = new Coach({ route: mk(), session, wind, user, emit: m => log.push({ ...m, t: rider.t / 1000, d: c.d, v: c.v, g: c.grade }), onOff: p => hook?.off?.(c, p, rider) });
  rider = new SimRider(c, { t: 1.8e12, effort }); const t0 = rider.t / 1000;
  let n = 0, worst = 0, still = 0;
  while (!c.finished && n++ < 40000) { const fix = rider.step(1); c.update(hook?.fix ? hook.fix(fix, n, rider) : fix); if (!hook) { worst = Math.max(worst, Math.abs(c.d - rider.d)); if (c.stopped) still++; } }
  if (verbose) for (const m of log) { const s = m.t - t0; console.log(`${String(Math.floor(s / 60)).padStart(3)}:${String(Math.round(s % 60)).padStart(2, '0')} km${(m.d / 1000).toFixed(1)} [${m.mood}] ${m.text}`); }
  return { c, log, n, worst, still };
}
for (const id of only ? [only] : Object.keys(SESSIONS)) {
  const { c, log, worst, still } = run(id);
  assert(worst < 60, `${id} : position fausse de ${worst.toFixed(0)} m`); // y compris aller-retour sur la même route
  assert(still === 0, `${id} : ${still} s de fausse pause`);
  assert(c.finished, id + ' ne finit pas');
  assert(!log.some(m => /undefined|NaN|Infinity|\{/.test(m.text)), 'texte cassé');
  assert(!log.some(m => m.key === 'off'), id + ' : faux hors-parcours');
  assert(Math.abs(c.ridden / route.length - 1) < 0.03, `${id} : ${c.ridden} m comptés`);
  // le coach communique : verdicts réguliers, chiffres justes, phrases cohérentes
  const V = log.filter(m => /^(too_|warm_ok|on_target|back_target|climb_(ok|fast|slow)|headwind)/.test(m.key));
  for (const m of V) { assert(Math.abs(m.cur - m.v * 3.6) < 1, `${m.text} (réel ${(m.v * 3.6).toFixed(1)})`); assert(m.lo < m.hi && m.hi - m.lo < 9, m.text);
    if (/on_target|back_target|climb_ok/.test(m.key)) assert(m.cur >= m.lo && m.cur <= m.hi, m.text);
    if (/fast/.test(m.key)) assert(m.cur > m.hi, m.text); if (/slow/.test(m.key)) assert(m.cur < m.lo, m.text); }
  if (id !== 'trente' && id !== 'sprints') assert(V.length >= c.moving / 60 / 8, `${id} : seulement ${V.length} verdicts`);
  // chaque vrai virage est annoncé avant d'y arriver
  const near = log.filter(m => m.key.startsWith('turn_near')).length;
  assert(near >= route.hints.length * 0.85, `${id} : ${near} annonces pour ${route.hints.length} virages`);
  // aucun effort lancé en pleine descente
  assert(!log.some(m => /b_(threshold|vo2|sprint|tempo)/.test(m.key) && m.g < -0.05), id + ' : effort en descente');
  const per = log.length / (c.moving / 60);
  console.log(`${id.padEnd(10)} ${(c.moving / 60).toFixed(0)} min, moy ${c.avg().toFixed(1)}, ${log.length} messages (${per.toFixed(1)}/min), ${V.length} verdicts, blocs ${c.bi + 1}/${c.blocks.length}, eq ${c.summary().eq.toFixed(1)}`);
  if (id === 'test') assert(c.summary().newCruise > 20 && c.summary().newCruise < 32, 'test : ' + c.summary().newCruise);
}
if (only) process.exit(0);
// trop fort / trop mou -> le bon conseil
assert(run('endurance', { effort: 1.6 }).log.some(m => m.key === 'too_fast'), 'aucun "trop vite"');
assert(run('seuil', { effort: 0.6 }).log.some(m => m.key === 'too_slow_hard'), 'aucun "relance"');
// arrêt de 60 s : le chrono se met en pause
{ const a = run('plaisir', { hook: { fix: (x, n, r) => { if (n === 900) r.stop = 60; return x; } } });
  assert(a.log.some(m => m.key === 'stop') && a.log.some(m => m.key === 'go'), 'pause non détectée');
  assert(a.c.summary().total - a.c.moving > 40); }
// sortie de parcours : alerte + recalcul
{ let called = 0, out = 0;
  const a = run('plaisir', { hook: {
    fix: (x, n) => { if (n > 600 && n < 640 && !called) { const [la, lo] = destination(x.lat, x.lon, pointAt(route, 0).brg + 90, 150); out++; return { ...x, lat: la, lon: lo }; } return x; },
    off: (c, p, r) => { called++; const at = r.d + 200; const q = pointAt(c.route, r.d), z = pointAt(c.route, at);
      const det = prepareRoute({ coords: [[q.lon, q.lat, 50], [z.lon, z.lat, 50]], hints: [] }); c.setRoute(splice(c.route, det, at)); r.d = 0; } } });
  assert(called === 1 && a.c.finished && a.log.some(m => m.key === 'rerouted'), 'recalcul KO ' + called); }
// GPS coupé 60 s ; reprise après rechargement
{ let skip; const a = run('plaisir', { hook: { fix: (x, n) => (n > 500 && n < 560 ? { ...x, acc: 500 } : x) } });
  assert(a.log.some(m => m.key === 'gps_gap') && a.c.finished);
  const s = JSON.parse(JSON.stringify(a.c.snapshot())), b = new Coach({ route: mk() }); b.restore(s); assert(b.ridden === a.c.ridden && b.block.d === Infinity); }
// durées courtes : toutes les séances se construisent
for (const id in SESSIONS) for (const T of [900, 3600, 14400]) assert(buildSession(id, T).at(-1).d === Infinity);
console.log(`${Object.values(PHRASES).reduce((s, p) => s + p.t.length, 0)} phrases. TOUT EST OK`);
