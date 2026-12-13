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
    linjer: l.map(x => ({ kode: x.line || '?', id: x.lineId || null, modus: x.mode || null, fra: x.from && x.from.name || '', til: x.to && x.to.name || '', fraSted: placeOf(x.from), tilSted: placeOf(x.to) })),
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
  if (Number.isFinite(g.senestAnkMs) && ankMs > g.senestAnkMs) feil.push(`ankomst ${klokke(ankMs)} — ${min(g.senestAnkMs, ankMs)} min etter ønsket ${klokke(g.senestAnkMs)}`);
  if (reisetidMin > g.maksReisetidMin) feil.push(`reisetid ${reisetidMin} min — ${reisetidMin - g.maksReisetidMin} min lengre enn akseptabelt (${g.maksReisetidMin} min)`);
  const koder = k.map(kodeAv);
  const sammeLinjer = koder.length === krav.linjer.length && koder.every((c, i) => String(c) === String(krav.linjer[i].kode));
  return { tp, etapper: k.map(l => ({ kode: kodeAv(l), modus: l.mode, fra: (l.fromPlace && l.fromPlace.name) || '', til: (l.toPlace && l.toPlace.name) || '', avgMs: start(l), ankMs: slutt(l), spor: (l.fromEstimatedCall && l.fromEstimatedCall.quay && l.fromEstimatedCall.quay.publicCode) || null })),
    marginer, byttesteder: sted, avgMs, ankMs, reisetidMin, sammeLinjer, feil,
    /** Alle originalens etapper er med. En reise med færre/flere kollektivetapper er en ANNEN reise (v1.218.497) — aldri «går». */
    komplett: k.length === krav.linjer.length, ok: k.length === krav.linjer.length && feil.length === 0 };
}

/**
 * Vurderer reisesøkets svar. `tps`: tripPatterns, [] (ingen tur), eller 'feil'/null (kunne ikke sjekke — ukjent er ikke «nei»).
 * @returns {{status:'går'|'ikke-rimelig'|'ingen-reise'|'kunne-ikke', beste?, alternativer?, nærmeste?}}
 */
export function vurderReiser(tps, krav, g) {
  if (!Array.isArray(tps)) return { status: 'kunne-ikke' };
  const m = tps.map(tp => målReise(tp, krav, g)).filter(Boolean);
  if (!m.length) return { status: 'ingen-reise' };
  // «Ankomst innen»: den som kommer SENEST fram uten å passere ønsket tid (minst ventetid på målet); ellers den som er først framme.
  const retning = Number.isFinite(g.senestAnkMs) ? -1 : 1;
  const ok = m.filter(x => x.ok).sort((a, b) => (b.sammeLinjer - a.sammeLinjer) || retning * (a.ankMs - b.ankMs));
  if (ok.length) return { status: 'går', beste: ok[0], alternativer: ok.slice(1, 3) };
  const komplette = m.filter(x => x.komplett);
  // Ingen svar har alle etappene: det er en annen reise, ikke en vurdering av din (v1.218.497).
  if (!komplette.length) return { status: 'annen-rute', annen: m.slice().sort((a, b) => a.ankMs - b.ankMs)[0] };
  return { status: 'ikke-rimelig', nærmeste: komplette.sort((a, b) => a.feil.length - b.feil.length || a.ankMs - b.ankMs)[0] };
}

/** Tak på kallene ett kjedesøk bruker (3 startavganger × 2 videre etapper + første søk = 7 for tre etapper). */
export const KJEDE_MAKS_KALL = 9, KJEDE_MAKS_START = 3;

/**
 * KJEDESØK (v1.218.497): hver etappe spørres for seg — mellom etappens egne steder, på etappens egen linje — og kjedes med bytte-margin.
 * `hentEtappe(i, atMs)` → kollektivetapper (Entur-leg) som starter ≥ atMs. Neste etappe søkes fra forrige ankomst + minste bytte.
 * @returns {{kjeder: {legs:object[]}[], brudd: {etappe:number, ok:object[]}[], feil?: boolean}}
 */
export async function kjedeSøk(hentEtappe, krav, g, atMs, o = {}) {
  const n = krav.linjer.length, kjeder = [], brudd = [];
  let kall = 0;
  const hent = async (i, t) => {
    kall++;
    const kode = String(krav.linjer[i].kode);
    return ((await hentEtappe(i, t)) || []).filter(l => l && l.mode && l.mode !== 'foot' && (kode === '?' || String(kodeAv(l)) === kode) && start(l) >= t).sort((a, b) => start(a) - start(b));
  };
  try {
    const alle = await hent(0, atMs);
    const første = o.sist ? alle.slice(-KJEDE_MAKS_START) : alle.slice(0, KJEDE_MAKS_START);   // «ankomst innen»: startavgangene nærmest ønsket tid, ikke de tidligste
    if (!første.length) return { kjeder, brudd: [{ etappe: 0, ok: [] }] };
    for (const s0 of første) {
      const kjede = [s0];
      for (let i = 1; i < n; i++) {
        if (kall >= KJEDE_MAKS_KALL) { brudd.push({ etappe: i, ok: kjede.slice() }); break; }
        const fra = slutt(kjede[i - 1]) + g.minBytteMin * 60000;
        const neste = (await hent(i, fra))[0];
        if (!neste) { brudd.push({ etappe: i, ok: kjede.slice() }); break; }
        kjede.push(neste);
      }
      if (kjede.length === n) kjeder.push({ legs: kjede });
    }
    return { kjeder, brudd };
  } catch { return { kjeder: [], brudd: [], feil: true }; }
}

/** Vurderer et kjedesøk: svar som vurderReiser, pluss «brudd» når en etappe ikke går (ukjent feil ≠ nei). */
export function vurderKjede(r, krav, g) {
  if (!r || r.feil) return { status: 'kunne-ikke' };
  if (r.kjeder.length) return vurderReiser(r.kjeder, krav, g);
  const b = (r.brudd || []).slice().sort((a, c) => c.etappe - a.etappe)[0];
  if (!b || b.etappe === 0) return { status: 'ingen-reise' };
  return { status: 'brudd', brudd: r.brudd.slice().sort((a, c) => c.etappe - a.etappe) };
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
    '', 'Regler for vurderingen:', `- bytte minst ${g.minBytteMin} min og høyst ${g.maksVentMin} min ventetid`, `- reisetid høyst ${g.maksReisetidMin} min`, ...(Number.isFinite(g.senestAnkMs) ? [`- ankomst senest ${klokke(g.senestAnkMs)}`] : []),
    '', `Sjekket ${klokke(sjekketMs)} etter rutetid (Entur). Sanntid kan endre marginene på dagen.`);
  return out.join('\n');
}

/**
 * Tidspunktet søket gjelder: samme klokkeslett som originalens avreise på valgt dag. `valg`: 'nå', 'neste' (neste hverdag), 'imorgen', 'lør', 'søn', eller `{ ms }` (egen dato/tid). Ren.
 * @returns ms, alltid etter `nå`
 */
export function søkeTidspunkt(valg, nå, avreiseMs) {
  if (valg && Number.isFinite(valg.ms)) return valg.ms;
  if (valg === 'nå') return nå;
  const orig = new Date(avreiseMs), t = new Date(nå);
  t.setHours(orig.getHours(), orig.getMinutes(), 0, 0);
  const mål = { neste: d => d >= 1 && d <= 5, imorgen: () => true, lør: d => d === 6, søn: d => d === 0 }[valg] || (() => true);
  const harSkrittet = valg === 'imorgen' || valg === 'neste' ? 1 : 0;   // «neste hverdag» og «i morgen» er alltid et senere døgn; lør/søn: første lørdag/søndag etter nå
  if (harSkrittet) t.setDate(t.getDate() + 1);
  for (let i = 0; i < 8; i++) { if (mål(t.getDay()) && t.getTime() > nå) return t.getTime(); t.setDate(t.getDate() + 1); }
  return t.getTime();
}


/**
 * FØRSTE MULIGE (v1.218.510): hvor tidlig kan du tidligst starte reisen? Ren.
 * `gangMin`: gangtid fra posisjonen til reisens første stopp (null/ukjent = 0). `gråPos`: posisjonen er grå/ukjent → ingen gangtid regnes inn,
 * og svaret skal si at tidene regnes fra «nå» (aldri «du rekker»).
 * @returns {{ startMs:number, gangMin:number|null, usikker:boolean }}
 */
export function førsteMulige({ nå, gangMin, gråPos }) {
  const bruk = !gråPos && Number.isFinite(gangMin) && gangMin > 0;
  return { startMs: nå + (bruk ? gangMin * 60_000 : 0), gangMin: bruk ? gangMin : null, usikker: !!gråPos || !Number.isFinite(gangMin) };
}

/** «Gå om N min» for en reise som starter `avgMs`, gitt gangtiden (allerede regnet inn i startMs). Null når gangtiden ikke er kjent. Ren. */
export function gåOmMin({ avgMs, nå, gangMin }) {
  return Number.isFinite(gangMin) ? Math.max(0, Math.round((avgMs - nå) / 60000) - gangMin) : null;
}
