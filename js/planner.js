import { SESSIONS, DEFAULT_USER, estimate, hav, pointAt } from './core.js';
import { PROFILES, fetchRoute, makeLoop, geocode, encodePlan, toGpx, download } from './net.js';
import { drawProfile } from './profile.js';
const $ = id => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('cv.' + k)); localStorage.setItem('cv.' + k, JSON.stringify(v)); } catch { return null; } };
export const TILES = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
const user = { ...DEFAULT_USER, ...store('user') };
const S = { pts: [], profile: 'fastbike', session: 'plaisir', name: '', route: null, ...store('draft'), route: null };
const map = L.map('map').setView([49.1, -0.45], 11);
L.tileLayer(TILES, { maxZoom: 18, attribution: '© IGN Géoplateforme, itinéraires BRouter / OpenStreetMap' }).addTo(map);
const layer = L.layerGroup().addTo(map); let hover, job = 0;
const err = m => { $('err').textContent = m || ''; };

$('prof-sel').innerHTML = Object.entries(PROFILES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('prof-sel').value = S.profile;
$('ses').innerHTML = Object.entries(SESSIONS).map(([k, s]) => `<label><input type="radio" name="s" value="${k}" ${k === S.session ? 'checked' : ''}><b>${s.name}</b><span>${s.desc}${s.min ? ` Prévois ${s.min} min au moins.` : ''}</span></label>`).join('');
$('weight').value = user.weight; $('cruise').value = user.cruise;

function draw() {
  layer.clearLayers();
  if (S.route) { const ll = S.route.pts.map(p => [p.lat, p.lon]); L.polyline(ll, { color: '#fff', weight: 9, opacity: .9 }).addTo(layer); L.polyline(ll, { color: '#1746d1', weight: 5 }).addTo(layer); }
  S.pts.forEach((p, i) => {
    if (i && i === S.pts.length - 1 && hav(...p, ...S.pts[0]) < 5) return;
    const at = !i && S.route ? [S.route.pts[0].lat, S.route.pts[0].lon] : p; // le départ s'affiche là où la route commence
    const m = L.marker(at, { draggable: true, icon: L.divIcon({ className: 'wp' + (i ? '' : ' first'), html: i ? i : 'D', iconSize: [26, 26] }) }).addTo(layer);
    m.on('dragend', () => { const q = m.getLatLng(), closed = i === 0 && S.pts.length > 2 && hav(...S.pts[0], ...S.pts.at(-1)) < 5; S.pts[i] = [q.lat, q.lng]; if (closed) S.pts[S.pts.length - 1] = [q.lat, q.lng]; compute(); });
  });
  for (const b of ['save', 'gpx', 'simu', 'send']) $(b).disabled = !S.route;
  $('key').hidden = !S.route;
  const r = S.route;
  $('s-km').textContent = r ? (r.length / 1000).toFixed(1).replace('.', ',') : '0'; $('s-up').textContent = r ? Math.round(r.ascent) : '0';
  const t = r ? estimate(r, user).at(-1) / 60 : 0; $('s-t').textContent = `${Math.floor(t / 60)} h ${String(Math.round(t % 60)).padStart(2, '0')}`;
  if (r) drawProfile($('prof'), r, { session: S.session, user, onHover: d => { hover?.remove(); hover = null; if (d != null) { const p = pointAt(r, d); hover = L.circleMarker([p.lat, p.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#1746d1', fillOpacity: 1 }).addTo(map); } } });
  else $('prof').innerHTML = '<p class="hint">Le profil et la place des exercices apparaîtront ici.</p>';
  store('draft', { pts: S.pts, profile: S.profile, session: S.session, name: S.name });
}
async function compute(fit) {
  const me = ++job; err(); S.route = null; draw();
  if (S.pts.length < 2) return;
  $('s-t').textContent = 'calcul…';
  try { const r = await fetchRoute(S.pts, S.profile, S.name || 'Ma sortie'); if (me !== job) return; S.route = r; draw(); map.invalidateSize(); if (fit) map.fitBounds(L.latLngBounds(r.pts.map(p => [p.lat, p.lon])), { padding: [30, 30] }); }
  catch (e) { if (me === job) { draw(); err(e.message); } }
}
map.on('click', e => { S.pts.push([e.latlng.lat, e.latlng.lng]); S.name = ''; compute(); });
$('undo').onclick = () => { S.pts.pop(); compute(); };
$('clear').onclick = () => { S.pts = []; S.name = ''; compute(); };
$('close').onclick = () => { if (S.pts.length > 1 && hav(...S.pts[0], ...S.pts.at(-1)) > 5) { S.pts.push([...S.pts[0]]); compute(); } };
$('prof-sel').onchange = e => { S.profile = e.target.value; compute(); };
$('ses').onchange = e => { S.session = e.target.value; draw(); };
for (const k of ['weight', 'cruise']) $(k).onchange = e => { const v = +e.target.value; if (v >= +e.target.min && v <= +e.target.max) user[k] = v; e.target.value = user[k]; store('user', user); draw(); };
$('sf').onsubmit = async e => {
  e.preventDefault(); if ($('q').value.trim().length < 3) return;
  let r = []; try { r = await geocode($('q').value); } catch { }
  $('res').innerHTML = r.length ? '' : '<li class="hint">Aucun résultat. Essaie le nom de la commune.</li>';
  for (const x of r) { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = `${x.label} (${x.ctx.split(',')[0]})`; b.type = 'button';
    b.onclick = () => { $('res').innerHTML = ''; $('q').value = x.label; S.pts = [[x.lat, x.lon]]; S.name = ''; map.setView([x.lat, x.lon], 13); compute(); }; li.append(b); $('res').append(li); }
};

let turn = 0;
$('loop').onclick = async () => {
  if (!S.pts.length) return err('Choisis un départ : cherche une adresse ou clique sur la carte.');
  const btn = $('loop'), km = Math.max(8, Math.min(200, +$('lkm').value || 35)), start = S.pts[0], brg = +$('ldir').value + [0, 18, -18, 32, -32][turn++ % 5], me = ++job;
  btn.disabled = true; btn.textContent = 'Je cherche, 10 à 30 secondes…'; err();
  try {
    const best = await makeLoop(start, km, brg, S.profile, m => { btn.textContent = m; });
    if (me !== job) return;
    S.pts = best.pts; S.name = `Boucle de ${Math.round(best.r.length / 1000)} km`; best.r.name = S.name; S.route = best.r; draw(); map.invalidateSize();
    map.fitBounds(L.latLngBounds(best.r.pts.map(p => [p.lat, p.lon])), { padding: [30, 30] });
  } catch (e) { err(e.message); } finally { btn.disabled = false; btn.textContent = S.route ? 'Proposer une autre boucle' : 'Proposer une boucle'; }
};

const plan = () => ({ n: S.name || 'Ma sortie', w: S.pts.map(p => p.map(x => +x.toFixed(5))), p: S.profile, s: S.session });
const link = (q = '') => new URL('ride.html', location.href).href.split(/[?#]/)[0] + q + '#r=' + encodePlan(plan());
$('simu').onclick = () => window.open(link('?sim=1'), '_blank');
$('send').onclick = () => {
  if (/iPhone/.test(navigator.userAgent)) { location.href = link(); return; } // déjà sur le téléphone
  const u = link(), local = !location.protocol.startsWith('https');
  $('dlg-t').textContent = local ? "L'app tourne pour l'instant sur ton Mac seulement. Une fois mise en ligne, le QR code à scanner s'affichera ici." : "Sur ton iPhone, ouvre l'app Coach vélo et appuie sur « Scanner le QR code ». Fais-le avec du réseau, avant de partir.";
  $('qr').innerHTML = ''; if (!local) { const q = qrcode(0, 'L'); q.addData(u); q.make(); $('qr').innerHTML = q.createSvgTag({ scalable: true, margin: 2 }); }
  $('copy').onclick = async () => { await navigator.clipboard.writeText(u); $('copy').textContent = 'Lien copié'; setTimeout(() => $('copy').textContent = 'Copier le lien', 1800); };
  $('dlg').showModal();
};
$('x').onclick = () => $('dlg').close();
$('gpx').onclick = () => download((S.name || 'ma-sortie').replace(/[^\p{L}\d]+/gu, '-') + '.gpx', toGpx(S.name || 'Ma sortie', S.route.pts.map(p => [p.lat, p.lon, p.ele])));
$('save').onclick = () => { const n = prompt('Nom du parcours', S.name || 'Ma sortie'); if (!n) return; S.name = n; store('saved', [{ ...plan(), km: Math.round(S.route.length / 1000), up: Math.round(S.route.ascent) }, ...(store('saved') || []).filter(x => x.n !== n)]); list(); };
function list() {
  const a = store('saved') || []; $('saved').innerHTML = a.length ? '' : '<li class="hint">Aucun pour le moment.</li>';
  a.forEach((x, i) => { const li = document.createElement('li'), o = document.createElement('button'), d = document.createElement('button');
    o.className = 'open'; o.textContent = `${x.n}, ${x.km} km, ${x.up} m`; o.onclick = () => { Object.assign(S, { pts: x.w, profile: x.p, session: x.s, name: x.n }); $('prof-sel').value = x.p; document.querySelector(`[name=s][value=${x.s}]`).checked = true; compute(true); };
    d.textContent = 'Supprimer'; d.onclick = () => { if (confirm(`Supprimer « ${x.n} » ?`)) { a.splice(i, 1); store('saved', a); list(); } }; li.append(o, d); $('saved').append(li); });
}
list(); compute(true); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 200); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
