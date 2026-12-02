/**
 * ORKESTRERING (B1): fra et startpunkt til pakker. Ren: alt nett kommer inn gjennom `kilder`
 *   kilder = { retninger(start, scenario), opplevelser(stopp), steder(område, radiusM), kollektiv(fra,til,ms,n), gå(fra,til), nå() }
 * `forsøk` forklarer presist hvorfor en retning ikke ga pakke.
 */
import { opplevelseGrunnlag } from '../opplevelserScore.js';
import { turKombinasjon, lunsjOmråder, opplevelseNøkkel } from './sammensetning.js';
import { nyDekning, lukkDekning, turRekkefølge, permTall, utfallKlasse, avledTilstand, IKKE_UNDERSØKT_ÅRSAKER } from './utvalg.js';
import { medHurtigbuffer } from './hurtigbuffer.js';
import { slåSammenLunsj } from './lunsj.js';
import { planlegg } from './planlegg.js';
import { valider, nøkkeltall } from './valider.js';
import { forenkleRute } from './rute.js';
import { oppholdFor, erInnendørs } from './opphold.js';

const geo = p => ({ navn: p.navn || p.name, lat: p.lat, lon: p.lon, ...(p.id ? { stopId: p.id } : {}) });
/** Reservasjon for kallgrensen under samtidighet: en pakke starter bare hvis alle pakker som er i gang (og denne) får plass innenfor maksKall med inntil så mange kall hver.
 *  25 ≥ største målte antall kall for én pakke inkl. oppslag (23, live, sekvensielt; docs/pakker.md §17.7). Tidsgrensen kan ikke reserveres på samme måte; se §17.7. */
export const KALL_PER_PAKKE_MAKS = 25;
/** Reservasjon per forsøk for antall opplevelser. 2 (og 1, forsiktig: ikke målt lavere) = 25; 3 = 38 (ett hopp og ett opplevelsesoppslag til; skalert, IKKE målt live — brudd vises som KALLGRENSE_OVERSKREDET, ikke i det stille). */
export const kallPerPakkeFor = antall => (antall >= 3 ? Math.ceil((KALL_PER_PAKKE_MAKS * 3) / 2) : KALL_PER_PAKKE_MAKS);
const FORSPRANG = 1;   // hvor mange ferdige pakker en retning får ligge foran den bakerste uferdige
const KILDENAVN = ['retninger', 'opplevelser', 'steder', 'gå', 'kollektiv'];
const nærmestFørst = (a, b) => (Number.isFinite(a.m) ? a.m : Infinity) - (Number.isFinite(b.m) ? b.m : Infinity);

/** Teller NETTVERKSKALL per kilde (og tid) rett over kildene. Hurtigbufferen ligger utenpå, så treff i den ikke telles som kall. */
function målKilder(kilder, klokke) {
  const kall = Object.fromEntries(KILDENAVN.map(k => [k, 0])), ms = Object.fromEntries(KILDENAVN.map(k => [k, 0])), m = { ...kilder };
  for (const k of KILDENAVN) if (typeof kilder[k] === 'function') m[k] = async (...a) => { kall[k]++; const t0 = klokke(); try { return await kilder[k](...a); } finally { ms[k] += klokke() - t0; } };
  return { kilder: m, kall: () => KILDENAVN.reduce((a, k) => a + kall[k], 0), kostnad: () => ({ kall: { ...kall }, ms: { ...ms }, kallTotalt: KILDENAVN.reduce((a, k) => a + kall[k], 0) }) };
}

/**
 * PROGRESSIVT SØK. Samme mulighetsrom og samme regler som før (utvalg.js), men resultatet kommer fortløpende som en asynkron strøm:
 *   { type:'retninger', dekning }                              etter retningssøket (alle identifiserte par er kjent da)
 *   { type:'pakke', nr, pakke, gjennomførbar, første, tilstand, dekning, kostnad, tidMs }   etter HVER bygde pakke
 *   { type:'ferdig', resultat }                                til slutt (også når en grense stoppet søket)
 * Hver `dekning` er et øyeblikksbilde: det som ennå ikke er undersøkt står som SØK_PÅGÅR (aldri som avgjort). Rekkefølgen er nærmest først, men reiser
 * RUNDT i retningene (neste par i hver retning per runde), slik at første gjennomførbare ikke venter på at en retning er tømt. Opplevelsesoppslag
 * gjøres LATE (først når et par trenger stoppet). GRENSER (scenario.utvalg.maksKall / maksTidMs / maksKandidater) kontrolleres mellom pakker og
 * mellom oppslag; en pakke som er i gang fullføres, så grensene kan overskrides med høyst én pakke. Det som gjenstår får årsak GRENSE_KALL/TID/KANDIDATER.
 * Hurtigbuffer (hurtigbuffer.js) gjelder bare dette søket.
 */
export async function* søkPakker(scenario, kilderIn, { hurtigbuffer = true, kallPerForsøk: kallPerForsøkIn } = {}) {
  const kallPerForsøk = kallPerForsøkIn ?? kallPerPakkeFor(scenario.antallOpplevelser ?? 2);
  const klokke = kilderIn.klokke ? () => kilderIn.klokke() : () => Date.now(), t0 = klokke();
  const mål = målKilder(kilderIn, klokke), cache = hurtigbuffer ? medHurtigbuffer(mål.kilder) : null, kilder = cache ? cache.kilder : mål.kilder;
  const forsøk = [], pakker = [], fremdrift = [], start = scenario.start, B = scenario.utvalg, dekning = nyDekning(), ANT = scenario.antallOpplevelser ?? 2, medLunsj = scenario.måltid !== 'ingen';
  const søkt = kilder.nå ? kilder.nå() : Date.now();
  const kostnad = () => ({ ...mål.kostnad(), ...(cache ? { cache: cache.treff() } : {}) });
  let touched = 0, oppslått = 0, kildeFeil = 0, første = null, stoppet = null, bygdTotal = 0, reservert = 0, avbrutt = false;
  /** Øyeblikksbilde: det som ikke er avgjort eller tildelt en årsak står som SØK_PÅGÅR (eller som grensen som stoppet søket). */
  const øyeblikk = (ferdig = false) => {
    const d = JSON.parse(JSON.stringify(dekning)), id = d.par.identifisert;
    d.retninger.undersøkt = touched; d.retninger.ikkeUndersøkt = d.retninger.identifisert - touched;
    d.stopp.oppslått = oppslått; d.stopp.kildeFeil = kildeFeil; d.stopp.ikkeOppslått = d.stopp.identifisert - oppslått - kildeFeil;
    const avgjort = d.par.undersøkt + d.par.bevistAvvistViaStopp + d.par.utenKombinasjon, tildelt = IKKE_UNDERSØKT_ÅRSAKER.reduce((a, k) => a + d.ikkeUndersøkt[k], 0);
    d.ikkeUndersøkt[ferdig && stoppet && stoppet !== 'AVBRUTT' ? stoppet : 'SØK_PÅGÅR'] += id - avgjort - tildelt;
    d.pågår = !ferdig; d.stoppetAv = ferdig ? stoppet : null;   // pågår settes FØR lukking: et søk som pågår er aldri UTTØMT
    return lukkDekning(d);
  };
  const tilstand = () => avledTilstand(dekning.utfall, øyeblikk());
  const grense = (bygger = false) => (avbrutt ? 'AVBRUTT' : klokke() - t0 >= B.maksTidMs ? 'GRENSE_TID' : bygger && bygdTotal >= B.maksKandidater ? 'GRENSE_KANDIDATER' : null);
  /** KALLRESERVASJON for HELE forsøket (to oppslag + bygging): reserveres før første oppslag, frigis i finally. Et forsøk får starte bare hvis kall så langt + alle reserverte forsøk
   *  (inkl. dette) × kallPerForsøk ≤ maksKall. Dermed kan ikke flere samtidige retninger passere kontrollen og så bruke opp budsjettet hver for seg. */
  const reserver = () => (mål.kall() + (reservert + 1) * kallPerForsøk > B.maksKall ? 'GRENSE_KALL' : (reservert++, null));
  const frigi = () => { reservert--; };
  /** SYNLIG BRUDD PÅ KALLKONTRAKTEN. Reservasjonen forutsetter ≤ kallPerForsøk kall per forsøk; det håndheves ikke per forsøk (ikke attribuerbart på tvers av asynkron kode). Telleren er monoton,
   *  så `kall > maksKall` betyr at forutsetningen er brutt, uansett hvilket forsøk som forårsaket det. Etter bruddet starter reserver() ingen nye forsøk; forsøk i gang fullføres. */
  const ressursbrudd = () => { const kall = mål.kall(); return kall > B.maksKall ? { kode: 'KALLGRENSE_OVERSKREDET', kall, maksKall: B.maksKall, overskridelse: kall - B.maksKall, kallPerForsøkAntatt: kallPerForsøk,
    forklaring: 'nettverkskall overskrider maksKall: minst ett forsøk brukte mer enn det reservasjonen forutsetter; nye forsøk startes ikke, forsøk i gang fullføres' } : null; };
  const sluttresultat = (retninger) => { const d = øyeblikk(true); return { start, pakker, forsøk, retninger, dekning: d, tilstand: avledTilstand(d.utfall, d), kostnad: kostnad(), ressursbrudd: ressursbrudd(), tidMs: klokke() - t0, stoppetAv: stoppet, fremdrift,
    første: første ? { ...første } : null }; };

  const rr = await kilder.retninger(start, scenario);
  if (!rr || rr.status === 'feil') { const tekst = (rr && rr.feil) || 'utforskeren feilet'; forsøk.push({ utfall: 'ingen_pakke', kode: 'API_FEIL_ETT_BYTTE', tekst }); dekning.grunnlagsfeil.push({ klasse: 'feil', kode: 'API_FEIL_ETT_BYTTE', tekst }); yield { type: 'ferdig', resultat: sluttresultat(0) }; return; }
  if (!rr.retninger.length) { forsøk.push({ utfall: 'ingen_pakke', kode: 'TOMT_INGEN_RETNINGER', tekst: 'ett bytte ga ingen steder herfra' }); yield { type: 'ferdig', resultat: sluttresultat(0) }; return; }
  // Alt er identifisert nå: parene, stoppene og retningene. Resten av søket avgjør dem ett etter ett.
  dekning.retninger.identifisert = rr.retninger.length;
  const aktive = [];
  for (const [ri, r] of rr.retninger.entries()) {
    const n = r.punkter.length, stopp = r.punkter.slice().sort(nærmestFørst), S = Math.min(n, B.maksStoppPerRetning), maks = xs => xs.reduce((a, s) => (Number.isFinite(s.m) ? Math.max(a, s.m) : a), 0);
    dekning.stopp.identifisert += n; dekning.par.identifisert += permTall(n, ANT); dekning.omfang.identifisertMaksM = Math.max(dekning.omfang.identifisertMaksM, Math.round(maks(stopp)));
    if (ri >= B.maksRetninger) { dekning.ikkeUndersøkt.BUDSJETT_RETNING += permTall(n, ANT); continue; }
    dekning.ikkeUndersøkt.BUDSJETT_STOPP += permTall(n, ANT) - permTall(S, ANT);
    aktive.push({ r, navn: r.navn, n, stopp, S, order: turRekkefølge(S, ANT), ptr: 0, opp: new Map(), avvist: new Set(), unike: new Set(), brukt: new Set(), bygd: 0, klare: 0, rørt: false, feil: false, ved: new Map() });
  }
  yield { type: 'retninger', dekning: øyeblikk(), kostnad: kostnad(), tidMs: klokke() - t0 };

  /** Slår opp opplevelser for stopp i (late og én gang). Returnerer 'ok' | 'feil'. */
  const slåOpp = async (d, i) => {
    if (d.opp.has(i)) return d.opp.get(i);
    const s = d.stopp[i], o = await kilder.opplevelser(s); d.ved.set(s.id, o);
    const status = o && o.status === 'feil' ? 'feil' : 'ok'; d.opp.set(i, status);
    if (status === 'ok') { oppslått++; dekning.omfang.oppslåttMaksM = Math.max(dekning.omfang.oppslåttMaksM, Math.round(Number.isFinite(s.m) ? s.m : 0)); } else { kildeFeil++; if (!d.feil) { d.feil = true; dekning.grunnlagsfeil.push({ klasse: 'feil', kode: 'API_FEIL_OPPLEVELSESKILDER', retning: d.navn, tekst: 'kildene feilet ved minst ett stopp' }); } }
    return status;
  };
  const bygg = async (d, k) => {
    // Lunsjkandidater fra ALLE søkeområder (A, stopp 1, stopp 2), sammenslått uten duplikater. BEHOVSSTYRT (B2): søket kjøres først når planleggingen
    // når lunsjen (scenario.lunsj.søk = 'behovsstyrt', standard); 'alltid' gir B1-oppførselen (søk før planlegging) og brukes bare til sammenligning.
    const lunsjKilde = async () => {
      // De tre søkeområdene er uavhengige: spør samtidig (rekkefølgen i resultatet er den samme).
      const områder = await Promise.all(lunsjOmråder(k, scenario).map(async o => {
        const st = await kilder.steder(o, scenario.lunsj.radiusM);
        return { ...o, status: st.status === 'feil' ? 'feil' : st.status === 'tom' ? 'tom' : 'ok', steder: st.steder || [], feil: st.feil };
      }));
      return { ...slåSammenLunsj(områder), stederKall: områder.length };
    };
    const pl = await planlegg(scenario, { ...k, lunsj: !medLunsj ? undefined : scenario.lunsj.søk === 'alltid' ? await lunsjKilde() : lunsjKilde }, kilder);
    const kontroll = valider(pl.etapper, { nå: kilder.nå ? kilder.nå() : Date.now(), søkt, senest: scenario.senest, maksGangMin: scenario.maksGangMin, grenser: scenario.grenser, kjede: pl.kjede, retur: pl.retur, avbrutt: pl.avbrutt });
    const M = pl.etapper.find(e => e.id === 'M');
    return ({ id: `${d.navn}-${k.stopper.map(p => p.id).join('-')}`, retning: d.navn, variant: pl.variant, antall: ANT, medLunsj, kjede: [...pl.kjede],
      tittel: (medLunsj ? [opplevelseGrunnlag(k.A).etikett, 'lunsj', ...k.opplevelser.slice(1).map(o => opplevelseGrunnlag(o).etikett)] : k.opplevelser.map(o => opplevelseGrunnlag(o).etikett)).join(' · '),
      // U1 (additivt, dokumentert i docs/c1-ui-integrasjon.md): bildefilnavnet fra den eksisterende Wikidata-kilden følger med (kun visning av foto; påvirker aldri kontroll eller status).
      opplevelser: k.opplevelser.map(o => ({ navn: o.navn, grunnlag: opplevelseGrunnlag(o), opphold: oppholdFor(o), innendørs: erInnendørs(o), ...(typeof o.bildeFil === 'string' && o.bildeFil ? { bildeFil: o.bildeFil } : {}), ...(typeof o.wikiTittel === 'string' && o.wikiTittel ? { wikiTittel: o.wikiTittel } : {}), ...(typeof o.qid === 'string' && o.qid ? { qid: o.qid } : {}) })),
      måltid: M && M.status === 'ok' ? { navn: M.detalj.navn, åpning: M.åpningstid } : null, stopp: { p1: geo(k.p1), ...(k.p2 ? { p2: geo(k.p2) } : {}), ...(k.p3 ? { p3: geo(k.p3) } : {}) },
      lunsj: pl.lunsj, retur: pl.retur, avbrutt: pl.avbrutt,
      etapper: pl.etapper.map(e => ({ ...e, detalj: { ...e.detalj, tp: undefined, polylinje: e.detalj && e.detalj.polylinje ? { punkter: e.detalj.polylinje.length } : undefined, ...(e.type === 'gå' && e.detalj && e.detalj.polylinje && forenkleRute(e.detalj.polylinje) ? { rute: forenkleRute(e.detalj.polylinje) } : {}) } })),
      nøkkeltall: nøkkeltall(pl.etapper), kontroll });
  };

  /** Én tur i én retning: avgjør par til ETT er bygd (eller retningen er tom). Returnerer { pakke } | { ferdig } | { stopp: grunn }. */
  const tur = async (d) => {
    d.rørt || (d.rørt = true, touched++);
    while (d.ptr < d.order.length) {
      const rest = d.order.length - d.ptr;
      if (d.unike.size >= B.målGjennomførbarePerRetning) { dekning.ikkeUndersøkt.MÅL_NÅDD += rest; d.ptr = d.order.length; break; }
      if (d.bygd >= B.maksParPerRetning) { dekning.ikkeUndersøkt.BUDSJETT_PAR += rest; d.ptr = d.order.length; break; }
      const idx = d.order[d.ptr], ps = idx.map(i => d.stopp[i]), p1 = ps[0];
      if (d.avvist.has(p1.id)) { dekning.par.bevistAvvistViaStopp++; d.ptr++; continue; }
      let g = grense(); if (g) return { stopp: g };
      g = reserver(); if (g) return { stopp: g };
      let utfall = null;   // { pakke, kl } når forsøket ga en pakke; null når paret var avgjort uten pakke (kildefeil / uten kombinasjon)
      try {
        const sl = []; for (const i of idx) { sl.push(await slåOpp(d, i)); g = grense(); if (g) return { stopp: g }; }
        if (sl.includes('feil')) { dekning.ikkeUndersøkt.KILDE_FEILET++; d.ptr++; continue; }
        const k = turKombinasjon(ps, d.ved, { vindu: B.variasjonVindu, brukt: d.brukt });
        if (!k) { dekning.par.utenKombinasjon++; d.ptr++; continue; }
        g = grense(true); if (g) return { stopp: g };
        d.bygd++; d.ptr++; bygdTotal++; if (B.variasjonVindu > 1) for (const o of k.opplevelser) d.brukt.add(opplevelseNøkkel(o));
        const pk = await bygg(d, k), kl = utfallKlasse(pk);
        if (kl === 'GJENNOMFØRBAR') d.unike.add(k.opplevelser.map(o => o.navn).sort().join('|'));
        // Utreisen til stopp 1 (E1) avhenger ikke av stopp 2: brudd der avgjør ALLE par med samme stopp 1.
        if (pk.avbrutt && pk.avbrutt.kode === 'AVBRUTT_UTREISE_FOR_LANG') d.avvist.add(p1.id);
        utfall = { pakke: pk, kl };
      } finally { frigi(); }   // også ved kildefeil, manglende kombinasjon, grensestopp og unntak
      return utfall;
    }
    if (!d.bygd) forsøk.push({ retning: d.navn, utfall: 'ingen_pakke', kode: d.feil ? 'API_FEIL_OPPLEVELSESKILDER' : 'TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP', tekst: d.feil ? 'kildene feilet ved minst ett stopp' : 'under ' + ANT + ' stopp med opplevelser i denne retningen' });
    return { ferdig: true };
  };

  // Inntil `samtidighet` retninger arbeider samtidig; en retning som har levert en pakke settes bakerst i køen (runder). Hendelsene sendes i den rekkefølgen pakkene blir ferdige.
  const kø = aktive.slice(), underveis = new Map(), K = Math.max(1, B.samtidighet);
  // Rettferdig i runder: en retning får ikke starte en ny pakke når den allerede ligger FORSLAG_FORSPRANG ferdige pakker foran den bakerste uferdige retningen. Uten dette løper en
  // rask retning (som ofte er en dårlig: få lunsjsteder, få avganger) fra de andre, og første gjennomførbare i en treg retning kommer sent. Litt slingring (1) beholder
  // gjennomstrømningen når én retning er treg.
  const minKlare = () => Math.min(...[...kø, ...underveis.keys()].map(x => x.klare));
  const sett = () => {
    while (!stoppet && underveis.size < K && kø.length) {
      const m = minKlare(), i = kø.findIndex(x => x.klare <= m + FORSPRANG); if (i < 0) break;
      const [d] = kø.splice(i, 1); underveis.set(d, tur(d).then(u => ({ d, u })));
    }
  };
  try {
    sett();
    while (underveis.size) {
      const { d, u } = await Promise.race(underveis.values()); underveis.delete(d);
      if (u.stopp) { stoppet = stoppet || u.stopp; sett(); continue; }
      if (u.ferdig) { sett(); continue; }
      pakker.push(u.pakke); d.klare++; dekning.par.undersøkt++; dekning.utfall[u.kl]++; kø.push(d); sett();
      const nr = pakker.length, tidMs = klokke() - t0, gj = u.kl === 'GJENNOMFØRBAR', kost = kostnad();
      fremdrift.push({ nr, tidMs, kall: kost.kallTotalt, ord: u.pakke.kontroll.ord, retning: d.navn });
      const førsteNå = gj && !første; if (førsteNå) første = { nr, tidMs, kall: kost.kallTotalt };
      yield { type: 'pakke', nr, pakke: u.pakke, gjennomførbar: gj, første: førsteNå, tilstand: tilstand(), dekning: øyeblikk(), kostnad: kost, ressursbrudd: ressursbrudd(), tidMs };
    }
  } finally { avbrutt = true; }   // konsumenten gikk (return/throw): pakker som er i gang avsluttes ved neste grensekontroll
  if (!pakker.length && !forsøk.length) forsøk.push({ utfall: 'ingen_pakke', kode: 'INGEN_KOMBINASJON', tekst: 'ingen retning ga en komplett kombinasjon' });
  yield { type: 'ferdig', resultat: sluttresultat(rr.retninger.length) };
}

/** Hele søket på én gang (samme resultat som strømmen ender i). Bakoverkompatibel med B2/utvalgsmodellen. */
export async function byggPakker(scenario, kilder, valg) {
  let slutt = null;
  for await (const h of søkPakker(scenario, kilder, valg)) if (h.type === 'ferdig') slutt = h.resultat;
  return slutt;
}

/**
 * Første gjennomførbare pakke uten å fullføre søket: leser strømmen til første gjennomførbare og avbryter. Returnerer { pakke, dekning, tilstand, kostnad, tidMs }
 * (dekningen viser at resten ikke er undersøkt), eller { pakke: null, resultat } hvis søket tok slutt uten en gjennomførbar.
 */
export async function førsteGjennomførbare(scenario, kilder, valg) {
  const gen = søkPakker(scenario, kilder, valg);
  try {
    for await (const h of gen) {
      if (h.type === 'pakke' && h.gjennomførbar) return { pakke: h.pakke, nr: h.nr, tilstand: h.tilstand, dekning: h.dekning, kostnad: h.kostnad, tidMs: h.tidMs };
      if (h.type === 'ferdig') return { pakke: null, resultat: h.resultat, tilstand: h.resultat.tilstand, dekning: h.resultat.dekning, kostnad: h.resultat.kostnad, tidMs: h.resultat.tidMs };
    }
  } finally { await gen.return(); }
  return null;
}
