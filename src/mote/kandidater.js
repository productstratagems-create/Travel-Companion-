/**
 * MØTESTEDENE (v1.218.760): små, avgrensede kandidater uten ekstra nettkall. Sentrene fra `SENTRA` (som «mot sentrum» bruker) som ligger innen rekkevidde av ALLE deltakerne,
 * sortert på lengste avstand; pluss steder arrangøren selv legger til. Det geografiske midtpunktet er ikke en kandidat (kravet: ikke anta at det er best) — bare et sammenligningstall i fiksturene.
 * Uten sentre i nærheten (bygd) er listen tom, og appen sier at den ikke vet — arrangøren velger selv.
 */
import { SENTRA } from '../api/centre.js';
import { haver } from '../haversine.js';
import { modusVekt } from '../api/stops.js';

export const REKKEVIDDE_KM = 80;
const km = (a, b) => haver(a.lat, a.lon, b.lat, b.lon) / 1000;

export function sentreForDeltakere(deltakere, { maks = 5, sentra = SENTRA, rekkeviddeKm = REKKEVIDDE_KM } = {}) {
  const ut = [];
  for (const s of sentra) {
    const punkter = Array.isArray(s.punkter) && s.punkter.length ? s.punkter : [{ lat: s.lat, lon: s.lon }];
    punkter.forEach((p, i) => {
      const lengst = Math.max(...deltakere.map(d => km(d.fra, p)));
      if (lengst <= rekkeviddeKm) ut.push({ id: 'sentrum:' + s.by + ':' + i, navn: s.by + (punkter.length > 1 ? ' (punkt ' + (i + 1) + ')' : ''), pos: { lat: p.lat, lon: p.lon }, lengstKm: lengst });
    });
  }
  return ut.sort((a, b) => a.lengstKm - b.lengstKm).slice(0, maks);
}

/** Bare til sammenligning i fiksturer/dokumentasjon — aldri anbefalt. */
export function geografiskMidtpunkt(deltakere) {
  const n = deltakere.length;
  return { lat: deltakere.reduce((s, d) => s + d.fra.lat, 0) / n, lon: deltakere.reduce((s, d) => s + d.fra.lon, 0) / n };
}

/* KANDIDATGENERERING (v1.218.765, rettet v1.218.766). Live (v765): utvalg etter SPREDNING ga ytterkanter og mistet sentrum (gap 9–13 min i tre av fire scenarier). Nå etter ROLLE:
 * sentrum først (aldri bort på avstandsregelen), så det største knutepunktet nær veien mellom deltakerne, så en deltakers eget område, deretter resten. Ingen dom om hva som er best —
 * modellen vurderer; dette er bare hvilke steder som blir prøvd. Én definisjon, brukt av appen og valideringsverktøyet. Stoppoppslaget (`stoppNær`) er injisert (appen: `fetchNearbyStops`). */
export const MAKS_EGNE = 3, MAKS_KNUTEPUNKT = 2, MAKS_SENTRUM = 1, MIN_AVSTAND_M = 600, ANTALL_SØKEPUNKT = 7;
/** Lavere = bedre: bane og T-bane foran trikk foran buss og andre (brukes for egne områder). */
const MODUS_RANG = { rail: 0, metro: 0, tram: 1 };
const rang = s => ((s.mode || s.modus) in MODUS_RANG ? MODUS_RANG[s.mode || s.modus] : 2);
const m = (a, b) => haver(a.lat, a.lon, b.lat, b.lon);
/** Beste stopp i en liste: høyest rang, så nærmest punktet. */
function beste(stopp, punkt) {
  return [...(stopp || [])].filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lon))
    .sort((a, b) => rang(a) - rang(b) || m(a, punkt) - m(b, punkt) || String(a.id).localeCompare(String(b.id)))[0] || null;
}
/** Geokoderen gir én rad per transportmiddel per stopp (`<id>|<modus>`): samle til ett knutepunkt med alle modusene det betjener. */
export function samleKnutepunkt(rader) {
  const per = new Map();
  for (const r of rader || []) {
    if (!Number.isFinite(r.lat) || !Number.isFinite(r.lon)) continue;
    const nøkkel = String(r.id).split('|')[0];
    const e = per.get(nøkkel) || { id: nøkkel, name: r.name, lat: r.lat, lon: r.lon, moduser: [] };
    if (r.mode && !e.moduser.includes(r.mode)) e.moduser.push(r.mode);
    per.set(nøkkel, e);
  }
  return [...per.values()];
}
/** Størst knutepunkt først: transportmiddelvekt (`modusVekt`), så antall moduser, så minst samlet luftlinje til deltakerne (minst omvei — tie-break, ikke «midtpunktet er best»). */
export function rangerKnutepunkt(knutepunkt, deltakere) {
  const sum = k => deltakere.reduce((s, d) => s + m(d.fra, k), 0);
  return [...knutepunkt].sort((a, b) => modusVekt(b.moduser) - modusVekt(a.moduser) || b.moduser.length - a.moduser.length || sum(a) - sum(b) || String(a.id).localeCompare(String(b.id)));
}
/** Søkepunkter langs linja mellom deltakerne. To: ANTALL_SØKEPUNKT likt fordelt mellom dem (ikke endepunktene). Tre eller flere: midten av hvert par og tyngdepunktet (bare et SØKEPUNKT, aldri en kandidat). */
export function søkepunkter(deltakere) {
  const p = deltakere.map(d => d.fra), mix = (a, b, t) => ({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
  if (p.length === 2) return Array.from({ length: ANTALL_SØKEPUNKT }, (_, i) => mix(p[0], p[1], (i + 1) / (ANTALL_SØKEPUNKT + 1)));
  const ut = [];
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) ut.push(mix(p[i], p[j], 0.5));
  if (p.length >= 3) ut.push({ lat: p.reduce((s, x) => s + x.lat, 0) / p.length, lon: p.reduce((s, x) => s + x.lon, 0) / p.length });
  return ut;
}
/** Rekkefølge etter spredning (v765; beholdt, men IKKE brukt av `kandidaterForDeltakere` siden v766 — den ga ytterkanter). */
export function spredningsrekkefølge(liste) {
  const rest = [...liste], ut = [];
  if (!rest.length) return ut;
  const først = rest.findIndex(k => k.gruppe === 'knutepunkt'); ut.push(rest.splice(først >= 0 ? først : 0, 1)[0]);
  while (rest.length) {
    let bi = 0, bv = -1;
    rest.forEach((k, i) => { const v = Math.min(...ut.map(u => m(u.pos, k.pos))); if (v > bv + 1e-6) { bv = v; bi = i; } });
    ut.push(rest.splice(bi, 1)[0]);
  }
  return ut;
}
/**
 * @param stoppNær async (lat, lon) → [{ id, name, lat, lon, mode, dist }]  (appen: fetchNearbyStops)
 * @returns { kandidater:[{id, navn, pos, gruppe:'sentrum'|'knutepunkt'|'egen', hvem?}] i prøverekkefølge, ingenStopp:[navn], tilbakefall:boolean }
 */
export async function kandidaterForDeltakere(deltakere, { stoppNær, sentra = SENTRA, rekkeviddeKm = REKKEVIDDE_KM } = {}) {
  const oppslag = async p => { try { return (await stoppNær(p.lat, p.lon)) || []; } catch { return []; } };
  const ingenStopp = [], egne = [];
  const lagStopp = (gruppe, s, ekstra = {}) => ({ id: gruppe + ':' + s.id, navn: s.name, pos: { lat: s.lat, lon: s.lon }, gruppe, modus: s.mode || null, ...ekstra });
  for (const d of deltakere.slice(0, MAKS_EGNE)) { const s = beste(await oppslag(d.fra), d.fra); if (s) egne.push(lagStopp('egen', s, { hvem: d.navn })); else ingenStopp.push(d.navn); }
  const rader = [];
  for (const p of søkepunkter(deltakere)) rader.push(...await oppslag(p));
  const hubber = rangerKnutepunkt(samleKnutepunkt(rader), deltakere);
  const sentrum = sentreForDeltakere(deltakere, { maks: MAKS_SENTRUM, sentra, rekkeviddeKm }).map(s => ({ id: s.id, navn: s.navn, pos: s.pos, gruppe: 'sentrum' }));
  // Prioritetsrekkefølge: sentrum → største knutepunkt → egne områder. Den som ligger nærmere enn MIN_AVSTAND_M en høyere prioritert, faller (sentrum faller aldri).
  const valgt = [...sentrum], ledig = k => valgt.every(a => m(a.pos, k.pos) >= MIN_AVSTAND_M);
  const knutep = [];
  for (const h of hubber) { if (knutep.length >= MAKS_KNUTEPUNKT) break; const k = lagStopp('knutepunkt', { ...h, mode: [...h.moduser].sort((a, b) => modusVekt([b]) - modusVekt([a]))[0] }); if (ledig(k)) { valgt.push(k); knutep.push(k); } }
  const egneValgt = [];
  for (const e of egne) if (ledig(e)) { valgt.push(e); egneValgt.push(e); }
  if (!knutep.length && !egneValgt.length) return { kandidater: sentreForDeltakere(deltakere, { sentra, rekkeviddeKm }).map(s => ({ ...s, gruppe: 'sentrum' })), ingenStopp, tilbakefall: true };
  // Prøverekkefølge: sentrum, største knutepunkt, første egne område, så resten.
  const ut = [...sentrum, ...knutep.slice(0, 1), ...egneValgt.slice(0, 1), ...knutep.slice(1), ...egneValgt.slice(1)];
  return { kandidater: ut, ingenStopp, tilbakefall: false };
}
