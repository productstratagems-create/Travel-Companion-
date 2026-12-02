/**
 * FORENKLING AV EN MÅLT GANGRUTE (ren). Valhalla/Entur-ruta som appen har målt tiden på kan ha hundrevis av punkter; modellen bærer en forenklet linje (Douglas–Peucker, 4 m toleranse,
 * høyst 150 punkter, 5 desimaler ≈ 1 m) som bare brukes til å TEGNE ruta. null når det ikke finnes noen målt rute: da tegnes ingenting (aldri en rett strek mellom to steder, som ville lest som en gangrute).
 */
const MAKS_PUNKTER = 150, TOLERANSE_M = 4, R5 = x => Math.round(x * 1e5) / 1e5;

const gyldig = p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
/** Avstand (m) fra punkt til linjestykket a–b, i lokale meter (ekvirektangulær). */
function avvik(p, a, b, k) {
  const ax = a[1] * k, ay = a[0] * 111_320, bx = b[1] * k, by = b[0] * 111_320, px = p[1] * k, py = p[0] * 111_320, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function dp(p, tol, k) {
  const behold = new Uint8Array(p.length); behold[0] = behold[p.length - 1] = 1; const stakk = [[0, p.length - 1]];
  while (stakk.length) { const [s, e] = stakk.pop(); let maks = 0, idx = -1; for (let i = s + 1; i < e; i++) { const d = avvik(p[i], p[s], p[e], k); if (d > maks) { maks = d; idx = i; } } if (idx >= 0 && maks > tol) { behold[idx] = 1; stakk.push([s, idx], [idx, e]); } }
  return p.filter((_, i) => behold[i]);
}
/** @param punkter [[lat, lon], …] @returns [[lat, lon], …] forenklet (≥ 2 punkter) eller null */
export function forenkleRute(punkter) {
  if (!Array.isArray(punkter)) return null;
  const p = punkter.filter(gyldig).map(x => [x[0], x[1]]); if (p.length < 2) return null;
  const k = 111_320 * Math.cos(p[0][0] * Math.PI / 180);
  let tol = TOLERANSE_M, r = dp(p, tol, k); while (r.length > MAKS_PUNKTER && tol < 500) { tol *= 1.6; r = dp(p, tol, k); }   // for mange punkter: grovere toleranse til det passer
  return r.map(x => [R5(x[0]), R5(x[1])]);
}
