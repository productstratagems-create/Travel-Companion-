/**
 * OPPLEVELSER VED MÅLET (v1.218.678): et lite «easter egg» på avgangsdetaljene. Trykket henter (aldri av seg selv) opplevelsene ved ankomststoppet fra samme kilde som Utflukt
 * (`hentOpplevelser`) og viser inntil fem, nærmeste først, i radens språk. Ingen dom («beste»), og det som ikke er kjent sies: tomt og feil er to ulike setninger.
 * Rene funksjoner; hentingen og tegningen ligger i selected.js.
 */
import { hvaTekst, avstandTekst } from './opplevelser.js';
import { smilefjesInfo } from './smilefjesVisning.js';

export const OPP_MAKS = 5;
/** Rader per «side» i underkortets uendelige skroll (v1.218.688): samme tall som panelet, én definisjon. */
export const SIDE = OPP_MAKS;
/** Hvor mange rader som vises etter neste side. Ren. */
export const leggTilSide = (vist, totalt) => Math.min(vist + SIDE, totalt);
export const OPP_TEKST = Object.freeze({
  knapp: stedNavn => 'ved ' + stedNavn,   // gnisten tegnes foran som SVG (src/ui/gnist.js, v1.218.687)
  tittel: stedNavn => 'Opplevelser ved ' + stedNavn,
  henter: 'Leter etter opplevelser …',
  tom: stedNavn => 'Fant ingen opplevelser i nærheten av ' + stedNavn + '.',
  feil: 'Kunne ikke hente opplevelser nå — prøv igjen.',
  delvis: 'Ikke alle kilder svarte; lista kan være ufullstendig.',
  utflukt: 'Flere muligheter i Utflukt →',
  flere: n => 'Vis ' + n + ' flere',
  slutt: avstand => 'Det var alt vi fant' + (avstand ? ', lengst ut ' + avstand : '') + '.',
});

/** Stoppets nøkkel (cache, og målet i panelet): ekte id når den finnes, ellers koordinatene. Én definisjon (v1.218.680). Ren. */
export function stoppNøkkel(s) { return s.id || s.lat.toFixed(4) + ',' + s.lon.toFixed(4); }

/** Ankomststoppet: valgt «går av ved» (id), ellers navnet, ellers siste stopp på turen. Må ha id og koordinat, ellers null (knappen skjules). Ren. */
export function målStopp(stopper, { toStopId = null, toName = '', toLat = null, toLon = null } = {}) {
  // REISE MED ETAPPER (v1.218.684): avgangen bærer første etappes stopp, men målet ligger på siste. Står reisens sluttmål med koordinater, er det målet (ikke «finnes ikke»).
  const reiseMål = (toStopId || toName) && Number.isFinite(toLat) && Number.isFinite(toLon) ? { id: stoppNøkkel({ id: toStopId, lat: toLat, lon: toLon }), navn: toName || '', lat: toLat, lon: toLon } : null;
  const liste = (stopper || []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (!liste.length) return reiseMål;
  const s = (toStopId && liste.find(x => x.id === toStopId)) || (toName && liste.find(x => x.name === toName)) || (toStopId || toName ? null : liste[liste.length - 1]);
  return s ? { id: stoppNøkkel(s), navn: s.name, lat: s.lat, lon: s.lon } : reiseMål;
}

const KILDE_NAVN = { turrute: 'Kartverket', miljodir: 'Miljødirektoratet', wikidata: 'Wikidata', smilefjes: 'Mattilsynet' };
/** Opplevelsen i arkets form (`byggOpplevelseArk`, v1.218.681): bare det appen alt vet. Avstanden står i typelinja («ca. 600 m», aldri en påstått gangtid), ingen åpningstid og ingen oppholdstid (ukjent, ikke «stengt»). Ren. */
/** Ikonet for en opplevelse på kartet (navn i `views/utflukt/ikoner.js`): type, ikke kvalitet. Ren. */
export function ikonFor(o) {
  if (o && o.rute) return 'sti';
  const h = (o && o.hoved) || [], u = (o && o.under) || [];
  if (erSpisested(o) || h.includes('mat')) return 'kopp';
  if (h.includes('kultur') || h.includes('severdighet')) return 'bygning';
  if (h.includes('natur') || h.includes('friluftsliv') || h.includes('bading') || u.includes('park')) return 'blad';
  return 'pin';   // ukjent kategori: en nøytral kartnål, ikke en stjerne som kan leses som favoritt (v1.218.694)
}
/** Rader med koordinat som punkter for kartet: [{ i (radindeks), lat, lon, ikon, navn, ring }]. Ren. */
export function oppKartPunkter(rader) {
  return (rader || []).map((r, i) => (r && Number.isFinite(r.lat) && Number.isFinite(r.lon) ? { i, lat: r.lat, lon: r.lon, ikon: r.ikon, navn: r.navn, ring: r.ring || null } : null)).filter(Boolean);
}

/** Er dette et spisested (Mattilsynets datasett eller typen)? Da vises smilefjeset, også når tilsynet mangler. Ren. */
export const erSpisested = o => !!(o && (o.smilefjes || (o.kilder || []).some(c => c.kilde === 'smilefjes') || (o.under || []).includes('spisested')));

export function arkDataFor(o) {
  const ok = o && Number.isFinite(o.lat) && Number.isFinite(o.lon);
  return {
    navn: o.navn, etikett: [hvaTekst(o), avstandTekst(o)].filter(Boolean).join(' · '),
    fakta: [...new Set((o.kilder || []).map(c => KILDE_NAVN[c.kilde]).filter(Boolean))],
    gåMin: null, oppholdMin: null, åpning: null,
    koordinat: ok ? { lat: o.lat, lon: o.lon } : null, kartLenke: ok ? { type: 'sted', tekst: 'Åpne i kartapp', href: 'https://www.google.com/maps/search/?api=1&query=' + o.lat.toFixed(6) + ',' + o.lon.toFixed(6) } : null,
    smilefjes: erSpisested(o) ? smilefjesInfo(o.smilefjes) : null,
    wikiTittel: o.wikiTittel || null, bildeFil: o.bildeFil || null, qid: o.qid || null,
  };
}

/** @param res svaret fra hentOpplevelser (eller null/undefined = feil) @returns {{status:'rader'|'tom'|'feil', rader:Array, delvis:boolean}} Ren. */
export function opplevelserForPanel(res, maks = OPP_MAKS) {
  if (!res || !Array.isArray(res.liste)) return { status: 'feil', rader: [], delvis: false };
  const k = res.status || {}, feilet = ['turrute', 'miljodir', 'wikidata'].filter(x => k[x] === 'feil').length;
  if (feilet === 3) return { status: 'feil', rader: [], delvis: false };
  const rader = res.liste.slice().sort((a, b) => (a.luft ?? Infinity) - (b.luft ?? Infinity)).slice(0, maks)
    .map(o => ({ navn: o.navn, hva: hvaTekst(o), avstand: avstandTekst(o), lat: o.lat, lon: o.lon, ikon: ikonFor(o), ring: erSpisested(o) && o.smilefjes ? smilefjesInfo(o.smilefjes).farge : null, smil: erSpisested(o) ? smilefjesInfo(o.smilefjes) : null, ark: arkDataFor(o) }));
  return { status: rader.length ? 'rader' : 'tom', rader, delvis: feilet > 0 };
}
