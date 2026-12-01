/**
 * ORKESTRERING (B1): fra et startpunkt til pakker. Ren: alt nett kommer inn gjennom `kilder`
 *   kilder = { retninger(start, scenario), opplevelser(stopp), steder(område, radiusM), kollektiv(fra,til,ms,n), gå(fra,til), nå() }
 * `forsøk` forklarer presist hvorfor en retning ikke ga pakke.
 */
import { opplevelseGrunnlag } from '../opplevelserScore.js';
import { parKombinasjon, lunsjOmråder } from './sammensetning.js';
import { nyDekning, lukkDekning, parRekkefølge, parTelling, utfallKlasse, avledTilstand } from './utvalg.js';
import { slåSammenLunsj } from './lunsj.js';
import { planlegg } from './planlegg.js';
import { valider, nøkkeltall } from './valider.js';
import { oppholdFor, erInnendørs } from './opphold.js';

const geo = p => ({ navn: p.navn || p.name, lat: p.lat, lon: p.lon, ...(p.id ? { stopId: p.id } : {}) });
const KILDENAVN = ['retninger', 'opplevelser', 'steder', 'gå', 'kollektiv'];
/** Teller kall per kilde (og tid) uten å endre hva kildene svarer. Kostnaden følger resultatet. */
function målKilder(kilder) {
  const kall = Object.fromEntries(KILDENAVN.map(k => [k, 0])), ms = Object.fromEntries(KILDENAVN.map(k => [k, 0])), m = { ...kilder };
  for (const k of KILDENAVN) if (typeof kilder[k] === 'function') m[k] = async (...a) => { kall[k]++; const t0 = Date.now(); try { return await kilder[k](...a); } finally { ms[k] += Date.now() - t0; } };
  return { kilder: m, kostnad: () => ({ kall: { ...kall }, ms: { ...ms }, kallTotalt: KILDENAVN.reduce((a, k) => a + kall[k], 0) }) };
}
const nærmestFørst = (a, b) => (Number.isFinite(a.m) ? a.m : Infinity) - (Number.isFinite(b.m) ? b.m : Infinity);

/**
 * Søker i mulighetsrommet (src/pakker/utvalg.js) og forteller hvor mye som ble undersøkt. Rekkefølge: retninger nærmest først, stopp nærmest først,
 * par nærmest først (stigende i+j). Budsjettene (scenario.utvalg) er SYNLIGE tak: alt de utelater telles som «ikke undersøkt» med årsak.
 * Returnerer { start, pakker, forsøk, retninger, dekning, tilstand, kostnad }.
 */
export async function byggPakker(scenario, kilderIn) {
  const { kilder, kostnad } = målKilder(kilderIn), forsøk = [], pakker = [], start = scenario.start, B = scenario.utvalg, dekning = nyDekning();
  const søkt = kilder.nå ? kilder.nå() : Date.now();
  const ferdig = (retninger) => { lukkDekning(dekning); return { start, pakker, forsøk, retninger, dekning, tilstand: avledTilstand(dekning.utfall, dekning), kostnad: kostnad() }; };
  const rr = await kilder.retninger(start, scenario);
  if (!rr || rr.status === 'feil') { forsøk.push({ utfall: 'ingen_pakke', kode: 'API_FEIL_ETT_BYTTE', tekst: (rr && rr.feil) || 'utforskeren feilet' }); dekning.grunnlagsfeil.push({ klasse: 'feil', kode: 'API_FEIL_ETT_BYTTE', tekst: (rr && rr.feil) || 'utforskeren feilet' }); return ferdig(0); }
  if (!rr.retninger.length) { forsøk.push({ utfall: 'ingen_pakke', kode: 'TOMT_INGEN_RETNINGER', tekst: 'ett bytte ga ingen steder herfra' }); return ferdig(0); }
  dekning.retninger.identifisert = rr.retninger.length;
  for (const [ri, r] of rr.retninger.entries()) {
    const n = r.punkter.length, tell = x => { dekning.stopp.identifisert += n; return x; };
    tell(0);
    if (ri >= B.maksRetninger) { dekning.retninger.ikkeUndersøkt++; dekning.stopp.ikkeOppslått += n; const t = parTelling(n, n, 0); dekning.par.identifisert += t.identifisert; dekning.ikkeUndersøkt.BUDSJETT_RETNING += t.identifisert; continue; }
    dekning.retninger.undersøkt++;
    // 1. stopp nærmest først; opplevelsesoppslag innenfor budsjettet
    const stopp = r.punkter.slice().sort(nærmestFørst), ved = new Map(), ok = [];
    let feil = 0, ikkeOppslått = 0;
    for (const [si, s] of stopp.entries()) {
      if (si >= B.maksStoppPerRetning) { ikkeOppslått++; continue; }
      const o = await kilder.opplevelser(s); ved.set(s.id, o);
      if (o && o.status === 'feil') feil++; else ok.push(s);
    }
    const maks = xs => xs.reduce((a, s) => (Number.isFinite(s.m) ? Math.max(a, s.m) : a), 0);
    dekning.omfang.identifisertMaksM = Math.max(dekning.omfang.identifisertMaksM, Math.round(maks(stopp))); dekning.omfang.oppslåttMaksM = Math.max(dekning.omfang.oppslåttMaksM, Math.round(maks(stopp.slice(0, B.maksStoppPerRetning))));
    dekning.stopp.oppslått += ok.length; dekning.stopp.kildeFeil += feil; dekning.stopp.ikkeOppslått += ikkeOppslått;
    const t = parTelling(n, ikkeOppslått, feil);
    dekning.par.identifisert += t.identifisert; dekning.ikkeUndersøkt.BUDSJETT_STOPP += t.budsjettStopp; dekning.ikkeUndersøkt.KILDE_FEILET += t.kildeFeil;
    if (feil) dekning.grunnlagsfeil.push({ klasse: 'feil', kode: 'API_FEIL_OPPLEVELSESKILDER', retning: r.navn, tekst: `${feil} av ${n} stopp: kildene feilet` });
    // 2. par blant stoppene som er slått opp og ok: nærmest først, med synlige tak
    const avvistP1 = new Set(); const unike = new Set(); let bygd = 0, gjennomførbare = 0, bevist = 0, utenK = 0, budsjettPar = 0, målNådd = 0;
    for (const [i, j] of parRekkefølge(ok.length)) {
      const p1 = ok[i], p2 = ok[j], k = parKombinasjon(p1, p2, ved);
      if (!k) { utenK++; continue; }
      if (avvistP1.has(p1.id)) { bevist++; continue; }
      if (unike.size >= B.målGjennomførbarePerRetning) { målNådd++; continue; }
      if (bygd >= B.maksParPerRetning) { budsjettPar++; continue; }
      bygd++;
      // Lunsjkandidater fra ALLE søkeområder (A, stopp 1, stopp 2), sammenslått uten duplikater. BEHOVSSTYRT (B2): søket kjøres først når planleggingen
      // når lunsjen (scenario.lunsj.søk = 'behovsstyrt', standard); 'alltid' gir B1-oppførselen (søk før planlegging) og brukes bare til sammenligning.
      const lunsjKilde = async () => {
        const områder = [];
        for (const o of lunsjOmråder(k, scenario)) {
          const st = await kilder.steder(o, scenario.lunsj.radiusM);
          områder.push({ ...o, status: st.status === 'feil' ? 'feil' : st.status === 'tom' ? 'tom' : 'ok', steder: st.steder || [], feil: st.feil });
        }
        return { ...slåSammenLunsj(områder), stederKall: områder.length };
      };
      const pl = await planlegg(scenario, { ...k, lunsj: scenario.lunsj.søk === 'alltid' ? await lunsjKilde() : lunsjKilde }, kilder);
      const kontroll = valider(pl.etapper, { nå: kilder.nå ? kilder.nå() : Date.now(), søkt, senest: scenario.senest, maksGangMin: scenario.maksGangMin, grenser: scenario.grenser, kjede: pl.kjede, retur: pl.retur, avbrutt: pl.avbrutt });
      const M = pl.etapper.find(e => e.id === 'M');
      const pk = ({ id: `${r.navn}-${k.p1.id}-${k.p2.id}`, retning: r.navn, variant: pl.variant,
        tittel: [opplevelseGrunnlag(k.A).etikett, 'lunsj', opplevelseGrunnlag(k.B).etikett].join(' · '),
        opplevelser: [k.A, k.B].map(o => ({ navn: o.navn, grunnlag: opplevelseGrunnlag(o), opphold: oppholdFor(o), innendørs: erInnendørs(o) })),
        måltid: M && M.status === 'ok' ? { navn: M.detalj.navn, åpning: M.åpningstid } : null, stopp: { p1: geo(k.p1), p2: geo(k.p2) },
        lunsj: pl.lunsj, retur: pl.retur, avbrutt: pl.avbrutt,
        etapper: pl.etapper.map(e => ({ ...e, detalj: { ...e.detalj, tp: undefined, polylinje: e.detalj && e.detalj.polylinje ? { punkter: e.detalj.polylinje.length } : undefined } })),
        nøkkeltall: nøkkeltall(pl.etapper), kontroll });
      pakker.push(pk); dekning.par.undersøkt++;
      const kl = utfallKlasse(pk); dekning.utfall[kl]++; if (kl === 'GJENNOMFØRBAR') { gjennomførbare++; unike.add([k.A.navn, k.B.navn].sort().join('|')); }   // målet teller ULIKE opplevelsespar, ikke samme dagsprogram via andre stopp
      // Utreisen til stopp 1 (E1) avhenger ikke av stopp 2: brudd der avgjør ALLE par med samme stopp 1.
      if (pk.avbrutt && pk.avbrutt.kode === 'AVBRUTT_UTREISE_FOR_LANG') avvistP1.add(p1.id);
    }
    dekning.par.utenKombinasjon += utenK; dekning.par.bevistAvvistViaStopp += bevist; dekning.ikkeUndersøkt.BUDSJETT_PAR += budsjettPar; dekning.ikkeUndersøkt.MÅL_NÅDD += målNådd;
    if (!bygd) forsøk.push({ retning: r.navn, utfall: 'ingen_pakke', kode: feil ? 'API_FEIL_OPPLEVELSESKILDER' : 'TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP', tekst: feil ? `${feil} av ${n} stopp: kildene feilet` : 'under to stopp med opplevelser i denne retningen' });
  }
  if (!pakker.length && !forsøk.length) forsøk.push({ utfall: 'ingen_pakke', kode: 'INGEN_KOMBINASJON', tekst: 'ingen retning ga en komplett kombinasjon' });
  return ferdig(rr.retninger.length);
}
