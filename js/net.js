// Services gratuits, sans clé : BRouter (itinéraires vélo), Géoplateforme IGN (adresses), Open-Meteo (vent)
import { prepareRoute, destination, hav, pointAt } from './core.js';
export const PROFILES = { fastbike: 'Vélo de route', trekking: 'Petites routes et voies vertes', gravel: 'Gravel, chemins compris' };
export async function fetchRoute(points, profile = 'fastbike', name) { // points : [[lat, lon]]
  const q = points.map(([a, b]) => `${b.toFixed(5)},${a.toFixed(5)}`).join('|');
  const url = `https://brouter.de/brouter?lonlats=${encodeURIComponent(q)}&profile=${profile}&alternativeidx=0&format=geojson&timode=2`;
  let j;
  // Le serveur public coupe parfois une requête quand il est chargé : on relance.
  for (let n = 0; !j; n++) {
    let txt = '';
    try { txt = await (await fetch(url, { signal: AbortSignal.timeout(30000) })).text(); j = JSON.parse(txt); }
    catch {
      if (/not mapped|position/.test(txt)) throw new Error("Un des points est trop loin d'une route.");
      if (n >= 4) throw new Error("Le calcul d'itinéraire n'a pas répondu. Réessaie dans un instant.");
      await new Promise(r => setTimeout(r, 800 * (n + 1)));
    }
  }
  const f = j.features[0];
  return prepareRoute({ name, coords: f.geometry.coordinates, hints: (f.properties.voicehints || []).map(h => ({ i: h[0], cmd: h[1], exit: h[2] })) });
}
// Un point tombé au fond d'un cul-de-sac est ramené à l'embranchement
function despur(route, pts) {
  return pts.map((p, i) => {
    if (!i || i === pts.length - 1) return p;
    let b = 0, m = 1e9; route.pts.forEach((q, k) => { const d = hav(p[0], p[1], q.lat, q.lon); if (d < m) { m = d; b = k; } });
    const c = route.pts[b].d; let x = 0;
    while (x < 4000 && c - x - 20 > 0 && c + x + 20 < route.length) { const u = pointAt(route, c - x - 20), v = pointAt(route, c + x + 20); if (hav(u.lat, u.lon, v.lat, v.lon) > 15) break; x += 20; }
    const q = pointAt(route, Math.max(0, c - x)); return [q.lat, q.lon];
  });
}
// Boucle : quatre points sur un cercle, ajustés jusqu'à la bonne distance
export async function makeLoop(start, km, brg, profile, step = () => {}) {
  let R = km * 1000 / (2 * Math.PI * 1.3), r, pts;
  for (let n = 0; n < 3; n++) {
    const c = destination(...start, brg, R);
    pts = [start, ...[-108, -36, 36, 108].map(a => destination(...c, brg + a, R)), [...start]];
    r = await fetchRoute(pts, profile);
    const q = r.length / 1000 / km; // on vise un peu long : enlever les culs-de-sac raccourcit
    if (q > 0.98 && q < 1.22) break;
    R *= 1.1 / q; step('Je règle la distance…');
  }
  const clean = despur(r, pts);
  if (clean.some((p, i) => hav(...p, ...pts[i]) > 300)) { step("J'enlève les culs-de-sac…"); pts = clean; r = await fetchRoute(pts, profile); }
  return { r, pts };
}
export async function geocode(q) {
  const j = await (await fetch(`https://data.geopf.fr/geocodage/search?limit=5&q=${encodeURIComponent(q)}`)).json();
  return (j.features || []).map(f => ({ label: f.properties.label, ctx: f.properties.context, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }));
}
export async function fetchWind(lat, lon) {
  const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=wind_speed_10m,wind_direction_10m,temperature_2m`, { signal: AbortSignal.timeout(8000) })).json();
  return { speed: j.current.wind_speed_10m, from: j.current.wind_direction_10m, temp: j.current.temperature_2m };
}
export const encodePlan = p => btoa(unescape(encodeURIComponent(JSON.stringify(p)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decodePlan = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export function toGpx(name, pts) { // pts : [[lat, lon, ele, tSec?]]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Coach velo" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(name)}</name><type>cycling</type><trkseg>\n` +
    pts.map(([a, b, e, t]) => `<trkpt lat="${a}" lon="${b}">${e != null ? `<ele>${Math.round(e * 10) / 10}</ele>` : ''}${t ? `<time>${new Date(t * 1000).toISOString()}</time>` : ''}</trkpt>`).join('\n') + '\n</trkseg></trk></gpx>';
}
export function parseGpx(txt) {
  const x = new DOMParser().parseFromString(txt, 'text/xml');
  let p = [...x.getElementsByTagName('trkpt')]; if (!p.length) p = [...x.getElementsByTagName('rtept')];
  if (p.length < 2) throw new Error('Ce fichier GPX ne contient pas de tracé.');
  return prepareRoute({ name: x.getElementsByTagName('name')[0]?.textContent || 'GPX importé',
    coords: p.map(n => [+n.getAttribute('lon'), +n.getAttribute('lat'), n.getElementsByTagName('ele')[0] ? +n.getElementsByTagName('ele')[0].textContent : NaN]) });
}
export function download(name, text, type = 'application/gpx+xml') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
