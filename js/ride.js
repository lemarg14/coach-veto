import { Coach, SimRider, SESSIONS, DEFAULT_USER, BLOCK_NAMES, ZONES, prepareRoute, splice, sayTurn, clamp } from './core.js';
import { fetchRoute, fetchWind, makeLoop, decodePlan, parseGpx, toGpx, download } from './net.js';
import { drawProfile } from './profile.js';
import { phrase } from './phrases.js';
import { Speaker, VOICES, pingStudio } from './speaker.js';
const $ = id => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('cv.' + k)); if (v === null) localStorage.removeItem('cv.' + k); else localStorage.setItem('cv.' + k, JSON.stringify(v)); return true; } catch { return null; } };
const TILES = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
const SIM = new URLSearchParams(location.search).has('sim');
const user = { ...DEFAULT_USER, ...store('user') }, spk = new Speaker(); Object.assign(spk, { voiceName: store('voice'), mode: store('mode') || 'tel', studio: store('svoice') || 'hugo', code: store('code') || '', audio: $('au') });
let route = null, session = 'plaisir', profile = 'fastbike', coach = null, map, me, line, prof, watch, lock, simT, speedX = 5, saveAt = 0;
const fr = (x, n = 1) => x.toFixed(n).replace('.', ',');
const hms = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, c = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${c}` : `${m}:${c}`; };

// ---- Préparation
const pack = r => ({ n: r.name, c: r.pts.map(p => [+p.lon.toFixed(6), +p.lat.toFixed(6), p.ele]), h: r.hints });
const unpack = o => { const r = prepareRoute({ name: o.n, coords: o.c, hints: [] }); r.hints = o.h; return r; };
function useRoute(r) {
  route = r; $('r-err').textContent = '';
  if (!SIM) { const o = { ...pack(r), s: session, p: profile }; store('route', o); store('lib', [o, ...(store('lib') || []).filter(x => x.n !== o.n)].slice(0, 8)); lib(); }
  $('r-name').textContent = r.name; $('r-info').textContent = `${fr(r.length / 1000)} km, ${Math.round(r.ascent)} m de dénivelé, ${r.climbs.length} montée${r.climbs.length > 1 ? 's' : ''}. Parcours enregistré sur ce téléphone.`;
  $('start').disabled = false; $('start').textContent = SIM ? 'Lancer la simulation' : 'Démarrer'; $('sess').value = session; drawProfile($('s-prof'), r, { axis: false });
}
// Le lien du QR code contient les points de passage ; le téléphone recalcule le même parcours
async function fromLink(txt) {
  const h = String(txt).match(/r=([\w-]+)/); if (!h) throw new Error("Ce n'est pas un lien de parcours Coach vélo.");
  const p = decodePlan(h[1]); session = SESSIONS[p.s] ? p.s : 'plaisir'; profile = p.p; $('r-info').textContent = 'Calcul du parcours…';
  useRoute(await fetchRoute(p.w, p.p, p.n)); scrollTo(0, 0);
}
const oops = e => { $('r-err').textContent = e?.message || 'Ça n\'a pas marché, réessaie.'; if (route) useInfo(); };
const useInfo = () => { $('r-info').textContent = `${fr(route.length / 1000)} km, ${Math.round(route.ascent)} m de dénivelé.`; };
$('paste').onclick = async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch { } if (!/r=/.test(t)) t = prompt('Colle ici le lien du parcours') || ''; if (t) fromLink(t).catch(oops); };
let cam; const camOff = () => { cam?.getTracks().forEach(t => t.stop()); cam = null; $('cam').hidden = true; };
$('camx').onclick = camOff;
$('scan').onclick = async () => {
  try {
    if (!window.jsQR) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'vendor/jsqr.js'; s.onload = ok; s.onerror = ko; document.head.append(s); });
    cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch { return oops(new Error('Caméra indisponible. Utilise « Coller le lien ».')); }
  const v = $('vid'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); v.srcObject = cam; $('cam').hidden = false; await v.play();
  const look = () => { if (!cam) return; if (v.videoWidth) { const k = Math.min(1, 800 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height); const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); if (r && /r=/.test(r.data)) { camOff(); fromLink(r.data).catch(oops); return; } } setTimeout(look, 150); }; look();
};
let turn = 0;
$('loop').onclick = async () => {
  const b = $('loop'), say = m => { b.textContent = m; }; b.disabled = true; $('r-err').textContent = ''; say('Je cherche ta position…');
  try {
    const g = await new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, () => ko(new Error('Position introuvable. Autorise la localisation et réessaie.')), { enableHighAccuracy: true, timeout: 20000 }));
    say('Je trace, 10 à 40 secondes…');
    const km = clamp(+$('lkm').value || 30, 8, 200), { r } = await makeLoop([g.coords.latitude, g.coords.longitude], km, +$('ldir').value + [0, 20, -20, 35, -35][turn++ % 5], profile, say);
    r.name = `Boucle de ${Math.round(r.length / 1000)} km`; useRoute(r); scrollTo(0, 0);
  } catch (e) { oops(e); } finally { b.disabled = false; say('Proposer une boucle'); }
};
function lib() {
  const a = (store('lib') || []).filter(x => x.n !== route?.name); $('lib').innerHTML = '';
  for (const x of a) { const li = document.createElement('li'), b = document.createElement('button'); b.className = 'open'; b.textContent = 'Reprendre : ' + x.n; b.onclick = () => { session = x.s || 'plaisir'; profile = x.p || 'fastbike'; useRoute(unpack(x)); scrollTo(0, 0); }; li.append(b); $('lib').append(li); }
}
async function load() {
  const h = location.hash.match(/r=([\w-]+)/), old = SIM ? null : store('route');
  try {
    if (h) { const p = decodePlan(h[1]); session = SESSIONS[p.s] ? p.s : 'plaisir'; profile = p.p; $('r-name').textContent = p.n; $('r-info').textContent = 'Calcul du parcours…';
      const r = await fetchRoute(p.w, p.p, p.n); useRoute(r); if (!SIM) history.replaceState(null, '', location.pathname); return; }
  } catch (e) { $('r-info').textContent = e.message + ' Recharge la page pour réessayer.'; if (!old) return; }
  if (old) { session = old.s || 'plaisir'; profile = old.p || 'fastbike'; useRoute(unpack(old)); }
  else if (!h) $('r-info').textContent = 'Aucun parcours chargé. Prépare-le sur ton ordinateur et scanne le QR code, ou demande une boucle ici.';
}
$('sess').innerHTML = Object.entries(SESSIONS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
$('sess').onchange = e => { session = e.target.value; if (route && !SIM) store('route', { ...pack(route), s: session, p: profile }); };
$('talk').value = user.talk; $('talk').onchange = e => { user.talk = e.target.value; store('user', user); };
for (const k of ['weight', 'cruise']) { $(k).value = user[k]; $(k).onchange = e => { const v = +e.target.value; if (v >= +e.target.min && v <= +e.target.max) user[k] = v; e.target.value = user[k]; store('user', user); }; }
const voices = () => { const v = spk.voices(); $('voice').innerHTML = '<option value="">Voix par défaut du téléphone</option>' + (v.length ? v.map(x => `<option value="${x.voiceURI}">${x.name.replace(/\(.*$/, '').trim()}, ${x.lang}</option>`).join('') : ''); if (spk.voiceName) $('voice').value = spk.voiceName; };
voices(); if (window.speechSynthesis) speechSynthesis.onvoiceschanged = voices;
$('voice').onchange = e => { spk.voiceName = e.target.value; store('voice', e.target.value); $('tv').click(); };
for (const [id, a, b] of [['tv', 'test_voice', 'test_point'], ['th', 'test_hype']]) $(id).onclick = () => { spk.stop(); spk.unlock(); spk.say({ ...phrase(a), prio: 2, ttl: 20 }); if (b) spk.say({ ...phrase(b), prio: 2, ttl: 20 }); };
$('svoice').innerHTML = Object.entries(VOICES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
$('mode').value = spk.mode; $('svoice').value = spk.studio; $('code').value = spk.code;
async function studio() {
  const on = spk.mode !== 'tel'; $('studio').hidden = !on; $('tel').hidden = on; if (!on) return;
  $('st-m').textContent = 'Vérification…';
  $('st-m').textContent = { ok: 'Voix studio prête.', code: "Entre le code d'accès choisi sur Vercel.", off: "La voix studio n'est pas encore activée sur le site. En attendant, le coach garde la voix du téléphone.", net: 'Pas de réseau : le coach utilisera la voix du téléphone.' }[await pingStudio(spk.code)];
}
$('mode').onchange = e => { spk.mode = e.target.value; store('mode', spk.mode); studio(); };
$('svoice').onchange = e => { spk.studio = e.target.value; store('svoice', spk.studio); $('tv').click(); };
$('code').onchange = e => { spk.code = e.target.value.trim(); store('code', spk.code); studio(); };
studio(); lib();
if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) { $('home').hidden = false; $('home').textContent = "Pour l'installer : bouton Partager de Safari, puis « Sur l'écran d'accueil ». Ouvre ensuite Coach vélo depuis son icône et scanne ton parcours depuis là : l'icône et Safari ne partagent pas leurs données."; }
$('file').onchange = async e => { try { const f = e.target.files[0]; if (f) useRoute(parseGpx(await f.text())); } catch (x) { $('r-info').textContent = x.message; } };
const live = SIM ? null : store('live');
if (live && Date.now() - live.at < 6 * 3600e3) { $('resume').hidden = false; $('resume').onclick = () => { session = live.s; begin(unpack(live.r), live.o); }; }
hist();

// ---- Sortie
$('start').onclick = () => begin(route);
async function begin(r, snap) {
  $('setup').hidden = true; $('go').hidden = false; $('sim').hidden = !SIM; $('msg').textContent = '';
  spk.stop(); spk.unlock(); spk.say({ text: 'Je cherche le GPS.', mood: 'calm', prio: 2, ttl: 5 }); // iOS : la première parole doit suivre un appui
  coach = new Coach({ route: r, session, user, emit: show, onOff: reroute });
  coach.brief = (store('hist') || []).length < 3; if (snap) coach.restore(snap);
  map = L.map('rmap', { zoomControl: false }).setView([r.pts[0].lat, r.pts[0].lon], 16);
  L.tileLayer(TILES, { maxZoom: 18, attribution: '© IGN, OSM' }).addTo(map);
  me = L.circleMarker([r.pts[0].lat, r.pts[0].lon], { radius: 9, color: '#000', weight: 3, fillColor: '#fff', fillOpacity: 1 });
  trace(r); me.addTo(map); wake();
  const p = r.pts[0]; fetchWind(p.lat, p.lon).then(w => { coach.wind = w; }).catch(() => { });
  if (SIM) {
    const rider = new SimRider(coach); rider.d = coach.d; window.__cv = { coach, rider };
    const pick = x => { speedX = x; document.querySelectorAll('#sim button').forEach(b => b.classList.toggle('on', +b.dataset.x === x)); };
    document.querySelectorAll('#sim button').forEach(b => b.onclick = () => pick(+b.dataset.x)); pick(5);
    await new Promise(r => setTimeout(r, 900));
    simT = setInterval(() => { for (let i = 0; i < speedX && !coach.finished; i++) tick(rider.step(1), i < speedX - 1); }, 1000);
  } else {
    if (!navigator.geolocation) return gpsErr({ code: 2 });
    watch = navigator.geolocation.watchPosition(g => tick({ lat: g.coords.latitude, lon: g.coords.longitude, speed: g.coords.speed, alt: g.coords.altitude, acc: g.coords.accuracy, t: g.timestamp }), gpsErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  }
}
function gpsErr(e) { $('n-m').textContent = ''; $('n-t').textContent = e.code === 1 ? 'Localisation refusée. Autorise Safari dans Réglages, Confidentialité, Service de localisation.' : 'Pas encore de signal GPS. Va à ciel ouvert.'; }
function trace(r) { line?.remove(); line = L.polyline(r.pts.map(p => [p.lat, p.lon]), { color: '#ffcd00', weight: 7 }).addTo(map); me?.bringToFront?.(); prof = drawProfile($('rprof'), r, { axis: false }); }
function show(m) { $('msg').textContent = m.text; $('msg').className = m.mood; spk.say(m); }
async function reroute({ lat, lon, d, started }) {
  const c = coach, r = c.route, at = started ? Math.min(r.length - 30, d + 400) : 0;
  if (SIM) return;
  const p = r.pts.find(x => x.d >= at);
  try { const det = await fetchRoute([[lat, lon], [p.lat, p.lon]], profile, r.name); if (c !== coach || !c.off) return; const n = splice(r, det, p.d); c.setRoute(n); trace(n); }
  catch { if (c === coach && c.off && c.once('rf' + Math.floor(Date.now() / 240e3))) c.say('reroute_fail', {}, { prio: 3 }); }
}
const ARR = { 2: 'M34 42V22H12M20 12L10 22l10 10', 5: 'M14 42V22h22M28 12l10 10-10 10', 3: 'M30 42V28L14 12M14 24V12h12', 6: 'M18 42V28l16-16M22 12h12v12', 4: 'M34 42V12L14 32M14 20v12h12', 7: 'M14 42V12l20 20M22 32h12V20', 13: 'M24 44V34M24 34a10 10 0 1 1 10-10M28 20l6 6 6-6', 15: 'M34 42V20a9 9 0 0 0-18 0v18M8 30l8 8 8-8', 1: 'M24 42V8M14 18L24 8l10 10' };
const arrow = c => ARR[c] || ARR[{ 8: 3, 17: 3, 9: 6, 18: 6, 14: 13, 10: 15, 11: 15 }[c] || 1];
function tick(fix, quick) {
  coach.update(fix);
  if (coach.finished) return end();
  if (Date.now() - saveAt > 10000 && !SIM) { saveAt = Date.now(); store('live', { at: Date.now(), s: session, r: pack(coach.route), o: coach.snapshot() }); }
  if (quick || !$('pocket').hidden) return;
  const c = coach, b = c.block, h = c.nextTurn(), v = c.stopped ? 0 : c.v * 3.6;
  $('spd').textContent = Math.round(v);
  $('cap').classList.toggle('off', c.off);
  if (c.off) { $('n-m').textContent = 'Hors parcours'; $('n-t').textContent = 'Recalcul en cours'; $('arr').setAttribute('d', ARR[15]); }
  else if (!c.onRoute) { $('n-m').textContent = ''; $('n-t').textContent = 'Rejoins le parcours'; }
  else { const m = h ? h.d - c.d : c.left; $('n-m').textContent = m > 950 ? fr(m / 1000) + ' km' : Math.max(0, Math.round(m / 10) * 10) + ' m'; const s = h ? sayTurn(h) : "jusqu'à l'arrivée"; $('n-t').textContent = s[0].toUpperCase() + s.slice(1); $('arr').setAttribute('d', arrow(h?.cmd)); }
  const z = c.zoneNow().z, g = Math.round((c.grade || 0) * 100);
  $('tgt').textContent = !c.onRoute || g < -2 ? 'libre' : c.target < 9 ? 'effort ' + ZONES[z].rpe.split('/')[0] : (R => R.lo + '–' + R.hi)(c.range(c.grade, c.head));
  $('slope').textContent = `pente ${g} %`;
  if (b) { const cl = c.climb && b.hills; $('b-n').textContent = (cl ? 'Côte, à fond contrôlé' : BLOCK_NAMES[b.key]) + (b.tot ? ` ${b.n}/${b.tot}` : ''); $('b-t').textContent = b.d === Infinity ? '' : hms(b.d - c.blockT); $('b-b').style.width = b.d === Infinity ? '0' : clamp(c.blockT / b.d * 100, 0, 100) + '%'; }
  $('i-km').textContent = fr(c.ridden / 1000); $('i-left').textContent = fr(c.left / 1000); $('i-avg').textContent = fr(c.avg()); $('i-time').textContent = hms(c.moving);
  me.setLatLng([fix.lat, fix.lon]); map.setView([fix.lat, fix.lon], map.getZoom(), { animate: false }); prof.set(c.onRoute ? c.d : null);
}
$('hard').onclick = () => coach.feel(-0.06); $('easy').onclick = () => coach.feel(0.06); $('rep').onclick = () => spk.repeat();
$('end').onclick = () => { if (confirm('Terminer la sortie ?')) end(); };

// ---- Écran allumé et mode poche
async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && coach && !$('go').hidden) wake(); });
let hold; const pk = $('pocket');
$('pk').onclick = () => { pk.hidden = false; };
pk.addEventListener('pointerdown', e => { e.preventDefault(); clearTimeout(hold); if (e.isPrimary) hold = setTimeout(() => { pk.hidden = true; map.invalidateSize(); }, 2000); });
for (const n of ['pointerup', 'pointercancel']) pk.addEventListener(n, () => clearTimeout(hold));
pk.addEventListener('contextmenu', e => e.preventDefault());

// ---- Bilan
function end() {
  if (watch != null) navigator.geolocation.clearWatch(watch); clearInterval(simT); lock?.release?.().catch(() => { });
  const s = coach.summary(), before = (store('hist') || []).filter(x => x.eq), c = coach;
  if (!SIM) { store('live', null); if (s.km > 1) store('hist', [s, ...(store('hist') || [])].slice(0, 100)); }
  const avgEq = before.slice(0, 5).reduce((a, x) => a + x.eq, 0) / Math.min(5, before.length), diff = s.eq - avgEq;
  pk.hidden = true; $('go').hidden = true; $('done').hidden = false; scrollTo(0, 0);
  $('done').innerHTML = `<h1>${SIM ? 'Fin de la simulation' : 'Sortie terminée'}</h1><div class="sum"><div><b class="num">${fr(s.km)}</b><small>km</small></div><div><b class="num">${hms(s.moving)}</b><small>en roulant</small></div><div><b class="num">${fr(s.avg)}</b><small>km/h de moyenne</small></div><div><b class="num">${s.climbed}</b><small>m grimpés</small></div><div><b class="num">${fr(s.eq)}</b><small>km/h, équivalent plat sans vent</small></div><div><b class="num">${fr(s.max)}</b><small>km/h max</small></div></div>
  <p>L'équivalent plat corrige le relief et le vent : c'est le chiffre à suivre pour voir tes progrès, avec une marge d'erreur puisqu'il est calculé sans capteur.${before.length && s.eq ? ` Face à tes dernières sorties : ${diff >= 0 ? '+' : ''}${fr(diff)} km/h.` : ''}</p>
  ${s.newCruise ? `<p class="note">Résultat du test : allure facile estimée à <b>${fr(s.newCruise)} km/h</b> (réglage actuel : ${fr(user.cruise)}).</p><button id="ap" class="main big">Régler le coach dessus</button>` : ''}
  <button id="g" class="big">Télécharger le GPX</button><p style="color:var(--mute)">Si ton compteur envoie déjà la sortie sur Strava via OneLapFit, pas besoin d'importer ce fichier : tu l'aurais en double.</p><button id="again" class="big">Retour à l'accueil</button>`;
  $('g').onclick = () => download('sortie.gpx', toGpx(s.name, c.track));
  if ($('ap')) $('ap').onclick = () => { user.cruise = clamp(s.newCruise, 12, 42); store('user', user); $('ap').textContent = "C'est réglé"; $('ap').disabled = true; };
  $('again').onclick = () => location.reload();
}
function hist() {
  const a = store('hist') || []; if (!a.length) return;
  $('hist').innerHTML = '<h2>Dernières sorties</h2><table><tr><th>Date</th><th>km</th><th>Moyenne</th><th>Équiv. plat</th></tr>' + a.slice(0, 10).map(x => `<tr><td>${new Date(x.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</td><td>${fr(x.km)}</td><td>${fr(x.avg)}</td><td>${x.eq ? fr(x.eq) : ''}</td></tr>`).join('') + '</table>';
}
load();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
