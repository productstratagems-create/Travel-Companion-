/**
 * RESULTATMODELL FOR OPPLEVELSESPAKKER (B2): en stabil, versjonert kontrakt som senere skjermer kan lese. Ren modul.
 *
 * `tilModell(pakke, kontekst)` gjør tracerens/orkestratorens interne pakke om til modellen; `validerModell(m)` kontrollerer at et objekt er en
 * gyldig modell. Modellen er et DATAobjekt: ingen farger, ikoner, rekkefølge på skjermen, tekster til visning eller andre presentasjonsvalg.
 * Alle tider er ISO-8601 i UTC (`...Z`); konsumenten formaterer i scenarioets tidssone (`scenario.tidssone`, Europe/Oslo). Kodene er
 * autoritative: `forklaring`-felt er diagnostikk for utviklere og logger, ikke tekst til brukeren.
 *
 * VERSJONERING: `modellVersjon` følger semver. Nye valgfrie felt = minor; endret betydning, fjernet eller omdøpt felt, eller nye påkrevde felt = major.
 * En konsument skal avvise en annen major og ignorere ukjente felt.
 *
 * TRE FØRSTEKLASSES BEGREPER, aldri blandet:
 *   status.årsaker[].klasse  'feil' (API-feil) · 'tomt' (kilden svarte uten noe brukbart) · 'ukjent' (data mangler) · 'brudd' (BEKREFTET umulig)
 *   etapper[].datagrunnlag   'bekreftet' (etappen er beregnet av en kilde) · 'ukjent' (kilden feilet/svarte tomt/mangler)
 *   ikkeKontrollert[]        etapper som ikke ble beregnet i det hele tatt (kjeden stoppet før de), med grunn
 */
import { MIN, ANTAKELSER, SØK_GYLDIG_MS, KJEDE, RETURSØK_BEGRENSNING } from './konstanter.js';

export const MODELL = 'opplevelsespakke';
export const MODELL_VERSJON = '1.0.0';
export const STATUS_KODER = Object.freeze(['GJENNOMFØRBAR', 'USIKKER', 'IKKE GJENNOMFØRBAR', 'KREVER NY KONTROLL']);
export const STATUS_INTERN = Object.freeze({ 'GJENNOMFØRBAR': 'confirmed', 'USIKKER': 'unknown', 'IKKE GJENNOMFØRBAR': 'not_feasible', 'KREVER NY KONTROLL': 'not_checked' });
export const ÅRSAKSKLASSER = Object.freeze(['feil', 'tomt', 'ukjent', 'brudd']);
export const ETAPPETYPER = Object.freeze(['kollektiv', 'gå', 'opphold', 'måltid']);
export const ETAPPESTATUS = Object.freeze(['ok', 'tom', 'feil', 'ukjent']);
export const DATAGRUNNLAG = Object.freeze(['bekreftet', 'ukjent']);
export const ÅPNINGSTATUS = Object.freeze(['åpen', 'stengt', 'stenger-for-tidlig', 'ukjent', 'ikke-krevd']);

const iso = ms => (Number.isFinite(ms) ? new Date(ms).toISOString() : null);
const dur = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? Math.round(((b - a) / MIN) * 10) / 10 : null);
const rund = x => Math.round(x * 10) / 10;
const TYPE_AV_ID = { E: 'kollektiv', G: 'gå', O: 'opphold', M: 'måltid' };
const GRUNNLAGKODE = Object.freeze({ 'nasjonal turrute': 'NASJONAL_TURRUTE', 'regional turrute': 'REGIONAL_TURRUTE', utfartsområde: 'UTFARTSOMRÅDE', 'omtalt sted': 'OMTALT_STED', turrute: 'TURRUTE',
  friluftsområde: 'FRILUFTSOMRÅDE', 'kirke eller kulturminne': 'KIRKE_ELLER_KULTURMINNE', spisested: 'SPISESTED', 'sted ved stoppet': 'STED_VED_STOPPET' });

const sted = p => ({ navn: p.navn ?? null, lat: p.lat, lon: p.lon, ...(p.stopId ? { stoppId: p.stopId } : {}) });

function åpning(a) {
  if (!a) return null;
  const ut = { status: a.status };
  if (a.kode) ut.kode = a.kode;
  if (a.årsak) ut.årsak = a.årsak;                                   // MANGLER | FORMAT
  if (a.ukjentGrunn) ut.ukjentGrunn = a.ukjentGrunn;                 // HELLIGDAGSREGEL | SOLSTAND | ANNET_FORMAT
  if (a.ukjentUttrykk) ut.ukjentUttrykk = a.ukjentUttrykk;
  if (a.rå !== undefined) ut.rå = a.rå;
  if (a.normalisert) ut.normalisert = a.normalisert;
  if (a.vurdert) { ut.vurdertFra = iso(a.vurdert.fra); ut.vurdertTil = iso(a.vurdert.til); }
  if (a.åpenTilMs) ut.åpenTil = iso(a.åpenTilMs);
  if (a.stengerMs) ut.stenger = iso(a.stengerMs);
  if (a.åpnerMs) ut.åpner = iso(a.åpnerMs);
  return ut;
}

function etappe(e, nr) {
  const d = e.detalj || {}, ut = { id: e.id, nr, type: e.type, fra: sted(e.fra), til: sted(e.til), start: iso(e.start), slutt: iso(e.slutt), varighetMin: dur(e.start, e.slutt), status: e.status,
    datagrunnlag: e.status === 'ok' ? 'bekreftet' : 'ukjent', kilde: e.kilde };
  if (e.type === 'kollektiv') {
    ut.rolle = e.retur ? 'retur' : e.id === 'E1' ? 'utreise' : 'mellom';
    if (e.status === 'ok') {
      ut.tidskvalitet = e.sanntid === true ? 'sanntid' : e.sanntid === false ? 'rutetid' : null;
      ut.kollektiv = { avgang: iso(d.avgang), ankomst: iso(d.ankomst), klarTid: iso(d.klarMs), bufferMin: d.bufferMin ?? null, ventMin: Number.isFinite(d.avgang) && Number.isFinite(d.klarMs) ? dur(d.klarMs, d.avgang) : 0, bytter: d.bytter ?? 0,
        linjer: (d.linjer || []).map(l => ({ kode: l.kode ?? null, modus: l.modus ?? null, fra: l.fra ?? null, til: l.til ?? null })) };
    }
  }
  if (e.type === 'gå' && e.status === 'ok') ut.gå = { meter: d.gangM, minutter: d.gangMin, tempoMeterPerMin: d.tempoMpMin ?? null };
  if ((e.type === 'opphold' || e.type === 'måltid') && d.opphold) ut.opphold = { minutter: d.opphold.min, type: d.opphold.type, kilde: d.opphold.kilde, navn: d.navn ?? null, ...(d.osmId ? { osmId: d.osmId } : {}) };
  if (e.åpningstid) ut.åpningstid = åpning(e.åpningstid);
  if (e.status !== 'ok' && d.kode) ut.årsak = { kode: d.kode, forklaring: d.tekst || d.feil || null };
  return ut;
}

/**
 * @param pakke    en pakke fra byggPakker (med etapper, kontroll, lunsj, retur, opplevelser, måltid, variant)
 * @param kontekst { scenario (frosset scenario fra lagScenario), kjørt (ISO) | søkt (ms) }
 */
export function tilModell(pakke, { scenario, kjørt } = {}) {
  const es = pakke.etapper || [], k = pakke.kontroll, søkt = Number.isFinite(k.søkt) ? k.søkt : Date.parse(kjørt);
  const ids = new Set(es.map(e => e.id)), forventet = KJEDE[pakke.variant] || KJEDE.V1;
  const grunnAvbrudd = pakke.avbrutt ? pakke.avbrutt.kode : (es.length ? 'FORRIGE_ETAPPE_IKKE_OK' : 'INGEN_ETAPPER');
  const ikkeKontrollert = forventet.filter(id => !ids.has(id)).map(id => ({ id, type: TYPE_AV_ID[id[0]], datagrunnlag: 'ikke_kontrollert', grunn: grunnAvbrudd }));
  const tid = (t) => es.filter(e => e.type === t && e.status === 'ok');
  const sum = (liste, f) => rund(liste.reduce((a, e) => a + (f(e) || 0), 0));
  const kol = tid('kollektiv'), ok = es.filter(e => e.status === 'ok' && Number.isFinite(e.start) && Number.isFinite(e.slutt));
  const kjedeFerdig = es.length > 0 && es[es.length - 1].id === 'E3' && es[es.length - 1].status === 'ok';
  const årsaker = [...['brudd', 'feil', 'tomt', 'ukjent'].flatMap(kl => (k[kl] || []).map(x => ({ klasse: kl, kode: x.kode, etappe: x.etappe ?? null, forklaring: x.tekst ?? null })))];
  const opplevelser = (pakke.opplevelser || []).map((o, i) => { const oe = es.find(e => e.id === (i === 0 ? 'O1' : 'O2')); return { rolle: i === 0 ? 'A' : 'B', navn: o.navn, ...(oe ? { koordinat: { lat: oe.fra.lat, lon: oe.fra.lon } } : {}),
    grunnlag: { kode: GRUNNLAGKODE[o.grunnlag.etikett] || 'UKJENT_TYPE', etikett: o.grunnlag.etikett, fakta: o.grunnlag.fakta || [] }, innendørs: !!o.innendørs,
    opphold: { minutter: o.opphold.min, type: o.opphold.type, kilde: o.opphold.kilde }, åpningstid: oe ? åpning(oe.åpningstid) : null }; });
  const M = es.find(e => e.id === 'M');
  const modell = {
    modell: MODELL, modellVersjon: MODELL_VERSJON, id: pakke.id, variant: pakke.variant || 'V1',
    kontroll: { kontrollert: iso(søkt), gyldigTil: iso(søkt + SØK_GYLDIG_MS), gyldighetMin: SØK_GYLDIG_MS / MIN },
    scenario: scenario ? { tidssone: 'Europe/Oslo', startpunkt: { navn: scenario.start.navn ?? null, lat: scenario.start.lat, lon: scenario.start.lon }, dato: scenario.dato ?? null, tidligstAvreise: iso(scenario.tidligst), senestHjemkomst: iso(scenario.senest),
      gange: { maksMinutter: scenario.maksGangMin, bufferMinutter: scenario.gangbufferMin, tempo: scenario.gangtempo }, grenser: { ...scenario.grenser }, lunsj: { radiusMeter: scenario.lunsj.radiusM, områder: [...scenario.lunsj.områder], maksKontroll: scenario.lunsj.maksKontroll, søk: scenario.lunsj.søk },
      retur: { vinduerMin: [...scenario.retur.vinduerMin], antallPerSøk: scenario.retur.antallPerSøk }, måltidMinutter: scenario.måltidMin,
      antakelser: { merking: ANTAKELSER.merking, oppholdMin: { ...ANTAKELSER.oppholdMin }, måltidMin: ANTAKELSER.måltidMin }, overstyrt: [...(scenario.provenanse ? scenario.provenanse.overstyrt : [])] } : null,
    startpunkt: scenario ? { navn: scenario.start.navn ?? null, lat: scenario.start.lat, lon: scenario.start.lon } : null,
    opplevelser, måltid: M && M.status === 'ok' ? { navn: M.detalj.navn, koordinat: { lat: M.fra.lat, lon: M.fra.lon }, ...(M.detalj.osmId ? { osmId: M.detalj.osmId } : {}), opphold: { minutter: M.detalj.opphold.min, type: M.detalj.opphold.type, kilde: M.detalj.opphold.kilde }, åpningstid: åpning(M.åpningstid) } : null,
    etapper: es.map((e, i) => etappe(e, i + 1)), ikkeKontrollert,
    sammendrag: { totalMin: es.length && ok.length ? dur(es[0].start, ok[ok.length - 1].slutt) : null, kompletteKjeden: kjedeFerdig, reiseMin: sum(kol, e => (e.slutt - e.start) / MIN), gangMin: sum(tid('gå'), e => (e.slutt - e.start) / MIN),
      ventMin: sum(kol, e => (e.detalj.avgang - (e.detalj.klarMs ?? e.detalj.avgang)) / MIN), oppholdMin: sum([...tid('opphold'), ...tid('måltid')], e => (e.slutt - e.start) / MIN), bytter: kol.reduce((a, e) => a + (e.detalj.bytter || 0), 0) },
    status: { kode: k.ord, intern: k.status, årsaker, grenser: (k.grenser || []).map(g => ({ navn: g.navn, maksMin: g.maksMin, verdiMin: g.verdiMin, status: g.status, ...(g.etappe ? { etappe: g.etappe } : {}), ...(g.grunn ? { grunn: g.grunn } : {}) })),
      ufullstendig: !!k.ufullstendig, ...(pakke.avbrutt ? { avbrutt: { kode: pakke.avbrutt.kode, etappe: pakke.avbrutt.etappe ?? null } } : {}) },
    proveniens: {
      datakilder: { kollektiv: 'Entur Journey Planner (tripGQL)', gange: 'Valhalla (fetchWalkRoute)', steder: 'fetchNearbyPlaces (Geoapify + Overpass)', opplevelser: 'Kartverket, Miljødirektoratet, Wikidata, OSM (hentOpplevelser)' },
      lunsj: pakke.lunsj ? { søkt: pakke.lunsj.søkt !== false, stederKall: pakke.lunsj.stederKall ?? null, kandidatTelling: (pakke.lunsj.kandidatTelling || []).map(t => ({ ...t })), kandidater: pakke.lunsj.kandidater ?? null, kontrollert: pakke.lunsj.kontrollert,
        forsøk: (pakke.lunsj.forsøk || []).map(f => ({ nr: f.nr ?? null, navn: f.navn, områder: f.områder, variant: f.variant ?? null, utfall: f.utfall, grunn: f.grunn ?? null, gåMinutter: f.gåMin ?? null })), valgt: pakke.lunsj.valgt ? { navn: pakke.lunsj.valgt.navn, variant: pakke.lunsj.valgt.variant, områder: pakke.lunsj.valgt.områder.map(o => ({ ...o })), kilder: pakke.lunsj.valgt.kilder.map(x => ({ ...x })), åpning: pakke.lunsj.valgt.åpning, rå: pakke.lunsj.valgt.rawHours } : null } : null,
      retur: pakke.retur ? { forespurt: pakke.retur.forespurt.map(f => ({ søkt: iso(f.søkMs), vinduMin: f.vinduMin, antall: f.antall, status: f.status, funnet: f.funnet })), antallAlternativer: pakke.retur.antallAlternativer, førsteReturnerteErValgt: !!pakke.retur.førsteReturnerteErValgt,
        alternativer: pakke.retur.alternativer.map(a => ({ avgang: iso(a.avgang), ankomst: iso(a.ankomst), linjer: [...a.linjer], fraSøkVinduMin: a.fraSøkVinduMin, utfall: a.vurdering.utfall })),
        valgt: pakke.retur.valgt ? { avgang: iso(pakke.retur.valgt.avgang), ankomst: iso(pakke.retur.valgt.ankomst), innenforRamme: !!pakke.retur.valgt.innenforRamme } : null } : null,
      begrensninger: ['TRIPGQL_STØTTER_IKKE_ARRIVEBY', 'RETURSØK_IKKE_UTTØMMENDE', 'RETURSØK_IKKE_OPTIMALISERT', 'OPPHOLDSTIDER_ER_SCENARIOANTAKELSER', ...(kol.some(e => e.sanntid === false) ? ['TIDER_ER_RUTETID_IKKE_SANNTID'] : []),
        ...(årsaker.some(a => a.kode === 'ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID') ? ['ÅPNINGSTIDSFORMAT_IKKE_TOLKBART'] : [])],
      returBegrensning: { arriveBy: RETURSØK_BEGRENSNING.arriveBy, uttømmende: RETURSØK_BEGRENSNING.uttømmende, optimalisert: RETURSØK_BEGRENSNING.optimalisert } },
  };
  return modell;
}

/* ── Validator (ingen avhengigheter) ──────────────────────────────────── */
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const erIso = s => typeof s === 'string' && ISO_RE.test(s) && Number.isFinite(Date.parse(s));
const erTall = x => typeof x === 'number' && Number.isFinite(x);
const erKoord = c => c && erTall(c.lat) && erTall(c.lon);

/** Kontrollerer at et objekt er en gyldig modell av major-versjon 1. @returns { ok:boolean, feil:string[] } */
export function validerModell(m) {
  const f = [], krev = (b, t) => { if (!b) f.push(t); };
  if (!m || typeof m !== 'object') return { ok: false, feil: ['modellen er ikke et objekt'] };
  krev(m.modell === MODELL, 'modell må være «opplevelsespakke»');
  krev(typeof m.modellVersjon === 'string' && /^\d+\.\d+\.\d+$/.test(m.modellVersjon), 'modellVersjon må være semver');
  krev(typeof m.modellVersjon === 'string' && m.modellVersjon.split('.')[0] === MODELL_VERSJON.split('.')[0], 'ukjent major-versjon');
  krev(typeof m.id === 'string' && m.id.length > 0, 'id mangler');
  krev(m.kontroll && erIso(m.kontroll.kontrollert) && erIso(m.kontroll.gyldigTil) && Date.parse(m.kontroll.gyldigTil) > Date.parse(m.kontroll.kontrollert), 'kontroll.kontrollert/gyldigTil må være ISO-tider med gyldigTil etter kontrollert');
  const sc = m.scenario;
  krev(sc && sc.tidssone === 'Europe/Oslo' && erKoord(sc.startpunkt) && erIso(sc.tidligstAvreise) && erIso(sc.senestHjemkomst) && Date.parse(sc.senestHjemkomst) > Date.parse(sc.tidligstAvreise), 'scenario: tidssone, startpunkt og tidsramme påkrevd');
  krev(sc && sc.grenser && ['maksUtreiseMin', 'maksVentMin', 'maksTotalMin'].every(k => erTall(sc.grenser[k]) && sc.grenser[k] > 0), 'scenario.grenser må ha de tre grensene');
  krev(sc && sc.antakelser && sc.antakelser.oppholdMin && sc.antakelser.merking, 'scenario.antakelser (oppholdstidene er scenarioantakelser) påkrevd');
  krev(erKoord(m.startpunkt), 'startpunkt mangler');
  krev(Array.isArray(m.opplevelser) && m.opplevelser.length === 2, 'nøyaktig to opplevelser');
  for (const o of m.opplevelser || []) krev(o && ['A', 'B'].includes(o.rolle) && o.navn && o.grunnlag && o.grunnlag.kode && o.opphold && erTall(o.opphold.minutter) && o.opphold.kilde === 'scenarioantakelse', 'opplevelse: rolle, navn, grunnlag.kode og opphold (scenarioantakelse) påkrevd');
  krev(m.måltid === null || (m.måltid && m.måltid.navn && m.måltid.opphold && m.måltid.åpningstid && ÅPNINGSTATUS.includes(m.måltid.åpningstid.status)), 'måltid må være null eller ha navn, opphold og åpningstid');
  krev(Array.isArray(m.etapper) && m.etapper.length > 0, 'etapper påkrevd');
  const ids = new Set();
  let forrigeSlutt = null;
  for (const e of m.etapper || []) {
    krev(e && typeof e.id === 'string' && !ids.has(e.id), 'etappe-id må være unik'); ids.add(e && e.id);
    krev(e && ETAPPETYPER.includes(e.type) && ETAPPESTATUS.includes(e.status) && DATAGRUNNLAG.includes(e.datagrunnlag), `etappe ${e && e.id}: type, status og datagrunnlag må være gyldige`);
    krev(e && (e.status === 'ok') === (e.datagrunnlag === 'bekreftet'), `etappe ${e && e.id}: datagrunnlag «bekreftet» hvis og bare hvis status «ok»`);
    krev(e && erKoord(e.fra) && erKoord(e.til), `etappe ${e && e.id}: fra/til må ha koordinater`);
    if (e && e.status === 'ok') {
      krev(erIso(e.start) && erIso(e.slutt) && Date.parse(e.slutt) >= Date.parse(e.start) && erTall(e.varighetMin), `etappe ${e.id}: start/slutt/varighet`);
      if (forrigeSlutt != null && erIso(e.start)) krev(Date.parse(e.start) >= forrigeSlutt, `etappe ${e.id} begynner før forrige er ferdig (kronologi)`);
      if (erIso(e.slutt)) forrigeSlutt = Date.parse(e.slutt);
      if (e.type === 'kollektiv') krev(e.kollektiv && erIso(e.kollektiv.avgang) && erIso(e.kollektiv.ankomst) && erTall(e.kollektiv.ventMin) && Array.isArray(e.kollektiv.linjer) && ['utreise', 'mellom', 'retur'].includes(e.rolle), `etappe ${e.id}: kollektivdetaljer og rolle`);
      if (e.type === 'gå') krev(e.gå && erTall(e.gå.meter) && erTall(e.gå.minutter), `etappe ${e.id}: gangdetaljer`);
      if (e.type === 'opphold' || e.type === 'måltid') krev(e.opphold && erTall(e.opphold.minutter) && e.opphold.kilde === 'scenarioantakelse', `etappe ${e.id}: opphold er en scenarioantakelse`);
    } else krev(e && e.årsak && e.årsak.kode, `etappe ${e && e.id}: etappe som ikke er ok må ha årsakskode`);
  }
  krev(Array.isArray(m.ikkeKontrollert) && m.ikkeKontrollert.every(x => x.id && !ids.has(x.id) && x.datagrunnlag === 'ikke_kontrollert' && x.grunn), 'ikkeKontrollert: unike id-er (ikke blant etappene), datagrunnlag «ikke_kontrollert» og grunn');
  const s = m.sammendrag;
  krev(s && ['reiseMin', 'gangMin', 'ventMin', 'oppholdMin', 'bytter'].every(k => erTall(s[k]) && s[k] >= 0) && (s.totalMin === null || erTall(s.totalMin)) && typeof s.kompletteKjeden === 'boolean', 'sammendrag: tall og kompletteKjeden påkrevd');
  const st = m.status;
  krev(st && STATUS_KODER.includes(st.kode) && STATUS_INTERN[st.kode] === st.intern, 'status.kode og status.intern må være konsistente');
  krev(st && Array.isArray(st.årsaker) && st.årsaker.every(a => ÅRSAKSKLASSER.includes(a.klasse) && typeof a.kode === 'string' && a.kode.length), 'status.årsaker: klasse (feil|tomt|ukjent|brudd) og kode');
  if (st) {
    const kl = new Set(st.årsaker.map(a => a.klasse));
    krev(st.kode !== 'IKKE GJENNOMFØRBAR' || kl.has('brudd'), 'IKKE GJENNOMFØRBAR krever minst én brudd-årsak');
    krev(st.kode !== 'GJENNOMFØRBAR' || st.årsaker.length === 0, 'GJENNOMFØRBAR kan ikke ha årsaker (feil/tomt/ukjent/brudd)');
    krev(st.kode !== 'GJENNOMFØRBAR' || (m.ikkeKontrollert.length === 0 && s && s.kompletteKjeden), 'GJENNOMFØRBAR krever komplett kjede uten ikke-kontrollerte etapper');
    krev(!st.årsaker.some(a => a.klasse === 'brudd') || st.kode === 'IKKE GJENNOMFØRBAR' || st.kode === 'KREVER NY KONTROLL', 'brudd-årsak er bare forenlig med IKKE GJENNOMFØRBAR (eller utløpt kontroll)');
  }
  krev(m.proveniens && m.proveniens.returBegrensning && m.proveniens.returBegrensning.arriveBy === false && m.proveniens.returBegrensning.uttømmende === false && Array.isArray(m.proveniens.begrensninger) && m.proveniens.begrensninger.includes('TRIPGQL_STØTTER_IKKE_ARRIVEBY'), 'proveniens: returbegrensningen (arriveBy: false, uttømmende: false) må stå');
  return { ok: f.length === 0, feil: f };
}
