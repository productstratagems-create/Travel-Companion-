/**
 * PRIKKEN GLIR MELLOM GPS-FIKSENE (v1.218.789) — kjøremodus. GPS gir en ny fiks ca. hvert sekund, men bilen beveger seg jevnt; en prikk som hopper leses som et rykk.
 * Utprøvd metode (Google/Apple/Mapbox): dead reckoning (siste fiks ført videre langs fart og kurs) + visuell glatting (prikken glir mot estimatet, ny fiks korrigerer jevnt).
 * Ikke kartsnapping til vei: det er et navigasjonsprodukt. «Si hva du ikke vet»: fremskrivingen har et tak (`GLID_VINDU_MS`) og stopper uten fart/kurs/fersk fiks;
 * da står prikken der den er. Tallene er hypoteser, ikke målt på ekte turer. Ren (ingen DOM); løkka får klokke og rAF inn.
 */
import { projectOnPath, pointAtDistance } from './path.js';

export const GLID_VINDU_MS = 4000;      // lengst vi fører en fiks videre uten ny måling
export const GLID_MIN_FART_MS = 2.5;    // under dette (gange, stillstand) glir ingenting
export const GLID_BLEND_MS = 500;       // ny fiks korrigeres over så lang tid (ca. 95 %)
export const GLID_FPS = 30;
export const GLID_SNAP_M = 50;          // lenger unna enn dette er ikke glidning, men et hopp

/** Så nær traseen regnes du som på den (samme tall som Underveis bruker for skinner). Lenger unna: rett fram, som uten trasé. */
export const GLID_TRASE_M = 50;

const M_PER_GRAD = 111_320;
const rad = g => g * Math.PI / 180;
const avst = (a, b) => { const dy = (b.lat - a.lat) * M_PER_GRAD, dx = (b.lon - a.lon) * M_PER_GRAD * Math.cos(rad(a.lat)); return Math.hypot(dx, dy); };

/** Hvor er du nå? Siste fiks ført videre langs kursen, med tak. null når appen ikke kan stå inne for det. */
export function glidMål({ fiks, fartMS, kursGrader, nå, trase = null }) {
  if (!fiks || !Number.isFinite(fiks.lat) || !Number.isFinite(fiks.lon) || !Number.isFinite(fiks.at) || !Number.isFinite(nå)) return null;
  if (!Number.isFinite(fartMS) || fartMS < GLID_MIN_FART_MS) return null;
  const alder = Math.min(Math.max(0, nå - fiks.at), GLID_VINDU_MS) / 1000;   // framtidig fiks (klokkeskjev) flytter ikke bakover
  const d = fartMS * alder;
  // LANGS TRASEEN (v1.218.848): i en sving fører rett fram prikken av veien, og neste måling drar den tilbake. Måles på nytt bare ved ny fiks.
  const på = trase && trase.length > 1 ? _påTrase(fiks, trase) : null;
  if (på) { const q = pointAtDistance(trase, på.along + d); return { lat: q.lat, lon: q.lon }; }
  if (!Number.isFinite(kursGrader)) return null;
  return { lat: fiks.lat + d * Math.cos(rad(kursGrader)) / M_PER_GRAD, lon: fiks.lon + d * Math.sin(rad(kursGrader)) / (M_PER_GRAD * Math.cos(rad(fiks.lat))) };
}

let _sist = { lat: null, lon: null, trase: null, p: null };
function _påTrase(f, trase) {
  if (_sist.trase !== trase || _sist.lat !== f.lat || _sist.lon !== f.lon) _sist = { lat: f.lat, lon: f.lon, trase, p: projectOnPath(f, trase, 0) };
  return _sist.p && _sist.p.dist <= GLID_TRASE_M ? _sist.p : null;
}

/** Ett steg mot målet: eksponentiell glatting (aldri forbi), hopp når målet er for langt unna. */
export function glidSteg({ vist, mål, dt, blendMs = GLID_BLEND_MS }) {
  if (!mål || !(dt > 0)) return { lat: vist.lat, lon: vist.lon };
  if (avst(vist, mål) > GLID_SNAP_M) return { lat: mål.lat, lon: mål.lon };
  const a = 1 - Math.exp(-dt * 3 / blendMs);
  return { lat: vist.lat + (mål.lat - vist.lat) * a, lon: vist.lon + (mål.lon - vist.lon) * a };
}

/**
 * Løkka. `hent()` gir målet (eller null: prikken står), `sett(p)` flytter prikken. Stopper ved `stopp()`; gjør ingenting i skjult fane eller ved «reduser bevegelse».
 * @returns {{stopp:()=>void, vist:()=>{lat:number,lon:number}}}
 */
export function startGlid({ start, hent, sett, nå = () => Date.now(), raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null,
  caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : () => {}, skjult = () => typeof document !== 'undefined' && document.hidden,
  redusert = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches } = {}) {
  let vist = { lat: start.lat, lon: start.lon }, id = null, sist = null, av = false;
  const minMs = 1000 / GLID_FPS - 4;
  const bilde = () => {
    if (av) return;
    const t = nå();
    if (!redusert && !skjult() && (sist == null || t - sist >= minMs)) {
      const mål = hent();
      const dt = sist == null ? 0 : Math.min(t - sist, 100);
      sist = t;
      if (mål) { vist = glidSteg({ vist, mål, dt: dt || 1000 / GLID_FPS, blendMs: GLID_BLEND_MS }); sett(vist); } else vist = vist;
    }
    id = raf ? raf(bilde) : null;
  };
  if (raf) id = raf(bilde);
  return { aktiv: !!raf && !redusert, stopp() { av = true; if (id != null) caf(id); }, vist: () => vist };
}
