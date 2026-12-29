/**
 * BIL-MODUS, ETAPPE 2 (v1.218.653): behovene du har i bilen — drivstoff, lading, mat, kaffe, dagligvare, shopping — som de tre nærmeste stedene FORAN deg.
 * Luftlinje, ikke kjøretid, og ingen «beste»-dom: bare nærmest. Kjenner appen ikke kjøreretningen, står «rundt deg», ikke «foran». Ren; sammensettingen står i src/views/auto.js.
 */
import { esc } from './ui/fmt.js';
import { kategorierForGruppe } from './stedsgrupper.js';
import { haver } from './haversine.js';

const gruppeKat = kategorierForGruppe;   // aktive + utfasede (v1.218.759): kaffe/dagligvare/butikker er utfaset i grensesnittet, ikke i bil
/** Behovene, i fast rekkefølge. Mat/kaffe/dagligvare/butikker bruker samme kategorier som «steder ved stoppet» (én definisjon). */
export const BIL_BEHOV = Object.freeze([
  { id: 'drivstoff', emoji: '⛽', tekst: 'Drivstoff', kat: ['service.vehicle.fuel'], navnløse: true },
  { id: 'lading', emoji: '🔌', tekst: 'Lading', kat: ['service.vehicle.charging_station'], navnløse: true },
  { id: 'mat', emoji: '🍽', tekst: 'Mat', kat: gruppeKat('mat') },
  { id: 'kaffe', emoji: '☕', tekst: 'Kaffe', kat: gruppeKat('kaffe') },
  { id: 'dagligvare', emoji: '🛒', tekst: 'Dagligvare', kat: gruppeKat('dagligvare') },
  { id: 'butikker', emoji: '🛍', tekst: 'Shopping', kat: gruppeKat('butikker') },
]);
export const RADIUS_STIGE_M = Object.freeze([3000, 10000, 25000]);   // stopper ved første radius med treff: skalerer med tettheten (by → bygd)
export const SEKTOR_GRADER = 60, MIN_SEGMENT_M = 50;

const rad = d => d * Math.PI / 180;
/** Peilingen (0–360°, nord = 0) fra a til b. Ren. */
export function peiling(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat)), x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
/** Kjøreretningen fra sporet: siste fiks mot en tidligere fiks minst MIN_SEGMENT_M unna. null når den ikke kan sies (stått stille, for få fikser). Ren. */
export function kjøreretning(spor) {
  const s = Array.isArray(spor) ? spor.filter(f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon)) : [];
  if (s.length < 2) return null;
  const sist = s[s.length - 1];
  for (let i = s.length - 2; i >= 0; i--) if (haver(s[i].lat, s[i].lon, sist.lat, sist.lon) >= MIN_SEGMENT_M) return peiling(s[i], sist);
  return null;
}
const vinkelAvvik = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/**
 * De `maks` nærmeste stedene innenfor ±`sektor`° av kjøreretningen; uten retning de nærmeste rundt deg. `foran` sier hva listen er.
 * @returns {{steder:object[], foran:boolean}}
 */
export function forranSteder(steder, pos, retning, { maks = 3, sektor = SEKTOR_GRADER } = {}) {
  const m = (Array.isArray(steder) ? steder : []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon))
    .map(s => ({ ...s, avstM: haver(pos.lat, pos.lon, s.lat, s.lon), pei: peiling(pos, s) }));
  const foran = Number.isFinite(retning);
  const v = (foran ? m.filter(s => s.avstM < 30 || vinkelAvvik(s.pei, retning) <= sektor) : m).sort((a, b) => a.avstM - b.avstM).slice(0, maks);
  return { steder: v, foran };
}
export const avstandTekst = (m, foran) => 'ca. ' + (m < 950 ? Math.max(50, Math.round(m / 50) * 50) + ' m' : (m < 10000 ? (m / 1000).toFixed(1).replace('.', ',') : Math.round(m / 1000)) + ' km') + (foran ? ' foran' : '');
export const kartLenke = s => 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat.toFixed(6) + ',' + s.lon.toFixed(6);

/** Chip-raden + resultatet. `res`: null (ikke valgt) | {status:'henter'} | {status:'feil'} | {status:'ok', steder, foran, radiusM}. Ren. */
export function bilBehovHtml({ valgt = null, res = null, valgtSted = null } = {}) {
  const chips = '<div class="bil-chips" role="group" aria-label="Hva trenger du?">' + BIL_BEHOV.map(b => '<button type="button" class="bil-chip' + (b.id === valgt ? ' valgt' : '') + '" data-bil-behov="' + b.id + '" aria-pressed="' + (b.id === valgt) + '"><span aria-hidden="true">' + b.emoji + '</span> ' + esc(b.tekst) + '</button>').join('') + '</div>';
  if (!valgt) return chips;
  let inn;
  if (!res || res.status === 'henter') inn = '<div class="bil-res-tekst">Leter …</div>';
  else if (res.status === 'feil') inn = '<div class="bil-res-tekst">Kunne ikke hente steder nå' + (res.grunn ? ' (' + esc(res.grunn) + ')' : '') + '.</div><button type="button" class="bil-knapp" data-bil-igjen="1">Prøv igjen</button>';
  else if (!res.steder.length) inn = '<div class="bil-res-tekst">Fant ingen ' + (res.foran ? 'foran deg' : 'rundt deg') + ' innen ' + Math.round(res.radiusM / 1000) + ' km.</div>';
  else inn = (res.foran ? '' : '<div class="bil-res-tekst">Viser nærmeste rundt deg — retningen din er ikke kjent ennå.</div>')
    + res.steder.map((s, i) => '<a class="bil-sted' + (i === valgtSted ? ' valgt' : '') + '" data-bil-i="' + i + '" href="' + esc(kartLenke(s)) + '" target="_blank" rel="noopener"><b>' + esc(s.name) + '</b><span>' + esc(avstandTekst(s.avstM, res.foran)) + (s.hours && s.hours.label ? ' · ' + esc(s.hours.label) : '') + '</span></a>').join('');
  return chips + '<div class="bil-res" aria-live="polite">' + inn + '</div>';
}

/** Kartet for bil-modus (v1.218.656): nålene er de samme (opptil) tre stedene som lista, ingen flere. Rammen = deg + nålene (kartregel: tema = deg + det du valgte). Nøkkelen endres bare når settet eller valget endres, ikke ved hver GPS-flytting. */
export function bilKartFra({ valgt, res, pos } = {}) {
  const b = BIL_BEHOV.find(x => x.id === valgt);
  if (!b || !res || res.status !== 'ok' || !pos || !Array.isArray(res.steder) || !res.steder.length) return null;
  const nåler = res.steder.map((s, i) => ({ i, name: s.name, lat: s.lat, lon: s.lon, avstM: s.avstM })).filter(n => Number.isFinite(n.lat) && Number.isFinite(n.lon));
  if (!nåler.length) return null;
  return { id: b.id, emoji: b.emoji, nåler, ramme: [[pos.lat, pos.lon], ...nåler.map(n => [n.lat, n.lon])], nøkkel: b.id + ':' + nåler.map(n => n.lat.toFixed(4) + ',' + n.lon.toFixed(4)).join(';') };
}
