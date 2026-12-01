#!/usr/bin/env node
/**
 * DIAGNOSE (etter B2): hvorfor ble ikke «Ranheim nordvest» bygget på onsdag? Svarer med KANDIDATENE, ikke bare utfallet:
 *   1. hvilke knutepunkt konkurrerte i hver retning, og hvilket som vant (ettByttePer: flest områder → flest steder → id)
 *   2. hvilke steder knutepunktet nådde, og hvilke tracerens `spredt(…, 3)` tok og droppet
 *   3. hvilke opplevelser som fantes ved hvert stopp (valgt og droppet)
 *   4. standard utvalg (som B2) → pakkene og deres status
 *   5. UTVIDET utvalg (diagnose, ikke ny standard): alle ordnede par blant opptil N spredte steder i hver av de to første retningene, under de SAMME
 *      grensene (90/60/480) — finnes det en gjennomførbar pakke som utvalget skjulte?
 * Ingenting her endrer produksjonskode, grenser eller standarder. Kjør i CI (sandkassen når ikke Entur/Overpass/Wikidata/Valhalla):
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerRanheim.mjs --ranheim --live --datoer 2026-12-05,2026-12-09 --ut /tmp/ranheim
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerRanheim.mjs --ranheim --rapport fil.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { lagScenario } from '../src/pakker/scenario.js';
import { byggPakker } from '../src/pakker/pakke.js';
import { pakkeKlasse, startKlasse } from '../src/pakker/analyse.js';
import { liveKilder, rammeFor, spredt } from './tracerPakker.mjs';

const ARG = (argv, k, std) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true) : std; };
const kompakt = p => ({ id: p.id, navn: p.navn, m: p.m, lat: p.lat, lon: p.lon });

/** Knutepunktene som konkurrerer per retning, slik ettByttePer ser dem (samme gruppering og rangering). */
export function konkurrenter(ett, res) {
  const veier = ett.ettByttVeier(res), opsjoner = new Map((res.opsjoner || []).map(o => [o.id, o])), knNavn = new Map((((res.knutepunkter || {}).vurdert) || []).map(k => [k.id, k.navn]));
  const per = new Map();
  for (const v of veier) {
    const sektor = v.område.split('|')[0]; if (!ett.RETNINGER || !ett.RETNINGER.includes(sektor)) continue;
    const s = per.get(sektor) || per.set(sektor, new Map()).get(sektor);
    const g = s.get(v.knute) || s.set(v.knute, { områder: new Set(), dest: new Set() }).get(v.knute);
    g.områder.add(v.område); g.dest.add(v.opsjon);
  }
  const ut = {};
  for (const [sektor, s] of per) {
    const rangert = [...s.entries()].sort(([ka, a], [kb, b]) => b.områder.size - a.områder.size || b.dest.size - a.dest.size || (ka < kb ? -1 : 1));
    ut[sektor] = rangert.map(([knute, g], i) => ({ rang: i + 1, vant: i === 0, knute, navn: knNavn.get(knute) || knute, områder: g.områder.size, steder: g.dest.size,
      stedIder: [...g.dest].map(o => { const d = opsjoner.get(o) && opsjoner.get(o).destinations && opsjoner.get(o).destinations[0]; return d && d.id; }).filter(Boolean).sort() }));
  }
  return ut;
}

export async function diagnoser({ datoer, startNavn = 'ranheim', maksSteder = 6, lagKilder, hentPos, ettModul, nå = Date.now() }) {
  const res = { kjørt: new Date(nå).toISOString(), versjon: 'ranheim-diagnose', start: startNavn, maksSteder, datoer: [] };
  for (const dato of datoer) {
    const kilder = await lagKilder(), pos = hentPos(startNavn), ramme = rammeFor(dato);
    const sc = lagScenario({ start: { navn: startNavn, lat: pos.lat, lon: pos.lon }, ...ramme });
    console.error('▶ diagnose ' + dato);
    const rr = await kilder.retninger(sc.start, sc), s = kilder.siste();
    const d = { dato, rammeTidligst: new Date(ramme.tidligst).toISOString(), status: rr.status, feil: rr.feil || null, konkurrenter: s ? konkurrenter(ettModul, s.res) : null, retninger: [], opplevelserVed: {}, standard: null, utvidet: [] };
    // (1–3) retninger slik B2 ser dem, med ALLE steder per retning og hva spredt tok/droppet. Radene gjenskapes fra ettByttePer (samme som tracerens retninger()).
    const rader = s ? (s.svar.rader || []).slice().sort((a, b) => Math.min(...a.punkter.map(p => p.m ?? Infinity)) - Math.min(...b.punkter.map(p => p.m ?? Infinity)))
      : (rr.retninger || []).map(r => ({ retningNavn: r.navn, knute: null, knuteNavn: '–', punkter: r.punkter }));   // mock: kildene har ingen utforsk-rådata
    const gyldige = r => r.punkter.filter(p => p.id && Number.isFinite(p.lat));
    for (const r of rader) {
      const alle = gyldige(r), valgt = spredt(alle, 3), ids = new Set(valgt.map(p => p.id));
      d.retninger.push({ navn: r.retningNavn, knute: r.knute, knuteNavn: r.knuteNavn, antallSteder: alle.length, alle: alle.map(kompakt), valgt: valgt.map(p => p.id), droppet: alle.filter(p => !ids.has(p.id)).map(p => p.id),
        medIB2: spredt(alle, 3).length >= 2 });
    }
    const brukbare = d.retninger.filter(r => r.alle.length >= 2).slice(0, 3);
    for (const r of brukbare) for (const p of r.alle) {
      if (d.opplevelserVed[p.id]) continue;
      const o = await kilder.opplevelser(p);
      d.opplevelserVed[p.id] = { status: o.status, antall: (o.liste || []).length, kilder: o.kilder || null, liste: (o.liste || []).map(x => ({ ...x })) };   // kilder = status pr. underkilde (turrute/miljodir/wikidata): en svelget kildefeil skal ikke se ut som «ingen treff»
    }
    // (4) standard utvalg = B2-oppførsel
    const std = await byggPakker(sc, kilder);
    d.standard = { pakker: std.pakker.map(p => ({ id: p.id, retning: p.retning, variant: p.variant, ord: p.kontroll.ord, klasse: pakkeKlasse(p), utreiseMin: Math.round((p.etapper[0].slutt - p.etapper[0].start) / 60000), totalMin: p.nøkkeltall.totalMin, brudd: p.kontroll.brudd.map(b => b.kode), opplevelser: p.opplevelser.map(o => o.navn) })), forsøk: std.forsøk, klasse: startKlasse(std.pakker, std.forsøk) };
    // (5) utvidet utvalg: hvert ordnet par blant opptil maksSteder spredte steder i de to første retningene, ellers samme scenario og grenser
    for (const r of brukbare.slice(0, 2)) {
      const kand = spredt(r.alle, maksSteder);
      for (const a of kand) for (const b of kand) {
        if (a.id === b.id) continue;
        const k2 = { ...kilder, retninger: async () => ({ status: 'ok', retninger: [{ navn: r.navn, punkter: [a, b] }] }) };
        const x = await byggPakker(lagScenario({ start: sc.start, tidligst: sc.tidligst, senest: sc.senest, dato: sc.dato, utvalg: { maksRetninger: 1, maksStoppPerRetning: 2, maksParPerRetning: 1, målGjennomførbarePerRetning: 1 } }), k2);
        const p = x.pakker[0];
        d.utvidet.push({ retning: r.navn, p1: a.id, p1Navn: a.navn, p2: b.id, p2Navn: b.navn, ...(p ? { ord: p.kontroll.ord, klasse: pakkeKlasse(p), variant: p.variant, utreiseMin: Math.round((p.etapper[0].slutt - p.etapper[0].start) / 60000), totalMin: p.nøkkeltall.totalMin, brudd: p.kontroll.brudd.map(z => z.kode), opplevelser: p.opplevelser.map(o => o.navn) } : { ord: null, klasse: 'INGEN_PAKKE', forsøk: x.forsøk.map(f => f.kode) }) });
      }
    }
    res.datoer.push(d);
  }
  return res;
}

export function rapportRanheim(r) {
  const L = [`# Ranheim — diagnose av stoppvalget (${r.kjørt})`, ''];
  for (const d of r.datoer) {
    L.push(`## ${d.dato}`, '', `Retningssøk: ${d.status}${d.feil ? ' — ' + d.feil : ''}. Tidligst: ${d.rammeTidligst}.`, '', '### Konkurrerende knutepunkt per retning (vinner først)', '');
    for (const [sektor, ks] of Object.entries(d.konkurrenter || {})) L.push(`- **${sektor}**: ` + ks.slice(0, 4).map(k => `${k.vant ? '**' : ''}${k.navn} (${k.områder} områder, ${k.steder} steder)${k.vant ? '**' : ''}`).join(' · ') + (ks.length > 4 ? ` · +${ks.length - 4}` : ''));
    L.push('', '### Retninger slik pakkesøket ser dem', '', '| retning | knutepunkt | steder | valgt (spredt 3) | droppet |', '|---|---|---|---|---|');
    for (const x of d.retninger) { const n = id => (x.alle.find(p => p.id === id) || {}).navn || id; L.push(`| ${x.navn} | ${x.knuteNavn} | ${x.antallSteder} | ${x.valgt.map(n).join(', ')} | ${x.droppet.map(n).join(', ') || '–'} |`); }
    L.push('', '### Standard utvalg (B2-oppførsel)', '');
    for (const p of d.standard.pakker) L.push(`- ${p.retning} ${p.variant}: **${p.ord}** utreise ${p.utreiseMin} min, total ${p.totalMin ?? '–'} min; ${p.opplevelser.join(' + ')}; ${p.brudd.join(', ') || 'ingen brudd'}`);
    for (const f of d.standard.forsøk) L.push(`- forsøk uten pakke (${f.retning || '–'}): ${f.kode}`);
    L.push('', `Utfallsklasse for starten: **${d.standard.klasse}**`, '', '### Utvidet utvalg (diagnose; samme grenser)', '');
    const tell = o => d.utvidet.filter(x => x.ord === o).length;
    L.push(`Par prøvd: ${d.utvidet.length} · GJENNOMFØRBAR ${tell('GJENNOMFØRBAR')} · USIKKER ${tell('USIKKER')} · IKKE GJENNOMFØRBAR ${tell('IKKE GJENNOMFØRBAR')} · ingen pakke ${d.utvidet.filter(x => x.ord == null).length}`, '');
    for (const x of d.utvidet.filter(x => x.ord === 'GJENNOMFØRBAR' || x.ord === 'USIKKER')) L.push(`- ${x.retning}: ${x.p1Navn} → ${x.p2Navn} (${x.p1} → ${x.p2}) ${x.variant}: **${x.ord}** utreise ${x.utreiseMin} min, total ${x.totalMin} min; ${x.opplevelser.join(' + ')}`);
    L.push('');
  }
  return L.join('\n');
}

async function main(argv = process.argv.slice(2)) {
  const ri = argv.indexOf('--rapport');
  if (ri >= 0) { console.log(rapportRanheim(JSON.parse(fs.readFileSync(argv[ri + 1], 'utf8')))); return; }
  if (!argv.includes('--live')) { console.error('Bruk --live (CI) eller --rapport fil.json'); process.exit(2); }
  const datoer = String(ARG(argv, 'datoer', '2026-12-05,2026-12-09')).split(',').map(s => s.trim()).filter(Boolean);
  const ut = String(ARG(argv, 'ut', 'scratchpad/data')), maksSteder = Number(ARG(argv, 'maks', 6));
  const { lastOpptak } = await import('../tests/fixtures/entur/avspilling.js');
  const { _tømOpplevelser } = await import('../src/api/opplevelserKilder.js');
  const ettModul = await import('../src/ettBytte.js');
  const r = await diagnoser({ datoer, maksSteder, ettModul, lagKilder: async () => { _tømOpplevelser(); return liveKilder(); }, hentPos: n => lastOpptak(n + '_dag').scenario.posisjon });
  fs.mkdirSync(ut, { recursive: true });
  fs.writeFileSync(path.join(ut, 'ranheim-diagnose.json'), JSON.stringify(r));
  const md = rapportRanheim(r); fs.writeFileSync(path.join(ut, 'ranheim-rapport.md'), md); console.log(md);
}
if (!process.env.VITEST && process.argv.includes('--ranheim')) main().catch(e => { console.error(e); process.exit(1); });
