#!/usr/bin/env node
/**
 * TRACER (B0 → B1): OPPLEVELSESPAKKE — kjeden start → reise → opplevelse → lunsj → opplevelse → retur (ingen appendring).
 *
 * B1: logikken bor nå i src/pakker/* (rene, isolerte moduler: konstanter, tid, scenario, grenser, apning, lunsj, retur, planlegg, valider,
 * sammensetning, pakke). Denne filen er bare live-adapterne (som leser eksisterende moduler uten å endre dem), hovedprogrammet og
 * sammendraget. Ingenting i appen importerer noe herfra eller fra src/pakker.
 *
 * FIRE KLASSER AV «DET GIKK IKKE», aldri blandet: feil (API_FEIL_*) · tomt (TOMT_*) · ukjent (*_UKJENT_*, *_IKKE_TOLKBAR_*, GANGRUTE_MANGLER) ·
 * bekreftet brudd (BRUDD_*, inkl. realismegrensene). Se docs/pakker.md.
 *
 * Kjør fra repo-roten (live krever nett; sandkassen når ikke Entur/Valhalla/Overpass — bruk CI, .github/workflows/pakker-live.yml):
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerPakker.mjs --live [--start mortensrud,nesttun] [--ut /tmp/pakker]
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerPakker.mjs --mock                 (konstruerte kilder, ingen nett)
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerPakker.mjs --sammendrag fil.json  (markdown av et tidligere resultat)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lagScenario } from '../src/pakker/scenario.js';
import { byggPakker } from '../src/pakker/pakke.js';
import { ANTAKELSER, RETURSØK_BEGRENSNING, STANDARD_GRENSER, GRENSE_BEGRUNNELSE } from '../src/pakker/konstanter.js';
import { nesteLørdag, osloKlokke, osloMs } from '../src/pakker/tid.js';
import { avkastning, poster, sveipGrenser, kontrollgrenseAnalyse, repeterbarhet, verdifordeling, pakkeKlasse, startKlasse, SVEIP } from '../src/pakker/analyse.js';
import { tilModell, validerModell } from '../src/pakker/resultatmodell.js';

/* ── Sammendrag (markdown, til jobbsammendraget) ──────────────────────── */
/** Kildestatus-seksjonen (B): ADVARSEL-blokk øverst når en underkilde har feilet; tabell med ok/feil/mangler pr. kilde og startpunkt. Tom når ingen opptak har kildestatus (eldre opptak) eller alt er ok. */
export function kildeSeksjon(poster) {
  const med = poster.filter(p => p.s.kildestatus && Object.keys(p.s.kildestatus).length), adv = poster.flatMap(p => (p.s.advarsler || []).map(a => `${p.dato || ''} ${p.s.navn}: ${a}`.trim()));
  if (!adv.length) return [];
  const L = ['## ADVARSEL: kilder feilet (kandidater tapt uten at søket stoppet)', '', ...adv.map(a => `- ${a}`), '', '| startpunkt | kilde | ok | feil | mangler |', '|---|---|---|---|---|'];
  for (const p of med) for (const [n, s] of Object.entries(p.s.kildestatus)) L.push(`| ${p.dato ? p.dato + ' ' : ''}${p.s.navn} | ${n} | ${s.ok} | ${s.feil} | ${s.mangler} |`);
  return [...L, ''];
}
export function sammendragMd(res) {
  const L = [`# Pakker — ${res.modus} (${res.kjørt})`, '', `**Antakelser** (${ANTAKELSER.merking}): opphold ${JSON.stringify(ANTAKELSER.oppholdMin)}, måltid ${ANTAKELSER.måltidMin} min, buffer ${ANTAKELSER.gangbufferMin} min, maks gange ${ANTAKELSER.maksGangMin} min.`,
    `**Realismegrenser** (standard, valgt etter B0): ${JSON.stringify(res.grenser || STANDARD_GRENSER)}.`, '', `**Retursøk:** ${RETURSØK_BEGRENSNING.merknad}`, ''];
  L.push(...kildeSeksjon(res.startpunkter.map(s => ({ s }))));
  for (const s of res.startpunkter) {
    L.push(`## ${s.navn} — ${s.scenario ? s.scenario.dato + ' ' + osloKlokke(s.scenario.tidligst) + '–' + osloKlokke(s.scenario.senest) : ''}`);
    if (!s.pakker.length) L.push('_ingen pakke_');
    for (const p of s.pakker) {
      L.push(`### ${p.tittel} — **${p.kontroll.ord}** (${p.retning}, ${p.variant || 'V1'})`, `- opplevelser: ${p.opplevelser.map(o => `${o.navn} (${o.grunnlag.etikett}, opphold ${o.opphold.min} min ${o.opphold.kilde}${o.innendørs ? ', innendørs' : ''})`).join('; ')}`,
        `- lunsj: ${p.måltid ? `${p.måltid.navn} — ${p.måltid.åpning.label}` : '–'}`, `- tall: ${JSON.stringify(p.nøkkeltall)}`);
      if (p.lunsj) L.push(`- lunsjsøk: ${(p.lunsj.kandidatTelling || []).map(t => `${t.id}: ${t.funnet} funnet / ${t.nye} nye / ${t.duplikater} dupl. (${t.status})`).join(' · ')}; kontrollert ${p.lunsj.kontrollert}${p.lunsj.valgt ? `; valgt ${p.lunsj.valgt.navn} (${p.lunsj.valgt.variant}, ${p.lunsj.valgt.områder.map(o => o.type).join('+')})` : ''}`);
      for (const e of p.etapper) L.push(`  - ${e.id} ${e.type} ${osloKlokke(e.start)}→${osloKlokke(e.slutt)} [${e.status}]${e.detalj && e.detalj.opphold ? ` opphold ${e.detalj.opphold.min} min (${e.detalj.opphold.kilde})` : ''}${e.detalj && e.detalj.linjer ? ' ' + e.detalj.linjer.map(l => l.kode).join('→') : ''}${e.detalj && e.detalj.ventMin ? ` vent ${e.detalj.ventMin}` : ''}`);
      if (p.retur) L.push(`- retur: ${p.retur.forespurt.length} søk (${p.retur.forespurt.map(f => f.status + '/' + f.funnet).join(', ')}), ${p.retur.antallAlternativer} unike alternativer, valgt ${p.retur.valgt ? osloKlokke(p.retur.valgt.avgang) + '→' + osloKlokke(p.retur.valgt.ankomst) + (p.retur.valgt.innenforRamme ? '' : ' (FOR SENT)') : '–'}, første returnerte ${p.retur.førsteReturnerteErValgt ? 'ER' : 'er IKKE'} valgt`);
      for (const k of ['brudd', 'feil', 'tomt', 'ukjent']) if (p.kontroll[k].length) L.push(`- ${k}: ${p.kontroll[k].map(x => x.kode).join(', ')}`);
      const g = (p.kontroll.grenser || []).filter(x => x.status !== 'innenfor'); if (g.length) L.push(`- grenser: ${g.map(x => `${x.navn} ${x.status}${x.verdiMin != null ? ' ' + x.verdiMin + '/' + x.maksMin : ''}`).join(', ')}`);
    }
    for (const f of s.forsøk) L.push(`- forsøk uten pakke${f.retning ? ' (' + f.retning + ')' : ''}: \`${f.kode}\` — ${f.tekst}`);
    L.push('');
  }
  return L.join('\n');
}

/** Utvalget av steder per retning: første, midterste og siste (spredt). Eksportert så diagnosen og testen bruker NØYAKTIG samme funksjon. */
export const spredt = (xs, n) => (xs.length <= n ? xs.slice() : Array.from({ length: n }, (_, i) => xs[Math.round(i * (xs.length - 1) / (n - 1))]));

/* ── Live-adaptere (bare i live-kjøring; leser eksisterende moduler uten å endre dem) ─ */
/**
 * A: Wikimedia (Wikidata) svarer 403 («Please set a user-agent») på Nodes standard User-Agent («node») og på tom UA — se docs/wikidata-avklaring.md. Nettleseren sender sin egen UA, så appen er upåvirket;
 * live-traceren kjører i Node og må sende en. Generisk produktnavn/versjon: ingen kontakt- eller prosjektopplysninger sendes til eksterne tjenester.
 */
export const KLIENT_UA = 'pakker-live/1.0';
export const hentHoder = accept => ({ 'User-Agent': KLIENT_UA, ...(accept ? { Accept: accept } : {}) });
/**
 * json()/tekst() for opplevelseskildene: sender UA, kaster «HTTP n» ved feil, og LOGGER feilgrunnene pr. vert (B). `fetchFn` injiseres (tester). Feilene kastes videre som før: det er hentOpplevelser som svelger dem
 * (Promise.allSettled), og det var nettopp derfor Wikidata-feilen var usynlig i opptakene.
 */
export function lagHentere(fetchFn) {
  const grunner = {};
  const logg = (url, e) => { let v = 'ukjent'; try { v = new URL(url).host; } catch { /* ugyldig URL: «ukjent» */ } const g = (grunner[v] = grunner[v] || {}), t = String((e && e.message) || e).slice(0, 60); g[t] = (g[t] || 0) + 1; };
  const hent = async (url, accept, les) => { try { const r = await fetchFn(url, { headers: hentHoder(accept) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r[les](); } catch (e) { logg(url, e); throw e; } };
  return { json: url => hent(url, 'application/json', 'json'), tekst: url => hent(url, null, 'text'), feilgrunner: () => JSON.parse(JSON.stringify(grunner)) };
}
export async function liveKilder() {
  const [{ enturFetch, fetchMedFrist }, { tripGQL }, { fetchWalkRoute }, { measurePath }, { fetchNearbyPlaces, PLACE_CATS }, { utforsk }, ett, ok] = await Promise.all([
    import('../src/api/http.js'), import('../src/api/queries.js'), import('../src/api/route.js'), import('../src/ui/path.js'), import('../src/api/places.js'),
    import('../src/nettverksutforsker.js'), import('../src/ettBytte.js'), import('../src/api/opplevelserKilder.js')]);
  const hentEntur = (_n, req) => enturFetch(req.url, { method: req.method, body: req.body, headers: req.body ? { 'Content-Type': 'application/json' } : {} })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const { json, tekst, feilgrunner } = lagHentere(fetchMedFrist);
  let siste = null;   // diagnose (tracerRanheim.mjs): siste utforsk-resultat og ettByttePer-svar
  const URL = 'https://api.entur.io/journey-planner/v3/graphql';
  const lunsj = PLACE_CATS.find(c => c.label === 'lunsj').amenities;
  const stedCache = new Map();
  return {
    nå: () => Date.now(),
    feilgrunner,
    siste: () => siste,
    async retninger(start, sc) {
      try {
        const res = await utforsk({ posisjon: { lat: start.lat, lon: start.lon }, tid: new Date(sc.tidligst).toISOString() }, { hent: hentEntur });
        const feilet = ((res && res.rapport && res.rapport.feiledeKall) || []).length > 0;
        const svar = ett.ettByttePer(res, { lat: start.lat, lon: start.lon }, 'retning');
        if (feilet && svar.ingen) return { status: 'feil', feil: 'utforskeren: kall feilet' };
        siste = { res, svar };
        const rader = (svar.rader || []).slice().sort((a, b) => Math.min(...a.punkter.map(p => p.m ?? Infinity)) - Math.min(...b.punkter.map(p => p.m ?? Infinity)));
        return { status: 'ok', retninger: rader.map(r => ({ navn: r.retningNavn, punkter: r.punkter.filter(p => p.id && Number.isFinite(p.lat)).map(p => ({ id: p.id, navn: p.navn || p.name, lat: p.lat, lon: p.lon, m: p.m })) })).filter(r => r.punkter.length >= 2) };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
    async opplevelser(stopp) {
      try {
        const r = await ok.hentOpplevelser(stopp, { hent: { json, tekst, smil: async () => ({ rader: [], mangler: true }) } });
        if (!r) return { status: 'feil', liste: [] };
        const alleFeil = ['turrute', 'miljodir', 'wikidata'].every(k => r.status && r.status[k] === 'feil');
        return { status: alleFeil ? 'feil' : (r.liste.length ? 'ok' : 'tom'), liste: r.liste, kilder: r.status, delvisFeil: Object.keys(r.status || {}).filter(k => r.status[k] === 'feil') };
      } catch (e) { return { status: 'feil', liste: [], feil: String(e && e.message || e) }; }
    },
    /** Lunsjsøk rundt ett søkeområde (opplevelse A, stopp 1 eller stopp 2) via fetchNearbyPlaces (Geoapify + Overpass). */
    async steder(område, radius) {
      const k = `${område.lat.toFixed(4)},${område.lon.toFixed(4)},${radius}`;
      if (!stedCache.has(k)) stedCache.set(k, fetchNearbyPlaces(område.lat, område.lon, lunsj, 12, radius).then(s => (s.length ? { status: 'ok', steder: s } : { status: 'tom', steder: [] }), e => ({ status: 'feil', feil: String(e && e.message || e), steder: [] })));
      return stedCache.get(k);
    },
    async gå(fra, til) {
      const linje = await fetchWalkRoute({ lat: fra.lat, lon: fra.lon }, { lat: til.lat, lon: til.lon });
      const mål = linje && linje.length ? measurePath(linje) : null;
      return mål && Number.isFinite(mål.total) ? { status: 'ok', m: mål.total, polylinje: linje } : { status: 'mangler' };
    },
    async kollektiv(fra, til, ms, n) {
      // Samme argumentliste som reisesøkGql (src/reisebekreftelse.js): minimal, keepTime, coach, ider.
      const f = fra.id ? fra.id : { lat: fra.lat, lon: fra.lon }, t = til.id ? til.id : { lat: til.lat, lon: til.lon };
      const q = tripGQL(f, t, null, n, 1.3, ms, true, true, true, false, false, false, false, true);
      try {
        const j = await hentEntur('pakker: kollektiv', { url: URL, method: 'POST', body: JSON.stringify({ query: q }) });
        if (j && j.errors && j.errors.length) return { status: 'feil', feil: 'GraphQL: ' + String(j.errors[0].message).slice(0, 160) };
        return { status: 'ok', mønstre: (j && j.data && j.data.trip && j.data.trip.tripPatterns) || [] };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
  };
}

/* ── Måling: antall kall og responstid per kilde ─────────────────────── */
const KILDER = ['retninger', 'opplevelser', 'steder', 'gå', 'kollektiv'];
const RASK_MS = 15;   // under dette antas et svar å komme fra en cache (fetchNearbyPlaces har 10 min, hentOpplevelser 24 t); sies i rapporten
/** Pakker kildene inn og teller kall, feil, responstid og antatte cachetreff. */
export function målt(kilder) {
  const t = Object.fromEntries(KILDER.map(k => [k, { n: 0, feil: 0, mangler: 0, ms: 0, maksMs: 0, raske: 0 }]));
  const wrap = Object.assign({}, kilder), ukilder = {};
  for (const k of KILDER) wrap[k] = async (...a) => {
    const t0 = Date.now(); let r, kastet = false;
    // B: status pr. UNDERKILDE (turrute/miljodir/wikidata) — en delvis feil gir ellers «ok» på totalen og er usynlig.
    try { r = await kilder[k](...a); if (k === 'opplevelser' && r && r.kilder) for (const [n, s] of Object.entries(r.kilder)) { const u = (ukilder[n] = ukilder[n] || { ok: 0, feil: 0, mangler: 0 }); u[s === 'feil' ? 'feil' : s === 'mangler' ? 'mangler' : 'ok']++; } } catch (e) { kastet = true; throw e; } finally {
      const ms = Date.now() - t0, x = t[k]; x.n++; x.ms += ms; x.maksMs = Math.max(x.maksMs, ms); if (ms < RASK_MS) x.raske++;
      if (kastet || (r && r.status === 'feil')) x.feil++; else if (r && r.status === 'mangler') x.mangler++;
    }
    return r;
  };
  return { kilder: wrap, øyeblikk: () => JSON.parse(JSON.stringify(t)), kildestatus: () => JSON.parse(JSON.stringify(ukilder)), feilgrunner: () => (kilder.feilgrunner ? kilder.feilgrunner() : {}), nullstill: () => { for (const k of KILDER) t[k] = { n: 0, feil: 0, mangler: 0, ms: 0, maksMs: 0, raske: 0 }; for (const n of Object.keys(ukilder)) delete ukilder[n]; } };
}
/** Advarsler om kilder som feilet helt eller delvis (ellers stille tap av kandidater). Tom liste når alt er ok. `grunner` = { vert: { feilmelding: antall } } (kumulativt for kjøringen). */
export function kildeAdvarsler(ks, grunner = {}) {
  const g = Object.entries(grunner).flatMap(([v, m]) => Object.entries(m).map(([e, n]) => `${v}: ${e} ×${n}`)).join('; ');
  return Object.entries(ks || {}).filter(([, s]) => s.feil > 0).map(([n, s]) => `ADVARSEL: ${n} feilet for ${s.feil} av ${s.ok + s.feil + s.mangler} oppslag — kandidater fra kilden er tapt uten at søket stoppet${g ? ` (årsaker, kumulativt: ${g})` : ''}.`);
}
const sumKall = lister => { const u = Object.fromEntries(KILDER.map(k => [k, { n: 0, feil: 0, mangler: 0, ms: 0, maksMs: 0, raske: 0 }])); for (const l of lister) for (const k of KILDER) for (const f of Object.keys(u[k])) u[k][f] = f === 'maksMs' ? Math.max(u[k][f], l[k][f]) : u[k][f] + l[k][f]; return u; };

/* ── Hovedprogram ─────────────────────────────────────────────────────── */
const STARTPUNKT = { mortensrud: 'mortensrud_dag', nesttun: 'nesttun_dag', ranheim: 'ranheim_dag', tretten: 'tretten_dag' };
const UKEDAG = d => new Date(d + 'T12:00:00Z').toLocaleDateString('nb-NO', { weekday: 'long', timeZone: 'UTC' });
/** Rammen for én dato: samme som B0/B1 (10:00–20:00 Oslo). */
export const rammeFor = dato => { const [å, m, d] = dato.split('-').map(Number); return { dato, tidligst: osloMs(å, m, d, 10, 0), senest: osloMs(å, m, d, 20, 0) }; };
/** Analysemodus: grensene så løse at ingen avbryter (så ALLE verdier finnes og alternative grenser kan sveipes etterpå), og høy kontrollgrense for lunsj. */
/** B4: ubegrenset = standardgrenser (90/60/480) og standardbudsjett for par/stopp/retning, men INGEN ressursgrenser (kall/tid/kandidater) — baseline for å måle hva grensene koster/sparer. */
export const UBEGRENSET = Object.freeze({ utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 } });
export const ANALYSEMODUS = Object.freeze({ grenser: { maksUtreiseMin: 1e6, maksVentMin: 1e6, maksTotalMin: 1e6 }, lunsj: { maksKontroll: 20 } });

export async function kjørDato({ dato, modus, startnavn, lagKilder, hentPos, nå = Date.now() }) {
  const m = målt(await lagKilder()), ramme = rammeFor(dato), startpunkter = [], t0 = Date.now();
  for (const navn of startnavn) {
    const pos = hentPos(navn); m.nullstill();
    const sc = lagScenario({ start: { navn, lat: pos.lat, lon: pos.lon }, ...ramme, ...(modus === 'analyse' ? ANALYSEMODUS : modus === 'ubegrenset' ? UBEGRENSET : {}) });
    console.error(`▶ ${dato} ${modus} ${navn}`);
    const ts = Date.now(), r = await byggPakker(sc, m.kilder);
    const kildestatus = m.kildestatus(), feilgrunner = m.feilgrunner(), advarsler = kildeAdvarsler(kildestatus, feilgrunner);
    for (const a of advarsler) console.error(`⚠ ${dato} ${navn}: ${a}`);
    startpunkter.push({ navn, scenario: sc, ...r, kall: m.øyeblikk(), kildestatus, feilgrunner, advarsler, varighetMs: Date.now() - ts });
  }
  return { dato, ukedag: UKEDAG(dato), modus, kjørt: new Date(nå).toISOString(), startpunkter, kall: sumKall(startpunkter.map(s => s.kall)), varighetMs: Date.now() - t0 };
}

export async function main(argv = process.argv.slice(2)) {
  const si = argv.indexOf('--sammendrag');
  if (si >= 0) { console.log(sammendragMd(JSON.parse(fs.readFileSync(argv[si + 1], 'utf8')))); return null; }
  const ri = argv.indexOf('--rapport');
  if (ri >= 0) { console.log(rapportB2(JSON.parse(fs.readFileSync(argv[ri + 1], 'utf8')))); return null; }
  const arg = (k, std) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true) : std; };
  const live = argv.includes('--live'), mock = argv.includes('--mock');
  if (!live && !mock) { console.error('Bruk --live, --mock, --sammendrag fil.json eller --rapport fil.json'); process.exit(2); }
  const valgte = String(arg('start', Object.keys(STARTPUNKT).join(','))).split(',').map(s => s.trim()).filter(Boolean);
  const datoer = String(arg('datoer', nesteLørdag(Date.now()).dato)).split(',').map(s => s.trim()).filter(Boolean);
  const moduser = { standard: ['standard'], analyse: ['analyse'], begge: ['standard', 'analyse'], progressiv: ['progressiv'], ubegrenset: ['ubegrenset'], b4: ['progressiv', 'ubegrenset'] }[String(arg('modus', 'begge'))] || ['standard', 'analyse'];
  const ut = String(arg('ut', 'scratchpad/data'));
  const { lastOpptak } = await import('../tests/fixtures/entur/avspilling.js');
  const { _tømOpplevelser } = await import('../src/api/opplevelserKilder.js');
  const lagKilder = async () => { _tømOpplevelser(); return live ? liveKilder() : (await import('../tests/fixtures/pakker/konstruerteKilder.js')).konstruerteKilder(); };
  const hentPos = navn => lastOpptak(STARTPUNKT[navn]).scenario.posisjon;
  for (const n of valgte) if (!STARTPUNKT[n]) { console.error('ukjent startpunkt: ' + n); process.exit(2); }
  const nå = Date.now();
  const resultat = { kjørt: new Date(nå).toISOString(), versjon: 'B2', modus: live ? 'live' : 'mock (konstruerte kilder, ingen nett)', antakelser: ANTAKELSER, standardgrenser: STANDARD_GRENSER, grensebegrunnelse: GRENSE_BEGRUNNELSE, retursøk: RETURSØK_BEGRENSNING,
    miljø: { tz: process.env.TZ || null, geoapifyNøkkelFinnes: !!process.env.VITE_GEOAPIFY_KEY, noder: process.version }, kjøringer: [] };
  fs.mkdirSync(ut, { recursive: true });
  // Skriv etter HVER dato: en kjøring som stoppes av tidsgrensen skal ikke miste det som er ferdig.
  for (const dato of datoer) for (const modus of moduser) { resultat.kjøringer.push(await kjørDato({ dato, modus, startnavn: valgte, lagKilder, hentPos })); fs.writeFileSync(path.join(ut, 'pakker-resultat.json'), JSON.stringify(resultat, null, 2)); }
  fs.writeFileSync(path.join(ut, 'pakker-resultat.json'), JSON.stringify(resultat, null, 2));
  const md = rapportB2(resultat);
  fs.writeFileSync(path.join(ut, 'pakker-rapport.md'), md);
  console.log(md);
  return resultat;
}

/* ── Rapport (B2): per dato og startpunkt, repeterbarhet, grenser, lunsj, kall ─ */
export function rapportB2(res) {
  const L = [`# Pakker B2 — ${res.modus} (${res.kjørt})`, '', `Standardgrenser: ${JSON.stringify(res.standardgrenser)}. Analysemodus: grenser av, lunsj-kontrollgrense 20. ${res.antakelser.merking}.`, ''];
  L.push(...kildeSeksjon(res.kjøringer.flatMap(k => k.startpunkter.map(s => ({ s, dato: k.dato })))));
  const std = res.kjøringer.filter(k => k.modus === 'standard' || k.modus === 'progressiv'), ana = res.kjøringer.filter(k => k.modus === 'analyse');
  const ps = poster(std), pa = poster(ana);
  L.push('## 1. Resultat per dato og startpunkt (standardmodus)', '', '| dato | ukedag | startpunkt | tilstand | dekning (undersøkt/identifisert, grad) | pakker (GJ/US/IKKE/KNK) | kall |', '|---|---|---|---|---|---|---|');
  for (const k of std) for (const s of k.startpunkter) {
    const c = o => s.pakker.filter(p => p.kontroll.ord === o).length;
    const dk = s.dekning;   // eldre opptak (B2 og tidligere) har ingen dekning
    L.push(`| ${k.dato} | ${k.ukedag} | ${s.navn} | ${s.tilstand || startKlasse(s.pakker, s.forsøk)} | ${dk ? `${dk.status} ${dk.par.undersøkt + dk.par.bevistAvvistViaStopp + dk.par.utenKombinasjon}/${dk.par.identifisert} (${dk.grad ?? '–'})` : '–'} | ${s.pakker.length} (${c('GJENNOMFØRBAR')}/${c('USIKKER')}/${c('IKKE GJENNOMFØRBAR')}/${c('KREVER NY KONTROLL')}) | ${s.kostnad ? s.kostnad.kallTotalt : '–'} |`);
  }
  L.push('', '## 2. Repeterbarhet (samme start · retning · stopp 1 · stopp 2 på tvers av datoer, standardmodus)', '', '| pakke | ' + std.map(k => k.dato + ' ' + k.ukedag.slice(0, 3)).join(' | ') + ' | gjennomførbar |', '|---|' + std.map(() => '---|').join('') + '---|');
  for (const r of repeterbarhet(ps)) L.push(`| ${r.nøkkel} | ${std.map(k => (r.datoer[k.dato] || '–').replace('GJENNOMFØRBAR', '**GJ**').replace('IKKE GJENNOMFØRBAR', 'IKKE').replace('USIKKER', 'US')).join(' | ')} | ${r.gjennomførbare}/${r.antallDatoer} |`);
  L.push('', '## 3. Realismegrenser: hvilke pakker inkluderes/ekskluderes ved alternative grenser (analysemodus, alle verdier finnes)', '', '| grense | GJ | USIKKER | IKKE | inkludert mot standard | ekskludert mot standard |', '|---|---|---|---|---|---|');
  if (pa.length) for (const r of sveipGrenser(pa)) L.push(`| ${r.navn} | ${r.tellinger['GJENNOMFØRBAR']} | ${r.tellinger['USIKKER']} | ${r.tellinger['IKKE GJENNOMFØRBAR']} | ${r.inkludert.join(', ') || '–'} | ${r.ekskludert.join(', ') || '–'} |`);
  L.push('', 'Verdier for komplette kjeder (analysemodus): ' + verdifordeling(pa).filter(v => v.komplett).map(v => `${v.id.split('|')[0]}@${v.id.split('@')[1]}: utreise ${v.utreiseMin}, vent ${v.ventMaksMin}, total ${v.totalMin} (${v.ord})`).join('; '));
  const kg = pa.length ? kontrollgrenseAnalyse(pa) : null;
  if (kg) { L.push('', '## 4. Lunsj: kontrollgrensen (analysemodus, grense 20)', '', `Pakker med lunsjsøk: ${kg.pakker}.`, '', '| kontrollgrense | åpen funnet | bare ukjent åpningstid | ingen | skjult åpen kandidat |', '|---|---|---|---|---|'); for (const g of kg.perGrense) L.push(`| ${g.grense} | ${g.åpenFunnet} | ${g.bareUkjent} | ${g.ingen} | ${g.skjultÅpen.join(', ') || '–'} |`); }
  const lun = (k) => k.startpunkter.flatMap(s => s.pakker).filter(p => p.lunsj);
  L.push('', '## 5. Lunsjkandidater og kandidater som ikke ble kontrollert (per kjøring)', '', '| dato | modus | pakker | lunsjsøk gjort | søk sparte (avbrutt før lunsj) | kandidater (sum) | kontrollert | ikke kontrollert |', '|---|---|---|---|---|---|---|---|');
  for (const k of res.kjøringer) { const pk = k.startpunkter.flatMap(s => s.pakker), l = lun(k); L.push(`| ${k.dato} | ${k.modus} | ${pk.length} | ${l.filter(p => p.lunsj.søkt).length} | ${l.filter(p => !p.lunsj.søkt).length} | ${l.reduce((a, p) => a + (p.lunsj.kandidater || 0), 0)} | ${l.reduce((a, p) => a + p.lunsj.kontrollert, 0)} | ${l.reduce((a, p) => a + p.lunsj.forsøk.filter(f => f.utfall === 'ikke_kontrollert').length, 0)} |`); }
  L.push('', '## 6. API-kall og responstid per kjøring (kall / feil / mangler / sum ms / maks ms / antatte cachetreff <' + RASK_MS + ' ms)', '', '| dato | modus | ' + KILDER.join(' | ') + ' | varighet s |', '|---|---|' + KILDER.map(() => '---|').join('') + '---|');
  for (const k of res.kjøringer) L.push(`| ${k.dato} | ${k.modus} | ${KILDER.map(x => { const c = k.kall[x]; return `${c.n}/${c.feil}/${c.mangler}/${c.ms}/${c.maksMs}/${c.raske}`; }).join(' | ')} | ${Math.round(k.varighetMs / 1000)} |`);
  const sum = sumKall(res.kjøringer.map(k => k.kall));
  L.push('', 'Sum alle kjøringer: ' + KILDER.map(x => `${x} ${sum[x].n} kall (snitt ${sum[x].n ? Math.round(sum[x].ms / sum[x].n) : 0} ms, ${sum[x].feil} feil)`).join(' · '));
  L.push('', '## 7. Pakker (standardmodus)');
  for (const k of std) for (const s of k.startpunkter) for (const p of s.pakker) L.push(`- ${k.dato} ${s.navn} ${p.retning} ${p.variant}: **${p.kontroll.ord}** (${pakkeKlasse(p)}) ${p.nøkkeltall.totalMin ?? '–'} min${p.måltid ? ', lunsj ' + p.måltid.navn : ''}${p.avbrutt ? ', avbrutt ' + p.avbrutt.kode : ''}; ${[...['brudd', 'feil', 'tomt', 'ukjent'].flatMap(c => p.kontroll[c].map(x => x.kode))].join(', ') || 'ingen årsaker'}`);
  { const alle = std.flatMap(k => k.startpunkter), av = alle.some(s => s.dekning) ? avkastning(alle) : null;
    if (av) { L.push('', '## 10. Avkastning av parbudsjettet (ulike gjennomførbare opplevelsespar blant de k første pakkene per retning)', '', '| k | ' + Object.keys(av.perK).join(' | ') + ' |', '|---|' + Object.keys(av.perK).map(() => '---|').join(''), '| ulike gjennomførbare | ' + Object.values(av.perK).join(' | ') + ' |', '', `Første gjennomførbare pakke kom senest som nr. ${av.senesteFørste} i en retning.`); } }
  const prog = res.kjøringer.filter(k => k.modus === 'progressiv'), ubeg = res.kjøringer.filter(k => k.modus === 'ubegrenset');
  if (prog.length) {
    const rad = (k, s, u) => `| ${k.dato} ${k.ukedag.slice(0, 3)} | ${s.navn} | ${s.første ? `pakke ${s.første.nr}, ${(s.første.tidMs / 1000).toFixed(1)} s, ${s.første.kall} kall` : 'ingen'} | ${(s.tidMs / 1000).toFixed(1)} s | ${s.kostnad.kallTotalt} | ${s.pakker.length} | ${s.stoppetAv || 'fullført'} | ${s.tilstand} | ${u ? `${u.første ? `pakke ${u.første.nr}, ${(u.første.tidMs / 1000).toFixed(1)} s, ${u.første.kall} kall` : 'ingen'}; ${(u.tidMs / 1000).toFixed(1)} s, ${u.kostnad.kallTotalt} kall, ${u.pakker.length} pakker` : '–'} |`;
    L.push('', '## 11. Progressivt søk (B4): tid og kall til første gjennomførbare, mot samme søk uten ressursgrenser', '', '| dato | start | første gjennomførbare | total tid | kall | pakker | stoppet av | tilstand | uten ressursgrenser (første; total) |', '|---|---|---|---|---|---|---|---|---|');
    for (const k of prog) for (const s of k.startpunkter) { const u = (ubeg.find(x => x.dato === k.dato) || { startpunkter: [] }).startpunkter.find(x => x.navn === s.navn); L.push(rad(k, s, u)); }
    L.push('', '## 12. Hurtigbuffer: treff og bom per kilde (progressive søk)', '', '| dato | start | ' + ['opplevelser', 'steder', 'gå', 'kollektiv'].join(' | ') + ' | nettverkskall spart |', '|---|---|---|---|---|---|---|');
    for (const k of prog) for (const s of k.startpunkter) { const c = s.kostnad.cache; if (c) L.push(`| ${k.dato} | ${s.navn} | ${['opplevelser', 'steder', 'gå', 'kollektiv'].map(x => `${c[x].treff}/${c[x].treff + c[x].bom}`).join(' | ')} | ${['opplevelser', 'steder', 'gå', 'kollektiv'].reduce((a, x) => a + c[x].treff, 0)} |`); }
  }
  const med = std.flatMap(k => k.startpunkter.filter(s => s.dekning).map(s => ({ k, s })));
  if (med.length) {
    L.push('', '## 8. Dekning per start og dato (standardmodus)', '', '| dato | start | identifiserte par | undersøkt | bevist avvist via stopp | uten kombinasjon | ikke undersøkt | årsaker (ikke undersøkt) | utfall (undersøkte) | grad |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const { k, s } of med) { const d = s.dekning, å = Object.entries(d.ikkeUndersøkt).filter(([, v]) => v).map(([a, v]) => `${a} ${v}`).join(', ') || '–', u = Object.entries(d.utfall).filter(([, v]) => v).map(([a, v]) => `${a} ${v}`).join(', ') || '–'; L.push(`| ${k.dato} | ${s.navn} | ${d.par.identifisert} | ${d.par.undersøkt} | ${d.par.bevistAvvistViaStopp} | ${d.par.utenKombinasjon} | ${d.par.ikkeUndersøkt} | ${å} | ${u} | ${d.grad ?? '–'} |`); }
    L.push('', '## 9. Kostnad per start og dato (kall per kilde)', '', '| dato | start | ' + KILDER.join(' | ') + ' | sum kall | sum ms |', '|---|---|' + KILDER.map(() => '---|').join('') + '---|---|');
    for (const { k, s } of med) { const c = s.kostnad; L.push(`| ${k.dato} | ${s.navn} | ${KILDER.map(x => c.kall[x]).join(' | ')} | ${c.kallTotalt} | ${KILDER.reduce((a, x) => a + c.ms[x], 0)} |`); }
  }
  return L.join('\n');
}

// Under vite-node er argv[1] vite-node selv (skriptet er fjernet fra argv), så hovedprogrammet kjennes på flaggene. Aldri under vitest.
const _erHovedprogram = !process.env.VITEST && !process.argv.includes('--ranheim') && (process.argv.includes('--live') || process.argv.includes('--mock') || process.argv.includes('--sammendrag') || process.argv.includes('--rapport')
  || (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])));
if (_erHovedprogram) main().catch(e => { console.error(e); process.exit(1); });
