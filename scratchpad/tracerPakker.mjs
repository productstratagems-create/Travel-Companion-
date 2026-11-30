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
import { nesteLørdag, osloKlokke } from '../src/pakker/tid.js';

/* ── Sammendrag (markdown, til jobbsammendraget) ──────────────────────── */
export function sammendragMd(res) {
  const L = [`# Pakker — ${res.modus} (${res.kjørt})`, '', `**Antakelser** (${ANTAKELSER.merking}): opphold ${JSON.stringify(ANTAKELSER.oppholdMin)}, måltid ${ANTAKELSER.måltidMin} min, buffer ${ANTAKELSER.gangbufferMin} min, maks gange ${ANTAKELSER.maksGangMin} min.`,
    `**Realismegrenser** (standard, valgt etter B0): ${JSON.stringify(res.grenser || STANDARD_GRENSER)}.`, '', `**Retursøk:** ${RETURSØK_BEGRENSNING.merknad}`, ''];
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

/* ── Live-adaptere (bare i live-kjøring; leser eksisterende moduler uten å endre dem) ─ */
async function liveKilder() {
  const [{ enturFetch, fetchMedFrist }, { tripGQL }, { fetchWalkRoute }, { measurePath }, { fetchNearbyPlaces, PLACE_CATS }, { utforsk }, ett, ok] = await Promise.all([
    import('../src/api/http.js'), import('../src/api/queries.js'), import('../src/api/route.js'), import('../src/ui/path.js'), import('../src/api/places.js'),
    import('../src/nettverksutforsker.js'), import('../src/ettBytte.js'), import('../src/api/opplevelserKilder.js')]);
  const hentEntur = (_n, req) => enturFetch(req.url, { method: req.method, body: req.body, headers: req.body ? { 'Content-Type': 'application/json' } : {} })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const json = url => fetchMedFrist(url, { headers: { Accept: 'application/json' } }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const tekst = url => fetchMedFrist(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  const spredt = (xs, n) => (xs.length <= n ? xs.slice() : Array.from({ length: n }, (_, i) => xs[Math.round(i * (xs.length - 1) / (n - 1))]));
  const URL = 'https://api.entur.io/journey-planner/v3/graphql';
  const lunsj = PLACE_CATS.find(c => c.label === 'lunsj').amenities;
  const stedCache = new Map();
  return {
    nå: () => Date.now(),
    async retninger(start, sc) {
      try {
        const res = await utforsk({ posisjon: { lat: start.lat, lon: start.lon }, tid: new Date(sc.tidligst).toISOString() }, { hent: hentEntur });
        const feilet = ((res && res.rapport && res.rapport.feiledeKall) || []).length > 0;
        const svar = ett.ettByttePer(res, { lat: start.lat, lon: start.lon }, 'retning');
        if (feilet && svar.ingen) return { status: 'feil', feil: 'utforskeren: kall feilet' };
        const rader = (svar.rader || []).slice().sort((a, b) => Math.min(...a.punkter.map(p => p.m ?? Infinity)) - Math.min(...b.punkter.map(p => p.m ?? Infinity)));
        return { status: 'ok', retninger: rader.map(r => ({ navn: r.retningNavn, punkter: spredt(r.punkter.filter(p => p.id && Number.isFinite(p.lat)), 3).map(p => ({ id: p.id, navn: p.navn || p.name, lat: p.lat, lon: p.lon, m: p.m })) })).filter(r => r.punkter.length >= 2) };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
    async opplevelser(stopp) {
      try {
        const r = await ok.hentOpplevelser(stopp, { hent: { json, tekst, smil: async () => ({ rader: [], mangler: true }) } });
        if (!r) return { status: 'feil', liste: [] };
        const alleFeil = ['turrute', 'miljodir', 'wikidata'].every(k => r.status && r.status[k] === 'feil');
        return { status: alleFeil ? 'feil' : (r.liste.length ? 'ok' : 'tom'), liste: r.liste, kilder: r.status };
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

/* ── Hovedprogram ─────────────────────────────────────────────────────── */
const STARTPUNKT = { mortensrud: 'mortensrud_dag', nesttun: 'nesttun_dag', ranheim: 'ranheim_dag', tretten: 'tretten_dag' };
export async function main(argv = process.argv.slice(2)) {
  const si = argv.indexOf('--sammendrag');
  if (si >= 0) { console.log(sammendragMd(JSON.parse(fs.readFileSync(argv[si + 1], 'utf8')))); return null; }
  const arg = (k, std) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true) : std; };
  const live = argv.includes('--live'), mock = argv.includes('--mock');
  if (!live && !mock) { console.error('Bruk --live, --mock eller --sammendrag fil.json'); process.exit(2); }
  const valgte = String(arg('start', Object.keys(STARTPUNKT).join(','))).split(',').map(s => s.trim()).filter(Boolean);
  const ut = String(arg('ut', 'scratchpad/data'));
  const { lastOpptak } = await import('../tests/fixtures/entur/avspilling.js');
  const kilder = live ? await liveKilder() : (await import('../tests/fixtures/pakker/konstruerteKilder.js')).konstruerteKilder();
  const nå = Date.now(), dag = nesteLørdag(nå);
  const resultat = { kjørt: new Date(nå).toISOString(), versjon: 'B1', modus: live ? 'live' : 'mock (konstruerte kilder, ingen nett)', antakelser: ANTAKELSER, grenser: STANDARD_GRENSER, grensebegrunnelse: GRENSE_BEGRUNNELSE, retursøk: RETURSØK_BEGRENSNING,
    miljø: { tz: process.env.TZ || null, geoapifyNøkkelFinnes: !!process.env.VITE_GEOAPIFY_KEY, noder: process.version }, startpunkter: [] };
  for (const navn of valgte) {
    if (!STARTPUNKT[navn]) { console.error('ukjent startpunkt: ' + navn); continue; }
    const pos = lastOpptak(STARTPUNKT[navn]).scenario.posisjon;
    const scenario = lagScenario({ start: { navn, lat: pos.lat, lon: pos.lon }, ...dag });
    console.error(`▶ ${navn} ${dag.dato}`);
    resultat.startpunkter.push({ navn, scenario, ...(await byggPakker(scenario, kilder)) });
  }
  fs.mkdirSync(ut, { recursive: true });
  fs.writeFileSync(path.join(ut, 'pakker-resultat.json'), JSON.stringify(resultat, null, 2));
  const md = sammendragMd(resultat);
  fs.writeFileSync(path.join(ut, 'pakker-sammendrag.md'), md);
  console.log(md);
  return resultat;
}

// Under vite-node er argv[1] vite-node selv (skriptet er fjernet fra argv), så hovedprogrammet kjennes på flaggene. Aldri under vitest.
const _erHovedprogram = !process.env.VITEST && (process.argv.includes('--live') || process.argv.includes('--mock') || process.argv.includes('--sammendrag')
  || (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])));
if (_erHovedprogram) main().catch(e => { console.error(e); process.exit(1); });
