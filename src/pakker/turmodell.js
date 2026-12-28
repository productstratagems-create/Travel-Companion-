/**
 * TURMODELL (U1): ren presentasjon av en pakke som «tur» for Oppdag, Turdetaljer og Gjennomførbarhet. Leser BARE feltene motoren og tekstmodellen allerede har
 * (søkemodellens pakke + visPakke); ingen pakkelogikk, ingen nye kilder, ingen skjulte antakelser. Status følger motoren: bare motorens GJENNOMFØRBAR kan startes.
 * KANDIDAT finnes ikke i motorens kontrakt; den er visningen av en pakke hvis kjede ikke er ferdig vurdert (gruppen «kunne ikke vurderes ferdig»).
 */
import { årsakForklaring, klokke } from './visningsmodell.js';

export const STATUS = Object.freeze({ GJENNOMFØRBAR: 'gjennomførbar', USIKKER: 'usikker', KANDIDAT: 'kandidat', AVVIST: 'avvist' });

/** 260 → «4 t 20 min», 45 → «45 min», 120 → «2 t». Null → null. */
export function hm(min) {
  if (min == null || !Number.isFinite(min)) return null;
  const m = Math.round(min), t = Math.floor(m / 60), r = m % 60; return t ? (r ? `${t} t ${r} min` : `${t} t`) : `${r} min`;
}

const MODUS = Object.freeze({ bus: 'buss', coach: 'ekspressbuss', rail: 'tog', metro: 'T-bane', tram: 'trikk', water: 'ferje', taxi: 'taxi', air: 'fly' });
import { åpningsLenker, gangLenke, stedLenke } from './lenker.js';
import { cuisineLabel } from '../kjokken.js';
import { stedNøkkel } from './stedScore.js';
import { lunsjFakta } from './lunsjVurdering.js';
const stor = t => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
/** Transportformene i en pakke i rekkefølge, uten duplikater, «gange» sist: «Buss, tog og gange». Ukjent modus → «kollektiv». */
export function transportEtiketter(etapper) {
  const ut = []; for (const e of etapper) if (e.type === 'kollektiv') for (const l of (e.kollektiv && e.kollektiv.linjer) || []) { const n = MODUS[l.modus] || 'kollektiv'; if (!ut.includes(n)) ut.push(n); }
  if (!ut.length && etapper.some(e => e.type === 'kollektiv')) ut.push('kollektiv');
  if (etapper.some(e => e.type === 'gå')) ut.push('gange');
  const l = ut.length > 1 ? ut.slice(0, -1).join(', ') + ' og ' + ut.at(-1) : ut[0] || '';
  return stor(l);
}

const TYPE = { kollektiv: 'transport', gå: 'gange', opphold: 'opplevelse', måltid: 'mat' };
const nok = e => !!e && e.status === 'ok' && e.datagrunnlag === 'bekreftet';
const kodeFor = (p, test) => { const a = (p.status.årsaker || []).find(x => x.klasse !== 'brudd' && x.kode !== 'KJEDE_UFULLSTENDIG' && test(x)); return a ? a.kode : null; };
const FILTER_NAVN = Object.freeze({ natur: 'Natur', kultur: 'Kultur', rolig: 'Rolig tempo' });
export const FILTER = FILTER_NAVN;
export const SORTERINGER = Object.freeze([
  { id: 'anbefalt', navn: 'Anbefalt', forklaring: 'Gjennomførbare først, så de mest lagrede stedene, så kortest total tid.' },
  { id: 'kortest', navn: 'Kortest tid', forklaring: 'Kortest samlet varighet først.' },
  { id: 'minstReise', navn: 'Minst reising', forklaring: 'Minst tid på transport og venting først.' },
  { id: 'flest', navn: 'Flest opplevelser', forklaring: 'Flest opplevelser først, så kortest tid.' },
]);

/** Lunsjstedet med ukjent åpningstid: lenker for å slå den opp (nettside/kart/telefon) og råteksten fra kartdata når vi har den men ikke kan tolke den. null når åpningstiden er kjent. */
function matOppslag(p) {
  const M = p.etapper.find(e => e.type === 'måltid'), å = M && M.åpningstid; if (!å || å.status !== 'ukjent') return null;
  const k = (p.måltid && p.måltid.kontakt) || {}, navn = (p.måltid && p.måltid.navn) || (M.opphold && M.opphold.navn) || null;
  return { lenker: åpningsLenker({ navn, lat: M.fra.lat, lon: M.fra.lon, website: k.nettside, phone: k.telefon }), rå: typeof å.rå === 'string' && å.rå.trim() ? å.rå.trim() : null };   // råtekst finnes bare når kartdata hadde en tekst vi ikke kunne tolke
}
const EGENSKAPER = Object.freeze([['rullestol', 'Rullestolvennlig'], ['toalett', 'Toalett'], ['uteservering', 'Uteservering'], ['takeaway', 'Take-away']]);
/** Spisestedet som arket viser: bare det vi har (felt uten verdi utelates). Fra samme måltid/etappe som tidslinjen. */
const tidMs = t => (typeof t === 'number' ? t : Date.parse(t));
function matSted(p, e, i) {
  const m = p.måltid || {}, pr = m.profil || {}, k = m.kontakt || {}, å = e.åpningstid || {}, før = p.etapper[i - 1], gå = før && før.type === 'gå' && før.status === 'ok' ? Math.round(før.varighetMin || 0) : null;
  const navn = m.navn || (e.opphold && e.opphold.navn) || null, kp = e.fra && Number.isFinite(e.fra.lat) && Number.isFinite(e.fra.lon) ? { lat: e.fra.lat, lon: e.fra.lon } : null, kjøkken = cuisineLabel(pr.kjøkken), type = kjøkken || (pr.type ? pr.type : null);
  return { navn, ...(type ? { type } : {}), ...(gå != null ? { gåMin: gå, gåFra: før.fra ? før.fra.navn : null } : {}), oppholdMin: Math.round(e.varighetMin || 0),
    åpning: { status: å.status || null, åpenTil: å.åpenTil || null, rå: typeof å.rå === 'string' && å.rå.trim() ? å.rå.trim() : null },
    hvorfor: lunsjFakta({ lunch: pr.lunsj, kitchenHours: pr.kjøkkentid, outdoor: pr.uteservering, reservation: pr.reservasjon, menuUrl: pr.menyUrl }, { ankomstMs: tidMs(e.start), oppholdMin: e.varighetMin }),   // hvorfor stedet passer: ≤3 korte, etterprøvbare fakta (v1.218.743)
    egenskaper: EGENSKAPER.filter(([n]) => pr[n]).map(([, t]) => t), ...(k.adresse ? { adresse: k.adresse } : {}),
    lenker: åpningsLenker({ navn, lat: e.fra && e.fra.lat, lon: e.fra && e.fra.lon, website: k.nettside, phone: k.telefon }), koordinat: kp, kartLenke: stedLenke({ navn, ...(kp || {}) }) };
}
/** Kjøkken inn i lunsjlinjen: «Lunsj på X (ca. 60 min)…» → «Lunsj på X (asiatisk, ca. 60 min)…». Uendret når kjøkken mangler. */
function medKjøkken(tekst, p) { const k = cuisineLabel(p.måltid && p.måltid.profil && p.måltid.profil.kjøkken); return k && typeof tekst === 'string' ? tekst.replace(/^(Lunsj på .+?) \(ca\. /, `$1 (${k}, ca. `) : tekst; }
/** Gangleddet slik kartet og tidslinjen bruker det: den MÅLTE ruta (forenklet) hvis den finnes — aldri en rett strek —, lengde/tid, kilde og lenke til kartapp (som beregner sin egen rute). */
function gangFra(e) {
  const pkt = x => ({ navn: x.navn ?? null, lat: x.lat, lon: x.lon });
  return { fra: pkt(e.fra), til: pkt(e.til), rute: Array.isArray(e.gå.rute) && e.gå.rute.length >= 2 ? e.gå.rute : null, meter: e.gå.meter, min: e.gå.minutter, kilde: e.kilde || null, ...(e.gå.tilNærmesteSti ? { tilNærmesteSti: true } : {}), lenke: gangLenke(e.fra, e.til) };
}
function rader(p, v) {
  const E = p.etapper, ut = [], rad = (nøkkel, tittel, status, kode, ekstra = {}) => { const f = kode ? årsakForklaring(kode, p) : null; ut.push({ nøkkel, tittel, status, kode: kode || null, forklaring: f ? f.tekst : null, konsekvens: f ? f.konsekvens : null, ...ekstra }); };
  const e1 = E.find(e => e.id === 'E1'), retur = [...E].reverse().find(e => e.type === 'kollektiv' && e.rolle === 'retur'), gå = E.filter(e => e.type === 'gå'), O = E.filter(e => e.type === 'opphold'), M = E.find(e => e.type === 'måltid');
  rad('dit', 'Reisen dit', nok(e1) ? 'bekreftet' : 'ikke-bekreftet', nok(e1) ? null : kodeFor(p, a => a.etappe === 'E1' || (e1 && a.etappe === e1.id)));
  const gKode = kodeFor(p, a => /^GANGRUTE/.test(a.kode) || /^G/.test(a.etappe || ''));
  rad('gange', 'Gange mellom stoppene', gå.length && gå.every(nok) ? 'beregnet' : 'ikke-bekreftet', gå.length && gå.every(nok) ? null : gKode);
  const oÅpen = O.length === p.opplevelser.length && O.every(nok), oKode = kodeFor(p, a => /OPPLEVELSE/.test(a.kode));
  rad('opplevelser', 'Opplevelsene innenfor tiden', oÅpen ? 'kontrollert' : 'ikke-bekreftet', oÅpen ? null : oKode);
  if (M || p.måltid || (p.ikkeKontrollert || []).some(x => x.id === 'M')) {
    const å = M && M.åpningstid ? M.åpningstid.status : null, ok = nok(M) && å === 'åpen';
    rad('mat', 'Lunsj og åpningstid', ok ? 'kontrollert' : 'ikke-bekreftet', ok ? null : kodeFor(p, a => /MÅLTID|LUNSJ/.test(a.kode) || a.etappe === 'M') || (M && M.åpningstid && M.åpningstid.kode) || null, matOppslag(p) || {});
  }
  rad('hjem', 'Reisen hjem', nok(retur) ? 'bekreftet' : 'ikke-bekreftet', nok(retur) ? null : kodeFor(p, a => a.etappe === 'E3' || (retur && a.etappe === retur.id)), nok(retur) && retur.kollektiv && retur.kollektiv.avgang ? { detalj: 'avgang ' + v.tidslinje[E.indexOf(retur)].klokke } : {});
  return ut;
}

/** @param p søkemodellens pakke  @param v visPakke(p) */
export function turFra(p, v) {
  const s = p.sammendrag, komplett = s.kompletteKjeden === true, typer = p.opplevelser.map(o => o.grunnlag.etikett);
  const status = p.status.kode === 'GJENNOMFØRBAR' ? STATUS.GJENNOMFØRBAR : v.gruppe === 'avviste' ? STATUS.AVVIST : v.gruppe === 'usikre' ? STATUS.USIKKER : STATUS.KANDIDAT;
  const unike = [...new Set(typer)], antall = p.opplevelser.length, uten = p.scenario && p.scenario.måltid === 'ingen', liste = unike.length > 1 ? stor(unike.slice(0, -1).join(', ')) + ' og ' + unike.at(-1) : `${['', 'Én', 'To', 'Tre'][antall] || antall} ${antall === 1 ? 'opplevelse' : 'opplevelser'} (${unike[0] || 'opplevelse'})`, beskr = liste + (p.måltid ? `, med lunsj på ${p.måltid.navn}` : uten ? ', uten lunsj' : '');
  const bildeFil = (p.opplevelser.find(o => o.bildeFil) || {}).bildeFil;
  const bilde = bildeFil ? { url: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(bildeFil) + '?width=800', kreditering: 'Foto: Wikimedia Commons', side: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(bildeFil.replace(/ /g, '_')) } : null;
  // Detaljark (leveranse 1): hver opplevelses-etappe bærer det appen alt vet om stedet. Ingen nye kall her; Wikipedia-ingress og kreditert bilde hentes først når arket åpnes (hentBerikelse).
  let oi = 0;
  const opplKoord = (o, e) => o.koordinat || (e.fra && Number.isFinite(e.fra.lat) ? { lat: e.fra.lat, lon: e.fra.lon } : null);
  const opplevelseFor = (e, i) => {
    if (e.type !== 'opphold') return null;
    const o = p.opplevelser[oi++]; if (!o) return null;
    const før = p.etapper[i - 1], gå = før && før.type === 'gå' && før.status === 'ok' ? Math.round(før.varighetMin || 0) : null, å = e.åpningstid || o.åpningstid || null;
    return { navn: o.navn, etikett: o.grunnlag.etikett, fakta: o.grunnlag.fakta || [], gåMin: gå, gåFra: gå != null && før.fra ? før.fra.navn : null, oppholdMin: Math.round(e.varighetMin || (o.opphold && o.opphold.minutter) || 0),
      åpning: å ? { status: å.status, åpenTil: å.åpenTil || null } : null, ...(å && å.status === 'ukjent' ? { lenker: åpningsLenker({ navn: o.navn, lat: (o.koordinat || e.fra || {}).lat, lon: (o.koordinat || e.fra || {}).lon }) } : {}), koordinat: opplKoord(o, e), kartLenke: stedLenke({ navn: o.navn, ...(opplKoord(o, e) || {}) }),
      ...(o.wikiTittel ? { wikiTittel: o.wikiTittel } : {}), ...(o.qid ? { qid: o.qid } : {}), ...(o.bildeFil ? { bildeFil: o.bildeFil } : {}) };
  };
  const mat = matOppslag(p), tidslinje = p.etapper.map((e, i) => ({ opplevelse: opplevelseFor(e, i), ...(e.type === 'måltid' ? { sted: matSted(p, e, i) } : {}), ...(e.type === 'gå' && e.status === 'ok' && e.gå ? { gange: gangFra(e) } : {}), ...(e.type === 'måltid' && mat && mat.lenker.length ? { lenker: mat.lenker } : {}), ...(e.type === 'måltid' && mat && mat.rå ? { rå: mat.rå } : {}), rute: e.type === 'kollektiv' && e.status === 'ok' ? e.id : null, type: TYPE[e.type] || 'transport', klokke: v.tidslinje[i].klokke, tekst: e.type === 'måltid' ? medKjøkken(v.tidslinje[i].tekst, p) : v.tidslinje[i].tekst, bekreftet: v.tidslinje[i].bekreftet, varighetMin: Math.round(e.varighetMin || 0),
    tittel: e.type === 'opphold' ? (e.opphold && e.opphold.navn) || e.til.navn : e.type === 'måltid' ? (e.opphold && e.opphold.navn) || (p.måltid && p.måltid.navn) || 'Lunsj' : e.type === 'gå' ? 'Gange' : (((e.kollektiv && e.kollektiv.linjer) || []).map(l => `${stor(MODUS[l.modus] || 'kollektiv')} ${l.kode || ''}`.trim()).join(' → ') || 'Kollektiv') }));
  const filter = [], natur = typer.length > 0 && typer.every(x => /turrute|utfartsområde/.test(x)), kultur = typer.some(x => /museum|galleri|kirke|kultur|slott|festning|severdighet/i.test(x));
  if (natur) filter.push('natur'); if (kultur) filter.push('kultur');
  if (komplett && s.totalMin > 0 && s.gangMin <= 0.2 * s.totalMin && s.bytter <= 1) filter.push('rolig');
  return { id: p.id, status, kanStartes: status === STATUS.GJENNOMFØRBAR, navn: v.overskrift, beskrivelse: beskr, typer, filter, bilde,
    stedNøkler: p.opplevelser.map(o => stedNøkkel(o)).filter(Boolean), dato: datoTekst(p.etapper[0] && p.etapper[0].start), start: komplett ? klokkeTekst(p.etapper[0] && p.etapper[0].start) : null, slutt: komplett ? klokkeTekst(p.etapper[p.etapper.length - 1] && p.etapper[p.etapper.length - 1].slutt) : null, varighetMin: komplett && s.totalMin != null ? Math.round(s.totalMin) : null, varighetTekst: komplett && s.totalMin != null ? hm(s.totalMin) : null, reiseMin: komplett ? s.reiseMin + s.ventMin : null,
    antallOpplevelser: p.opplevelser.length, matpauser: p.måltid ? 1 : 0, transport: transportEtiketter(p.etapper), tidslinje, sjekkliste: rader(p, v), gruppe: v.gruppe };
}

/** «lør. 5. des.»: datoen i norsk tid fra en starttid (ms eller ISO). null uten gyldig tid (ingen gjetting). Én definisjon for kort, hero og værkort. */
export function datoTekst(t) {
  const ms = typeof t === 'number' ? t : typeof t === 'string' ? Date.parse(t) : NaN; if (!Number.isFinite(ms)) return null;
  try { return new Date(ms).toLocaleDateString('nb-NO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Oslo' }); } catch { return null; }
}

/** «10:15»: klokkeslett i norsk tid (samme formatering som tidslinjen: `klokke` i visningsmodellen). null uten gyldig tid (ms eller ISO). */
export function klokkeTekst(t) {
  const ms = typeof t === 'number' ? t : typeof t === 'string' ? Date.parse(t) : NaN; return Number.isFinite(ms) ? klokke(ms) : null;
}

/** Filtrene som vises: bare de som treffer minst én tur, men ikke alle (et filter som ikke skiller har ingen nytte). */
export function tilFilter(turer) { return Object.keys(FILTER_NAVN).filter(id => { const n = turer.filter(t => (t.filter || []).includes(id)).length; return n > 0 && n < turer.length; }).map(id => ({ id, navn: FILTER_NAVN[id] })); }

const RANG = { [STATUS.GJENNOMFØRBAR]: 0, [STATUS.USIKKER]: 1, [STATUS.KANDIDAT]: 2 };
const sist = x => (x == null ? Infinity : x);
/** Sorterer turene (avviste utelates). Alle regler er navngitt og forklart i SORTERINGER. */
export function sorter(turer, regel = 'anbefalt') {
  const l = turer.filter(t => t.status !== STATUS.AVVIST), c = {
    anbefalt: (a, b) => RANG[a.status] - RANG[b.status] || (b.score || 0) - (a.score || 0) || sist(a.varighetMin) - sist(b.varighetMin),
    kortest: (a, b) => sist(a.varighetMin) - sist(b.varighetMin),
    minstReise: (a, b) => sist(a.reiseMin) - sist(b.reiseMin),
    flest: (a, b) => b.antallOpplevelser - a.antallOpplevelser || sist(a.varighetMin) - sist(b.varighetMin),
  }[regel] || (() => 0);
  return l.map((t, i) => ({ t, i })).sort((a, b) => c(a.t, b.t) || a.i - b.i).map(x => x.t);
}
