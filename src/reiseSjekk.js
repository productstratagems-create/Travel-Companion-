/**
 * SJEKK REISEN FREM I TID (v1.218.496). En lagret reise med flere etapper og bytter: går den å gjennomføre en annen dag med rimelige overganger og akseptabel ankomst?
 * Rene modeller: krav fra originalen, grenser, vurdering av reisesøkets svar, og reiseflyt-dokumentet. Ingen state, DOM eller nett.
 * «Går» betyr «går etter rutetid i søkesvaret» — ikke en garanti på dagen (sanntid kan endre marginene).
 */
import { placeOf } from './api/place.js';
import { clk } from './ui/fmt.js';

/** Aldri trangere bytte enn dette, uansett hva originalen hadde. */
export const GULV_BYTTE_MIN = 2;
/** Lengste ventetid ved ett bytte før det regnes som urimelig. */
export const MAKS_VENT_MIN = 15;
/** Så mye lengre reisetid enn originalens regnes som akseptabelt. */
export const SLAKK_REISETID_MIN = 15;

const ms = s => (s ? Date.parse(s) : NaN);
const min = (a, b) => Math.round((b - a) / 60000);
const klokke = v => (Number.isFinite(v) ? clk(v) : '');   // appens klokkeformat (Oslo-tid), én definisjon

/** Kravene reisen stiller, regnet av originalen (planetappene i tidsrekkefølge). */
export function reiseKrav(legs) {
  const l = (legs || []).filter(x => x && x.depIso).slice().sort((a, b) => ms(a.depIso) - ms(b.depIso));
  if (!l.length) return null;
  const første = l[0], siste = l[l.length - 1];
  const marginer = l.slice(1).map((x, i) => min(ms(l[i].arrIso), ms(x.depIso))).filter(Number.isFinite);
  const avreiseMs = ms(første.depIso), ankomstMs = ms(siste.arrIso);
  return {
    fra: placeOf(første.from), til: placeOf(siste.to),
    linjer: l.map(x => ({ kode: x.line || '?', id: x.lineId || null, modus: x.mode || null, fra: x.from && x.from.name || '', til: x.to && x.to.name || '' })),
    linjeIder: l.map(x => x.lineId).every(Boolean) ? l.map(x => x.lineId) : null,
    bytter: l.length - 1, marginer, minMargin: marginer.length ? Math.min(...marginer) : null,
    avreiseMs, ankomstMs, reisetidMin: Number.isFinite(ankomstMs) ? min(avreiseMs, ankomstMs) : null,
  };
}

/** Grenser søket vurderer mot (justerbare): bytte ≥ originalens minste (aldri under 2), ventetid ≤ 15, reisetid ≤ original + 15. */
export function grenser(krav, o = {}) {
  return {
    minBytteMin: Number.isFinite(o.minBytteMin) ? o.minBytteMin : Math.max(GULV_BYTTE_MIN, Number.isFinite(krav && krav.minMargin) ? krav.minMargin : GULV_BYTTE_MIN),
    maksVentMin: Number.isFinite(o.maksVentMin) ? o.maksVentMin : MAKS_VENT_MIN,
    maksReisetidMin: Number.isFinite(o.maksReisetidMin) ? o.maksReisetidMin : ((krav && krav.reisetidMin) || 0) + SLAKK_REISETID_MIN,
  };
}

const kollektiv = tp => ((tp && tp.legs) || []).filter(l => l && l.mode && l.mode !== 'foot');
const start = l => ms(l.expectedStartTime || l.aimedStartTime), slutt = l => ms(l.expectedEndTime || l.aimedEndTime);
const kodeAv = l => (l.serviceJourney && l.serviceJourney.line && l.serviceJourney.line.publicCode) || l.mode;

/** Én reise fra søket, målt mot kravene. */
export function målReise(tp, krav, g) {
  const k = kollektiv(tp);
  if (!k.length) return null;
  const marginer = k.slice(1).map((l, i) => min(slutt(k[i]), start(l))), sted = k.slice(1).map(l => (l.fromPlace && l.fromPlace.name) || '');
  const avgMs = start(k[0]), ankMs = slutt(k[k.length - 1]), reisetidMin = min(avgMs, ankMs);
  const feil = [];
  marginer.forEach((m, i) => {
    if (m < g.minBytteMin) feil.push(`bytte på ${sted[i]}: ${m} min — knappere enn ${g.minBytteMin} min`);
    else if (m > g.maksVentMin) feil.push(`bytte på ${sted[i]}: ${m} min ventetid — mer enn ${g.maksVentMin} min`);
  });
  if (reisetidMin > g.maksReisetidMin) feil.push(`reisetid ${reisetidMin} min — ${reisetidMin - g.maksReisetidMin} min lengre enn akseptabelt (${g.maksReisetidMin} min)`);
  const koder = k.map(kodeAv);
  const sammeLinjer = koder.length === krav.linjer.length && koder.every((c, i) => String(c) === String(krav.linjer[i].kode));
  return { tp, etapper: k.map(l => ({ kode: kodeAv(l), modus: l.mode, fra: (l.fromPlace && l.fromPlace.name) || '', til: (l.toPlace && l.toPlace.name) || '', avgMs: start(l), ankMs: slutt(l), spor: (l.fromEstimatedCall && l.fromEstimatedCall.quay && l.fromEstimatedCall.quay.publicCode) || null })),
    marginer, byttesteder: sted, avgMs, ankMs, reisetidMin, sammeLinjer, feil, ok: feil.length === 0 };
}

/**
 * Vurderer reisesøkets svar. `tps`: tripPatterns, [] (ingen tur), eller 'feil'/null (kunne ikke sjekke — ukjent er ikke «nei»).
 * @returns {{status:'går'|'ikke-rimelig'|'ingen-reise'|'kunne-ikke', beste?, alternativer?, nærmeste?}}
 */
export function vurderReiser(tps, krav, g) {
  if (!Array.isArray(tps)) return { status: 'kunne-ikke' };
  const m = tps.map(tp => målReise(tp, krav, g)).filter(Boolean);
  if (!m.length) return { status: 'ingen-reise' };
  const ok = m.filter(x => x.ok).sort((a, b) => (b.sammeLinjer - a.sammeLinjer) || (a.ankMs - b.ankMs));
  if (ok.length) return { status: 'går', beste: ok[0], alternativer: ok.slice(1, 3) };
  return { status: 'ikke-rimelig', nærmeste: m.slice().sort((a, b) => a.feil.length - b.feil.length || a.ankMs - b.ankMs)[0] };
}

/** Reiseflyt-dokumentet (markdown/tekst): hver etappe, bytte-marginene, reglene søket brukte og hva det er sjekket mot. Ren. */
export function reiseflytTekst({ krav, grenser: g, valgt, sjekketMs, dagMs }) {
  const dag = new Date(dagMs).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
  const out = [`# Reiseflyt: ${krav.fra.name} → ${krav.til.name}`, `${dag} · ${valgt.etapper.length} etapper · ${valgt.marginer.length} bytter`, ''];
  valgt.etapper.forEach((e, i) => {
    out.push(`${i + 1}. ${(e.modus === 'metro' ? 'T' : '') + e.kode}: ${e.fra} ${klokke(e.avgMs)} → ${e.til} ${klokke(e.ankMs)}${e.spor ? ' · spor ' + e.spor : ''}`);
    if (i < valgt.marginer.length) out.push(`   Bytte ${i + 1} på ${valgt.byttesteder[i]}: ${valgt.marginer[i]} min`);
  });
  out.push('', `Ankomst ${klokke(valgt.ankMs)} · reisetid ${valgt.reisetidMin} min (originalen: ${krav.reisetidMin} min)${valgt.sammeLinjer ? '' : ' · annen rute enn originalen'}`,
    '', 'Regler for vurderingen:', `- bytte minst ${g.minBytteMin} min og høyst ${g.maksVentMin} min ventetid`, `- reisetid høyst ${g.maksReisetidMin} min`,
    '', `Sjekket ${klokke(sjekketMs)} etter rutetid (Entur). Sanntid kan endre marginene på dagen.`);
  return out.join('\n');
}

/**
 * Tidspunktet søket gjelder: samme klokkeslett som originalens avreise på valgt dag. `valg`: 'neste' (neste hverdag), 'imorgen', 'lør', 'søn', eller `{ ms }` (egen dato/tid). Ren.
 * @returns ms, alltid etter `nå`
 */
export function søkeTidspunkt(valg, nå, avreiseMs) {
  if (valg && Number.isFinite(valg.ms)) return valg.ms;
  const orig = new Date(avreiseMs), t = new Date(nå);
  t.setHours(orig.getHours(), orig.getMinutes(), 0, 0);
  const mål = { neste: d => d >= 1 && d <= 5, imorgen: () => true, lør: d => d === 6, søn: d => d === 0 }[valg] || (() => true);
  const harSkrittet = valg === 'imorgen' || valg === 'neste' ? 1 : 0;   // «neste hverdag» og «i morgen» er alltid et senere døgn; lør/søn: første lørdag/søndag etter nå
  if (harSkrittet) t.setDate(t.getDate() + 1);
  for (let i = 0; i < 8; i++) { if (mål(t.getDay()) && t.getTime() > nå) return t.getTime(); t.setDate(t.getDate() + 1); }
  return t.getTime();
}
