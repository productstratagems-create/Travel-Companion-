/**
 * VISNINGSMODELL (C1, stoppunkt 1): søkemodell 1.2.0 → ferdige norske tekster. REN: ingen DOM, ingen nett, ingen lagring, ingen import fra appen.
 * Prototypen er isolert fra appen (tests/c1/isolasjon.test.js): ingenting i src/ eller index.html peker hit.
 *
 * SPRÅKREGLER (håndheves av tests/c1/visningsmodell.test.js mot elleve scenarier):
 *   1. Ingen dekningsprosent, ingen «alle muligheter», ingen «ingen muligheter». «Uttømt» bare når dekningen er UTTØMT.
 *   2. Konkret omfang i stedet: stoppesteder, kombinasjoner undersøkt / avvist / ikke undersøkt (rundet nedover når tallet er stort).
 *   3. «Ingen gjennomførbare» bare i formuleringen «… i områdene og kombinasjonene vi undersøkte» (eller, ved uttømt dekning, «… alle kombinasjonene i søket»), alltid med omfang og årsak.
 *   4. API-feil og manglende datagrunnlag sies aldri som «umulig»; hver har sin egen tekst.
 *   5. Bekreftet og usikkert holdes adskilt pr. pakke, med hva det betyr for valget. Oppholdstider er anslag. Tidene er rutetid, ikke sanntid.
 *   6. Ingen interne koder eller tekniske statusord (UFULLSTENDIG, GRENSE_KALL …) i tekst til brukeren.
 */

const TZ = 'Europe/Oslo';
const KLOKKE = new Intl.DateTimeFormat('nb-NO', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const klokke = iso => (iso ? KLOKKE.format(new Date(iso)).replace('.', ':') : '–');
const mellomrom = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** Store tall rundes NEDOVER til to gjeldende sifre. «over X» står bare når tallet er strengt større enn X; et eksakt tall skrives eksakt. */
export function rund(n) {
  if (n < 100) return String(n);
  const mag = 10 ** (String(Math.floor(n)).length - 2), f = Math.floor(n / mag) * mag;
  return f === n ? mellomrom(n) : 'over ' + mellomrom(f);   // «over» bare når tallet faktisk er større enn det som står
}
const stor = s => (typeof s === 'string' && s ? s[0].toUpperCase() + s.slice(1) : s);
const flertall = (n, en, flere) => (n === 1 ? en : flere);
/** Gruppe for én pakke (speiler utvalg.utfallKlasse): bekreftet · usikre (komplett kjede, noe ukjent) · ikkeVurdertFerdig (data manglet / kilde feilet / kjeden ikke ferdig) · avviste. */
export function gruppeFor(p) {
  if (p.status.kode === 'GJENNOMFØRBAR') return 'bekreftet';
  if (p.status.kode === 'IKKE GJENNOMFØRBAR') return 'avviste';
  if (p.status.kode === 'KREVER NY KONTROLL') return 'ikkeVurdertFerdig';
  return p.status.ufullstendig || p.status.årsaker.some(a => a.klasse === 'feil' || a.klasse === 'tomt') ? 'ikkeVurdertFerdig' : 'usikre';
}
const ROLLE = { utreise: 'Utreisen', mellom: 'Reisen videre', retur: 'Hjemreisen' };
const DEL = { E1: 'utreisen', E2: 'reisen videre', E3: 'hjemreisen', M: 'lunsjen', O1: 'den første opplevelsen', O2: 'den andre opplevelsen', O3: 'den tredje opplevelsen', E4: 'reisen videre til siste sted' };
/** Hva som skjedde med gangruten, sagt som følge (ikke som måling): tjenesten svarte ikke → søk på nytt; stedet ligger ikke ved en sti. Ukjent årsak gir ingen følge. */
const GANGFØLGE = Object.freeze({ RATE: 'Gangrute-tjenesten svarte ikke akkurat nå – søk på nytt.', TIDSAVBRUDD: 'Gangrute-tjenesten svarte ikke akkurat nå – søk på nytt.', NETT: 'Vi fikk ikke kontakt med gangrute-tjenesten – søk på nytt.', INGEN_STI: 'Stedet ligger langt fra en sti vi kan rute til.' });
const gangFølge = å => (GANGFØLGE[å] ? ' ' + GANGFØLGE[å] : '');
const gangÅrsakI = p => { const e = ((p && p.etapper) || []).find(x => x.årsak && x.årsak.kode === 'GANGRUTE_MANGLER' && x.årsak.gangÅrsak); return e ? e.årsak.gangÅrsak : null; };
const delNavn = id => DEL[id] || (/^G/.test(id) ? 'gangen mellom stedene' : null);
const MODUS = { bus: 'buss', tram: 'trikk', rail: 'tog', metro: 'T-bane', water: 'båt', ferry: 'ferge', coach: 'ekspressbuss', air: 'fly', cableway: 'kabelbane', foot: 'gange' };
const modus = m => MODUS[m] || 'kollektiv';

/* ── Søkeomfang ─────────────────────────────────────────────────────────────────────────────────────────────── */
const ÅRSAK_TEKST = Object.freeze({
  GRENSE_KALL: 'Søket ble stoppet av grensen for hvor mange oppslag vi gjør mot datakildene.',
  GRENSE_TID: 'Søket ble stoppet av tidsgrensen.',
  GRENSE_KANDIDATER: 'Søket ble stoppet av grensen for hvor mange pakker vi vurderer.',
  BUDSJETT_RETNING: 'Vi undersøker bare de nærmeste retningene.',
  BUDSJETT_STOPP: 'Vi undersøker bare de nærmeste stoppestedene i hver retning.',
  BUDSJETT_PAR: 'Vi vurderer bare et begrenset antall kombinasjoner i hver retning.',
  MÅL_NÅDD: 'Vi sluttet å lete i retninger der vi allerede hadde funnet nok ulike forslag.',
  KILDE_FEILET: 'En datakilde feilet for noen stoppesteder, så kombinasjoner med dem er ikke vurdert.',
  SØK_PÅGÅR: 'Søket pågår fortsatt.',
});
const GRENSER = ['GRENSE_KALL', 'GRENSE_TID', 'GRENSE_KANDIDATER'];

export function visOmfang(m) {
  const d = m.dekning, u = d.utfall || {}, å = d.ikkeUndersøkt || {}, p = d.par;
  const stopp = d.stopp.oppslått, km = d.omfang && d.omfang.oppslåttMaksM > 0 ? Math.max(1, Math.ceil(d.omfang.oppslåttMaksM / 1000)) : null;
  const avvist = p.bevistAvvistViaStopp + p.utenKombinasjon, uuntatt = p.ikkeUndersøkt, dataHull = (u.MANGLENDE_DATAGRUNNLAG || 0) + (u.KREVER_NY_KONTROLL || 0) + (u.API_FEIL || 0), uttømt = d.status === 'UTTØMT' && dataHull === 0;
  const linjer = [];
  linjer.push(stopp > 0 ? `Vi har undersøkt reisemuligheter fra ${stopp} ${flertall(stopp, 'stoppested', 'stoppesteder')}${km ? ` innenfor ca. ${km} km` : ' i nærområdet'}.` : 'Vi har ikke undersøkt noen stoppesteder ennå.');
  if (p.undersøkt > 0) linjer.push(`${p.undersøkt} ${flertall(p.undersøkt, 'kombinasjon', 'kombinasjoner')} er vurdert i detalj${avvist ? `, og ${avvist} er avvist uten full vurdering` : ''}.`);
  linjer.push(uttømt ? 'Alle kombinasjonene i søket er undersøkt.' : d.status === 'UTTØMT' ? 'Hver kombinasjon i søket er forsøkt vurdert, men ikke alle lot seg vurdere.' : uuntatt > 0 ? `Flere kombinasjoner gjenstår (${rund(uuntatt)}).` : 'Søket er ikke avsluttet.');
  const mangler = (u.MANGLENDE_DATAGRUNNLAG || 0) + (u.KREVER_NY_KONTROLL || 0), feil = u.API_FEIL || 0;
  if (mangler) linjer.push(`For ${mangler} ${flertall(mangler, 'kombinasjon', 'kombinasjoner')} manglet vi data (for eksempel lunsjsteder eller avganger). Det betyr ikke at det ikke finnes noe.`);
  if (feil) linjer.push(`For ${feil} ${flertall(feil, 'kombinasjon', 'kombinasjoner')} feilet en datakilde. Prøv igjen senere.`);
  const årsaker = Object.keys(ÅRSAK_TEKST).filter(k => (å[k] || 0) > 0).map(k => ({ tekst: k === 'SØK_PÅGÅR' && m.avbruttAvBruker === true ? 'Du stoppet søket før alt var undersøkt.' : ÅRSAK_TEKST[k], antall: å[k], antallTekst: `${rund(å[k])} ${flertall(å[k], 'kombinasjon', 'kombinasjoner')}` }));
  const stoppårsak = GRENSER.includes(m.stoppetAv) ? ÅRSAK_TEKST[m.stoppetAv] : null;
  const merknader = [];
  if (m.ressursbrudd) merknader.push(`Søket brukte ${m.ressursbrudd.overskridelse} oppslag mer enn grensen. Ingen flere kombinasjoner ble startet etter det.`);
  if (m.pågår) merknader.push('Søket pågår. Tallene oppdateres underveis.');
  return { linjer, setning: linjer.join(' '), rader: { undersøkt: p.undersøkt, avvist, ikkeUndersøkt: uuntatt, ikkeUndersøktTekst: uuntatt ? rund(uuntatt) : '0' }, stoppårsak, årsaker, merknader, uttømt };
}

/* ── Resultattilstand ───────────────────────────────────────────────────────────────────────────────────────── */
const antall = m => { const g = { bekreftet: 0, usikre: 0, ikkeVurdertFerdig: 0, avviste: 0 }; for (const p of m.pakker) g[gruppeFor(p)]++; return g; };

/** Én definisjon av tallene: gruppetallene + totalt. Overskrift, brødtekst, gruppeoverskrifter og skjermleserstatus leser alle herfra. */
export const oversiktFra = g => ({ totalt: g.bekreftet + g.usikre + g.ikkeVurdertFerdig + g.avviste, bekreftet: g.bekreftet, usikre: g.usikre, ikkeVurdertFerdig: g.ikkeVurdertFerdig, avviste: g.avviste });
export const oversiktTekst = o => `${o.totalt} ${flertall(o.totalt, 'pakke', 'pakker')} vurdert: ${o.bekreftet} bekreftet gjennomførbare, ${o.usikre} mulige, men usikre, ${o.ikkeVurdertFerdig} kunne ikke vurderes ferdig, ${o.avviste} går ikke.`;
/** Søkets status i ett uttrykk (står rett over overskriften). «pågår» er beregnet av kallerens `pågår`, aldri registrert. `avbruttAvBruker` er et inndatafelt fra visningslaget (appens Avbryt-knapp); søkemodellen kjenner det ikke. */
export const søkestatus = (m, stoppårsak) => (m.avbruttAvBruker === true ? 'Søket stoppet av deg' : m.pågår === true ? 'Søket pågår' : stoppårsak ? `Søket stoppet av ${STOPP_NAVN[m.stoppetAv] || 'en grense'}` : 'Søket er ferdig');
const STOPP_NAVN = Object.freeze({ GRENSE_TID: 'tidsgrensen', GRENSE_KALL: 'grensen for oppslag', GRENSE_KANDIDATER: 'grensen for antall pakker' });

export function visTilstand(m) {
  const g = antall(m), pågår = m.pågår === true, o = visOmfang(m), ov = oversiktFra(g), status = søkestatus(m, o.stoppårsak);
  const ikkeVurdert = g.ikkeVurdertFerdig ? ' De som ikke ble vurdert ferdig: hva som mangler står under hvert forslag og i oversikten over søket. Det betyr ikke at de ikke går.' : '';
  switch (m.tilstand) {
    case 'GJENNOMFØRBARE_FUNNET': {
      return { status, overskrift: `${g.bekreftet} ${flertall(g.bekreftet, 'gjennomførbar pakke', 'gjennomførbare pakker')} funnet${pågår ? ' så langt' : ''}`, tekst: (pågår ? 'Vi leter videre. Flere forslag kan komme. ' : 'Dette er forslag fra de kombinasjonene vi undersøkte, ikke alle mulige. ') + oversiktTekst(ov) + ikkeVurdert };
    }
    case 'KUN_USIKRE_PAKKER':
      return { status, overskrift: `Ingen er bekreftet gjennomførbar${pågår ? ' ennå' : ''}`, tekst: oversiktTekst(ov) + ' Se hva som er usikkert eller mangler under hver pakke før du velger.' + ikkeVurdert };
    case 'API_FEIL':
      return { status, overskrift: 'Noe gikk galt med en datakilde', tekst: 'Søket er ikke pålitelig akkurat nå. Det betyr ikke at det ikke finnes noe. Prøv igjen.' };
    case 'MANGLENDE_DATAGRUNNLAG':
      return { status, overskrift: 'Vi mangler data for å vurdere pakkene', tekst: 'Det mangler for eksempel lunsjsteder eller avganger. Det betyr ikke at det ikke finnes noe, bare at vi ikke kan si det.' };
    case 'INGEN_GJENNOMFØRBAR_PAKKE':
      return { status, overskrift: 'Vi fant ingen gjennomførbare pakker', tekst: 'Vi har undersøkt alle kombinasjonene i søket, og ingen av dem lar seg gjennomføre innenfor rammene dine.' };
    default:   // SØK_UFULLSTENDIG (og ukjent): aldri «ingen muligheter»
      if (pågår && m.pakker.length === 0) return { status, overskrift: 'Søker …', tekst: 'Vi leter etter forslag. Ingenting er funnet ennå.' };
      return { status, overskrift: 'Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte', tekst: [o.stoppårsak, pågår ? 'Vi leter fortsatt.' : 'Vi har ikke undersøkt alt.'].filter(Boolean).join(' ') };
  }
}

/* ── Pakke ──────────────────────────────────────────────────────────────────────────────────────────────────── */
const BRUDD = Object.freeze({
  BRUDD_UTREISE_FOR_LANG: g => `Utreisen tar for lang tid${g ? ` (${Math.round(g.verdiMin)} min, grensen er ${g.maksMin} min)` : ''}.`,
  BRUDD_VENTETID_FOR_LANG: g => `Det er for lang ventetid underveis${g ? ` (${Math.round(g.verdiMin)} min, grensen er ${g.maksMin} min)` : ''}.`,
  BRUDD_TOTALVARIGHET_FOR_LANG: g => `Dagen blir for lang${g ? ` (${Math.round(g.verdiMin)} min, grensen er ${g.maksMin} min)` : ''}.`,
  BRUDD_RETUR_FOR_SENT: () => 'Du kommer ikke hjem innen tiden du har satt.',
  BRUDD_FOR_SENT_FØR_RETUR: () => 'Du rekker ikke siste avgang hjem.',
  BRUDD_MAKS_GANGTID: () => 'Det blir for lang gange mellom stedene.',
  BRUDD_ÅPNINGSTID: () => 'Et sted er stengt når du kommer.',
});
const USIKKER_TEKST = Object.freeze({
  ÅPNINGSTID_UKJENT_MÅLTID: { tekst: p => `Vi vet ikke åpningstiden til ${p.måltid ? p.måltid.navn : 'lunsjstedet'}.`, konsekvens: 'Sjekk at stedet er åpent før du drar.' },
  ÅPNINGSTID_UKJENT_OPPLEVELSE: { tekst: () => 'Vi vet ikke åpningstiden til en av opplevelsene.', konsekvens: 'Sjekk åpningstiden før du drar.' },
  ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID: { tekst: p => `Åpningstiden til ${p.måltid ? p.måltid.navn : 'lunsjstedet'} har en regel vi ikke kan tolke${p.måltid && p.måltid.åpningstid && p.måltid.åpningstid.ukjentGrunn === 'HELLIGDAGSREGEL' ? ' (den gjelder helligdager)' : ''}.`, konsekvens: 'Sjekk åpningstiden før du drar, særlig hvis dagen kan være en helligdag.' },
  GANGRUTE_MANGLER: { tekst: p => 'Vi fant ikke gangruten mellom to steder.' + gangFølge(gangÅrsakI(p)), konsekvens: 'Gangtiden er ikke bekreftet.' },
  TOMT_INGEN_LUNSJSTEDER: { tekst: () => 'Vi fant ingen lunsjsteder i nærheten.', konsekvens: 'Du må ordne lunsj selv, eller velge en annen pakke.' },
  TOMT_INGEN_LUNSJ_SOM_PASSER: { tekst: () => 'Vi fant ikke et lunsjsted som passer (åpent og innen gangavstand).', konsekvens: 'Du må ordne lunsj selv, eller velge en annen pakke.' },
  TOMT_INGEN_AVGANG_ETTER_KLAR_TID: { tekst: () => 'Vi fant ingen avgang etter at du er klar for neste del av reisen.', konsekvens: 'Reisen er ikke bekreftet.' },
  TOMT_RESULTAT_ENTUR: { tekst: () => 'Vi fant ingen avgang for en del av reisen.', konsekvens: 'Reisen er ikke bekreftet.' },
  API_FEIL_ENTUR: { tekst: () => 'Vi fikk ikke avgangsdata for en del av reisen.', konsekvens: 'Reisen er ikke bekreftet. Prøv igjen senere.' },
  KJEDE_UFULLSTENDIG: { tekst: () => 'Noen deler av dagen er ikke beregnet.', konsekvens: 'Pakken er ikke fullstendig vurdert.' },
});
const IKKE_BEREGNET = Object.freeze({
  TOMT_INGEN_LUNSJSTEDER: 'Vi fant ingen lunsjsteder i nærheten.', TOMT_INGEN_LUNSJ_SOM_PASSER: 'Vi fant ikke et lunsjsted som passer (åpent og innen gangavstand).',
  TOMT_RESULTAT_ENTUR: 'Vi fant ingen avgang her.', TOMT_INGEN_AVGANG_ETTER_KLAR_TID: 'Vi fant ingen avgang etter at du er klar.', API_FEIL_ENTUR: 'Vi fikk ikke avgangsdata her.', GANGRUTE_MANGLER: 'Vi fant ikke gangruten her.',
  kollektiv: 'Reisen her er ikke beregnet.', gå: 'Gangen her er ikke beregnet.', måltid: 'Lunsjen er ikke planlagt.', opphold: 'Oppholdet er ikke planlagt.',
});
const GENERISK = Object.freeze({ feil: { tekst: 'En datakilde feilet for en del av pakken.', konsekvens: 'Prøv igjen senere.' }, tomt: { tekst: 'Vi fant ikke det vi trengte for en del av pakken.', konsekvens: 'Vurder dette før du velger.' } });
/** Konkret forklaring på en maskinlesbar årsakskode (samme tekster som «Usikkert»/«Mangler»/«Datakilde feilet»). Én definisjon; turmodellen leser herfra. */
export const årsakForklaring = (kode, p) => { const t = USIKKER_TEKST[kode]; return t ? { tekst: t.tekst(p || {}), konsekvens: t.konsekvens } : null; };
const generisk = klasse => GENERISK[klasse] || ({ tekst: 'Noe i denne pakken er ikke bekreftet.', konsekvens: 'Vurder dette før du velger.' });   // aldri rå forklaringstekst fra modellen

export function visPakke(p) {
  const s = p.sammendrag, komplettKjede = s.kompletteKjeden === true, ok = p.status.kode === 'GJENNOMFØRBAR', brudd = p.status.årsaker.filter(a => a.klasse === 'brudd'), grense = kode => p.status.grenser.find(g => g.status !== 'innenfor' && ({ BRUDD_UTREISE_FOR_LANG: 'utreise', BRUDD_VENTETID_FOR_LANG: 'vent', BRUDD_TOTALVARIGHET_FOR_LANG: 'total' })[kode] === g.navn);
  const opp = p.opplevelser.map(o => o.navn), overskrift = opp.length ? opp.join(' + ') + (p.måltid ? `, lunsj på ${p.måltid.navn}` : '') : 'Pakke';
  const tidslinje = p.etapper.map(e => {
    const base = { klokke: klokke(e.start), bekreftet: e.datagrunnlag === 'bekreftet', type: e.type };
    if (e.status !== 'ok') return { ...base, bekreftet: false, tekst: (IKKE_BEREGNET[e.årsak && e.årsak.kode] || IKKE_BEREGNET[e.type] || 'Denne delen er ikke beregnet.') + (e.årsak && e.årsak.kode === 'GANGRUTE_MANGLER' ? gangFølge(e.årsak.gangÅrsak) : '') };
    if (e.type === 'kollektiv') {
      const k = e.kollektiv || {}, linjer = (k.linjer || []).map(l => `${modus(l.modus)} ${l.kode}`).join(', bytte til '), ret = e.rolle === 'retur';
      return { ...base, klokke: k.avgang ? klokke(k.avgang) : base.klokke, tekst: `${ret ? 'Hjemreise' : e.rolle === 'mellom' ? 'Videre' : 'Reis'}: ${linjer || 'kollektiv'} fra ${stor(e.fra.navn)} til ${stor(e.til.navn)}${k.ankomst ? `, ankomst ${klokke(k.ankomst)}` : ''}${k.ventMin > 0 ? ` (ventetid ${Math.round(k.ventMin)} min)` : ''}${k.bytter ? ` – ${k.bytter} ${flertall(k.bytter, 'bytte', 'bytter')}` : ''}.` };
    }
    if (e.type === 'gå') return { ...base, tekst: `Gå ${e.gå ? e.gå.minutter : Math.round(e.varighetMin)} min${e.gå ? ` (${e.gå.meter} m)` : ''} fra ${stor(e.fra.navn)} til ${stor(e.til.navn)}${e.gå && e.gå.tilNærmesteSti ? ' (gange til nærmeste sti)' : ''}.` };
    if (e.type === 'måltid') { const å = e.åpningstid || {}; return { ...base, tekst: `Lunsj på ${e.opphold && e.opphold.navn || p.måltid && p.måltid.navn} (ca. ${e.varighetMin} min)${å.status === 'åpen' && å.åpenTil ? `, åpent til ${klokke(å.åpenTil)}` : å.status === 'ukjent' ? ', åpningstid ukjent' : ''}.` }; }
    if (e.type === 'opphold') return { ...base, tekst: `Opplevelse: ${e.til.navn} (ca. ${e.varighetMin} min, et anslag).` };
    return { ...base, tekst: '' };
  });
  // DAGSFORLØP (ikke-tekstlige nøkler til visningen): avreise → opplevelse → (lunsj) → opplevelse → hjemme. Klokkeslett fra SAMME etapper som `tidslinje`; et ledd som ikke er beregnet har klokke null (aldri gjettet).
  const etp = id => p.etapper.find(e => e.id === id), erOk = e => !!e && e.status === 'ok' && e.datagrunnlag === 'bekreftet', ledd = (nøkkel, e, tid, ekstra = {}) => ({ nøkkel, klokke: erOk(e) && tid ? klokke(tid) : null, bekreftet: erOk(e), ...ekstra });
  const e1 = etp('E1'), eO = p.opplevelser.map((_, i) => etp('O' + (i + 1))), eM = etp('M'), retur = [...p.etapper].reverse().find(x => x.type === 'kollektiv' && x.rolle === 'retur');
  const dagsforløp = [ledd('avreise', e1, e1 && e1.kollektiv && e1.kollektiv.avgang ? e1.kollektiv.avgang : e1 && e1.start),
    ledd('opplevelse', eO[0], eO[0] && eO[0].start, { type: p.opplevelser[0] ? p.opplevelser[0].grunnlag.etikett : null }),
    ...(eM || p.måltid ? [ledd('lunsj', eM, eM && eM.start)] : []),
    ...eO.slice(1).map((e, i) => ledd('opplevelse', e, e && e.start, { type: p.opplevelser[i + 1] ? p.opplevelser[i + 1].grunnlag.etikett : null })),
    ledd('hjemme', retur, retur && retur.kollektiv && retur.kollektiv.ankomst)];
  const bekreftet = [], usikkert = [], mangler = [], kildefeil = [];
  for (const e of p.etapper) if (e.type === 'kollektiv' && e.status === 'ok' && e.datagrunnlag === 'bekreftet') bekreftet.push(`${ROLLE[e.rolle] || 'Reisen'} fra ${stor(e.fra.navn)} til ${stor(e.til.navn)} er beregnet med rutedata.`);
  if (p.måltid && p.måltid.åpningstid && p.måltid.åpningstid.status === 'åpen') bekreftet.push(`${p.måltid.navn} er åpent hele lunsjen.`);
  // kjedens ufullstendighet sies av «Ikke beregnet» under, ikke her
  // Årsaksklassen (ikke teksten) avgjør kategorien: feil → kildefeil · tomt → mangler · ukjent → usikkert. «brudd» hører til «hvorfor».
  const BOKS = { feil: kildefeil, tomt: mangler, ukjent: usikkert };
  for (const a of p.status.årsaker.filter(x => x.klasse !== 'brudd' && x.kode !== 'KJEDE_UFULLSTENDIG')) { const t = USIKKER_TEKST[a.kode], boks = BOKS[a.klasse] || usikkert; boks.push(t ? { tekst: t.tekst(p), konsekvens: t.konsekvens } : generisk(a.klasse)); }
  for (const liste of [usikkert, mangler, kildefeil]) { const sett = new Set(); for (let i = liste.length - 1; i >= 0; i--) { if (sett.has(liste[i].tekst)) liste.splice(i, 1); else sett.add(liste[i].tekst); } }   // samme tekst bare én gang
  const deler = []; for (const e of [...p.etapper.filter(x => x.status !== 'ok'), ...(p.ikkeKontrollert || [])]) { const n = delNavn(e.id); if (n && !deler.includes(n)) deler.push(n); }
  const ikkeBeregnetTekst = deler.length ? `Ikke beregnet: ${deler.length > 1 ? deler.slice(0, -1).join(', ') + ' og ' + deler.at(-1) : deler[0]}.` : null;
  // En ufullstendig vurdering er ikke en usikkerhet: reserveforklaringen har egen plass og står bare når ingen annen forklaring (usikkerhet eller «Ikke beregnet») finnes.
  const ikkeVurdertForklaring = gruppeFor(p) === 'ikkeVurdertFerdig' && !usikkert.length && !mangler.length && !kildefeil.length && !ikkeBeregnetTekst ? 'Vi fikk ikke vurdert hele dagen.' : null;
  const hvorfor = brudd.map(a => (BRUDD[a.kode] || (() => 'Pakken lar seg ikke gjennomføre.'))(grense(a.kode))).filter((x, i, l) => l.indexOf(x) === i);
  const gruppe = gruppeFor(p), status = gruppe === 'bekreftet' ? { tekst: 'Bekreftet gjennomførbar', nivå: 'bekreftet' } : gruppe === 'usikre' ? { tekst: 'Mulig, men noe er usikkert', nivå: 'usikker' } : gruppe === 'avviste' ? { tekst: 'Lar seg ikke gjennomføre', nivå: 'avvist' } : p.status.kode === 'KREVER NY KONTROLL' ? { tekst: 'Må sjekkes på nytt', nivå: 'utløpt' } : { tekst: 'Kunne ikke vurderes helt', nivå: 'ikkeVurdert' };
  const sist = [...p.etapper].reverse().find(e => e.type === 'kollektiv' && e.rolle === 'retur');
  const nøkkel = !komplettKjede ? ['Dagen er ikke ferdig planlagt, så vi viser ingen samlet tid.'] : [`Samlet tid ca. ${Math.round(s.totalMin)} min`, `${s.bytter} ${flertall(s.bytter, 'bytte', 'bytter')}`, `ventetid ${Math.round(s.ventMin)} min`, `gange ${Math.round(s.gangMin)} min`].concat(sist && sist.kollektiv && sist.kollektiv.ankomst ? [`hjemme ${klokke(sist.kollektiv.ankomst)}`] : []);
  return { id: p.id, gruppe, overskrift, status, dagsforløp, innhold: [...p.opplevelser.map(o => `${o.rolle === 'A' ? 'Først' : 'Så'}: ${o.navn} (${o.grunnlag.etikett}, ca. ${o.opphold.minutter} min)`), ...(p.måltid ? [`Lunsj: ${p.måltid.navn}`] : [])], tidslinje, nøkkeltall: nøkkel, bekreftet, ikkeBeregnet: deler, ikkeBeregnetTekst, ikkeVurdertForklaring, usikkert, mangler, kildefeil, hvorfor,
    avvistNotat: gruppe === 'avviste' && !komplettKjede ? 'Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.' : null,
    merknader: ['Tidene er rutetid, ikke sanntid.', 'Tid på stedene er anslag, ikke målt.'] };
}

/** Hele søket: tilstand, omfang og pakker (pakker kan komme fortløpende; kall på hver oppdatert søkemodell). */
export function visSøk(m) {
  const pakker = m.pakker.map(visPakke), grupper = { bekreftet: [], usikre: [], ikkeVurdertFerdig: [], avviste: [] };
  for (const p of pakker) grupper[p.gruppe].push(p);
  const OVERSKRIFT = { bekreftet: 'Bekreftet gjennomførbare', usikre: 'Mulige, men usikre', ikkeVurdertFerdig: 'Kunne ikke vurderes ferdig', avviste: 'Går ikke' };
  return { tilstand: visTilstand(m), omfang: visOmfang(m), pågår: m.pågår === true, oversikt: oversiktFra(Object.fromEntries(Object.keys(grupper).map(k => [k, grupper[k].length]))), pakker, grupper, gruppeOverskrifter: Object.fromEntries(Object.keys(grupper).map(k => [k, `${OVERSKRIFT[k]} (${grupper[k].length})`])), førsteGjennomførbar: m.førsteGjennomførbar ? { nr: m.førsteGjennomførbar.nr, sekunder: Math.round(m.førsteGjennomførbar.tidMs / 100) / 10 } : null };
}

/** Alle tekster brukeren ser (for språkreglene). */
export function alleTekster(v) {
  const ut = [], gå = x => { if (typeof x === 'string') ut.push(x); else if (Array.isArray(x)) x.forEach(gå); else if (x && typeof x === 'object') Object.values(x).forEach(y => { if (typeof y === 'number' || typeof y === 'boolean') return; gå(y); }); };
  gå({ ...v, pakker: v.pakker.map(p => ({ ...p, id: undefined })) }); return ut;
}
