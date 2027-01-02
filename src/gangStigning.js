/**
 * BAKKENE PÅ VEIEN TIL STOPPET (v1.218.846). Gangtiden var lengde delt på fart, som om alt var flatt; opp en bratt gate ble «gå senest» for sent.
 * Ren: fra gangruta og høydene langs den til en profil som sier, for hvert punkt, hvor mye bakken legger til på RESTEN av turen.
 * Tillegget er i METER FLAT VEI, så gangfarten din fortsatt bestemmer minuttene og lengden på skjermen aldri endres.
 */
import { metresBetween } from './haversine.js';

/** Avstand mellom høydepunktene, og taket på antallet: på lange turer blir det lengre mellom dem. */
export const PUNKT_M = 10, PUNKT_MAKS = 150;
/** Stigningen regnes over så lange stykker; kortere gir støy, ikke bakke. */
const STYKKE_M = 30;
/** Topper og søkk smalere enn dette er en bru, en undergang eller en skjæring: høydene gjelder bakken, ikke veien du går på. */
const BRU_M = 120;
/** Under dette er det flatt, over dette er det en feil i høydene (eller en trapp) og regnes ikke som brattere. */
const FLAT = 0.02, BRATTEST = 0.4;
/** Så mye må det stige igjen før Gangruta sier det. */
export const OPP_VIS_M = 20;

/** Punkter med jevn avstand langs ruta ([lat, lon]), alltid med start og slutt. */
export function punkterLangs(rute) {
  const p = (rute || []).filter(x => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1]));
  if (p.length < 2) return [];
  const cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + metresBetween({ lat: p[i - 1][0], lon: p[i - 1][1] }, { lat: p[i][0], lon: p[i][1] }));
  const total = cum[cum.length - 1];
  if (!(total > 0)) return [];
  const n = Math.min(PUNKT_MAKS, Math.max(2, Math.round(total / PUNKT_M) + 1)), ut = [];
  for (let k = 0, i = 1; k < n; k++) {
    const m = total * k / (n - 1);
    while (i < p.length - 1 && cum[i] < m) i++;
    const t = cum[i] > cum[i - 1] ? (m - cum[i - 1]) / (cum[i] - cum[i - 1]) : 0;
    ut.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, m]);
  }
  return ut;
}

/** Hvor mange ganger lengre tid bakken tar enn flat vei (Toblers gangfunksjon). Aldri under 1: nedover skal aldri gi senere «gå senest». */
export function bakkeFaktor(stigning) {
  if (!Number.isFinite(stigning) || Math.abs(stigning) < FLAT) return 1;
  const s = Math.max(-BRATTEST, Math.min(BRATTEST, stigning));
  return Math.max(1, Math.exp(3.5 * (Math.abs(s + 0.05) - 0.05)));
}

const glidende = (z, r, velg) => z.map((_, i) => velg(...z.slice(Math.max(0, i - r), i + r + 1)));
/** Fyller smale søkk (bru) og tar bort smale topper (undergang); en jevn bakke er uendret. */
function utenBruer(z, r) {
  if (r < 1) return z;
  // Endene forlenges flatt; ellers kappes de siste høydemetrene i en jevn bakke.
  const n = z.length, k = 2 * r;
  const fylt = glidende(glidende([...Array(k).fill(z[0]), ...z, ...Array(k).fill(z[n - 1])], r, Math.max), r, Math.min);
  return glidende(glidende(fylt, r, Math.min), r, Math.max).slice(k, k + n);
}

/**
 * Profilen: [lat, lon, tillegg, opp] per stykke, der `tillegg` (meter flat vei) og `opp` (høydemeter) gjelder fra punktet og fram til stoppet.
 * null når høydene mangler for mer enn hvert femte punkt: da vet vi ikke, og gangtiden er som før.
 */
export function lagProfil(punkter, høyder) {
  const n = punkter.length;
  if (n < 2 || !høyder || høyder.length !== n) return null;
  const kjent = høyder.map((h, i) => Number.isFinite(h) ? i : -1).filter(i => i >= 0);
  if (kjent.length < 2 || kjent.length < n * 0.8) return null;
  const z = høyder.map((h, i) => {
    if (Number.isFinite(h)) return h;
    const a = kjent.filter(k => k < i).pop(), b = kjent.find(k => k > i);
    if (a == null) return høyder[b];
    return b == null ? høyder[a] : høyder[a] + (høyder[b] - høyder[a]) * (i - a) / (b - a);
  });
  const steg = punkter[n - 1][2] / (n - 1), jevn = utenBruer(z, Math.round(BRU_M / 2 / steg));
  const hopp = Math.max(1, Math.round(STYKKE_M / steg)), idx = [];
  for (let i = 0; i < n - 1; i += hopp) idx.push(i);
  idx.push(n - 1);
  const ut = [];
  let tillegg = 0, opp = 0;
  for (let k = idx.length - 1; k >= 0; k--) {
    if (k < idx.length - 1) {
      const a = idx[k], b = idx[k + 1], m = punkter[b][2] - punkter[a][2], dz = jevn[b] - jevn[a];
      if (m > 0) { tillegg += m * (bakkeFaktor(dz / m) - 1); if (Math.abs(dz / m) >= FLAT) opp += Math.max(0, Math.min(dz, m * BRATTEST)); }
    }
    ut.unshift([+punkter[idx[k]][0].toFixed(5), +punkter[idx[k]][1].toFixed(5), Math.round(tillegg), Math.round(opp)]);
  }
  return ut;
}

/** Nærmeste punkt i en profil, og hvor langt unna det er. */
export function nærmestIProfil(profil, pos) {
  let best = null;
  for (const p of profil) {
    const d = metresBetween(pos, { lat: p[0], lon: p[1] });
    if (!best || d < best.d) best = { d, tillegg: p[2], opp: p[3] };
  }
  return best;
}
