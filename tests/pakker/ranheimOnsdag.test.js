/**
 * Ranheim onsdag (undersøkelse etter B2): hvorfor ble «Ranheim nordvest» ikke bygget på onsdag 9.12?
 * Del 1: det ekte opptaket (CI-run 46589468831, rapportert separat fra mock). Del 2: en deterministisk, KONSTRUERT gjengivelse av mekanismen.
 * Ingen produksjonskode er endret; testene pinner dagens oppførsel og dokumenterer det som mangler (it.fails).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { byggPakker } from '../../src/pakker/pakke.js';
import { startKlasse, pakkeKlasse } from '../../src/pakker/analyse.js';
import { ettByttePer } from '../../src/ettBytte.js';
import { spredt } from '../../scratchpad/tracerPakker.mjs';
import { scenario, konstruerteKilder, START } from './hjelp.js';

const d = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz')));
const lør = d.datoer.find(x => x.dato === '2026-12-05'), ons = d.datoer.find(x => x.dato === '2026-12-09');
const nv = x => x.retninger.find(r => r.navn === 'nordvest');
const navn = (r, id) => r.alle.find(p => p.id === id).navn;

describe('Ranheim onsdag — opptak (ekte live-data)', () => {
  it('opptaket er ekte, har to datoer og ingen retningsfeil', () => { expect(d.versjon).toBe('ranheim-diagnose'); expect(d.datoer.map(x => x.dato)).toEqual(['2026-12-05', '2026-12-09']); expect(lør.status).toBe('ok'); expect(ons.status).toBe('ok'); });

  it('A. knutepunktet i nordvest endres med rutetabellen: lørdag vinner Strindheim (14 steder), onsdag Trondheim S (19 steder) — rangeringen er «flest områder, så flest steder»', () => {
    const k = x => x.konkurrenter.NV;
    expect(k(lør)[0]).toMatchObject({ navn: 'Strindheim', områder: 2, steder: 14, vant: true }); expect(k(ons)[0]).toMatchObject({ navn: 'Trondheim S', områder: 3, steder: 19, vant: true });
    expect(k(ons).find(x => x.navn === 'Strindheim')).toMatchObject({ rang: 2, områder: 2, steder: 14 });                        // lørdagens vinner finnes fortsatt, bare på 2. plass
    for (const x of [lør, ons]) { const [a, b] = x.konkurrenter.NV; expect(a.områder > b.områder || (a.områder === b.områder && a.steder >= b.steder)).toBe(true); }
    expect(nv(lør).knuteNavn).toBe('Strindheim'); expect(nv(ons).knuteNavn).toBe('Trondheim S');
  });

  it('B. stedene sorteres lengst unna først, og `spredt(·,3)` tar første, midterste og siste: onsdag får det fjerneste stedet (Sund, ~34 km) først', () => {
    for (const x of [lør, ons]) for (const r of x.retninger) { expect(spredt(r.alle, 3).map(p => p.id), x.dato + ' ' + r.navn).toEqual(r.valgt); for (let i = 1; i < r.alle.length; i++) expect(r.alle[i - 1].m).toBeGreaterThanOrEqual(r.alle[i].m); }
    expect(nv(ons).valgt.map(id => navn(nv(ons), id))).toEqual(['Sund', 'Ingemann Torps vei', 'Strindfjordvegen']); expect(nv(ons).alle[0].m).toBeGreaterThan(30000);
    expect(nv(lør).valgt.map(id => navn(nv(lør), id))).toEqual(['Krutthusbakken', 'Ringve museum', 'Strindfjordvegen']); expect(nv(lør).alle[0].m).toBeLessThan(6000);       // lørdag: alle 14 stedene er nære
  });

  it('C. onsdag: 6 av 19 steder i nordvest ligger over 20 km unna (Sund, Hopla, Rissa, Rylen, Esvikflata, Rørvik ferjekai) — de lokale stedene (Lade, Ringve, Østmark …) ble droppet av utvalget', () => {
    const r = nv(ons), langt = r.alle.filter(p => p.m > 20000).map(p => p.navn); expect(langt).toEqual(['Sund', 'Hopla', 'Rissa skysstasjon', 'Rylen', 'Esvikflata', 'Rørvik ferjekai']);
    const droppetLokale = r.droppet.map(id => navn(r, id)); for (const n of ['Lade gård', 'Lade idrettsanlegg', 'Ringve museum', 'Olav Engelbrektssons allé', 'Lade allé 80']) expect(droppetLokale).toContain(n);
  });

  it('D. før-bildet: standard utvalg gir tre pakker, alle med bevist brudd på utreisegrensen; startklassen blir IKKE_GJENNOMFØRBAR (som B2)', () => {
    const ps = ons.standard.pakker; expect(ps).toHaveLength(3); expect(ps.map(p => p.retning)).toEqual(['nordvest', 'nordvest', 'vest']);
    for (const p of ps) { expect(p.ord).toBe('IKKE GJENNOMFØRBAR'); expect(p.brudd).toContain('BRUDD_UTREISE_FOR_LANG'); expect(p.utreiseMin).toBeGreaterThan(90); }
    expect(ons.standard.pakker.slice(0, 2).map(p => p.utreiseMin)).toEqual([117, 117]); expect(ons.standard.klasse).toBe('IKKE_GJENNOMFØRBAR');
    expect(lør.standard.pakker.filter(p => p.ord === 'GJENNOMFØRBAR').map(p => p.retning)).toEqual(['nordvest']);
  });

  it('E. utvidet utvalg (samme grenser 90/60/480): onsdag finnes 12 gjennomførbare nordvest-pakker med utreise 11–32 min, med de SAMME opplevelsene som lørdag', () => {
    const g = ons.utvidet.filter(u => u.retning === 'nordvest' && u.ord === 'GJENNOMFØRBAR'); expect(g).toHaveLength(12);
    for (const u of g) { expect(u.utreiseMin).toBeLessThanOrEqual(32); expect(u.utreiseMin).toBeLessThanOrEqual(90); expect(u.totalMin).toBeLessThanOrEqual(480); }
    const opp = x => new Set(x.utvidet.filter(u => u.retning === 'nordvest' && u.ord === 'GJENNOMFØRBAR').flatMap(u => u.opplevelser));
    for (const o of ['Strandsone Korsvika', 'Pilegrimsleden-Romboleden', 'Strandsone Hitratangen']) { expect(opp(ons).has(o), o).toBe(true); expect(opp(lør).has(o), o).toBe(true); }
    expect(ons.utvidet.filter(u => u.retning === 'nordvest')).toHaveLength(30);
  });

  it('F. opplevelsene finnes ved stoppene: Strandsone Korsvika / Pilegrimsleden er blant opplevelsene ved lokale nordvest-stopp på onsdag, ikke ved Sund', () => {
    const ved = id => (ons.opplevelserVed[id] || { liste: [] }).liste.map(o => o.navn), lokal = nv(ons).alle.filter(p => p.m < 8000).map(p => p.id);
    expect(lokal.length).toBeGreaterThanOrEqual(10); expect(lokal.some(id => ved(id).includes('Strandsone Korsvika'))).toBe(true);
    expect(ons.opplevelserVed['NSR:StopPlace:42732'].antall).toBeGreaterThan(0);                  // Sund har også opplevelser — problemet er avstanden, ikke manglende data
  });

  it('G. «ingen gjennomførbar» sagt over et UTVALG er for sterkt: onsdag er klassen IKKE_GJENNOMFØRBAR mens utvidet utvalg har gjennomførbare i både nordvest og vest', () => {
    expect(ons.standard.klasse).toBe('IKKE_GJENNOMFØRBAR');
    for (const r of ['nordvest', 'vest']) expect(ons.utvidet.some(u => u.retning === r && u.ord === 'GJENNOMFØRBAR'), r).toBe(true);
  });
});

/* ── Deterministisk gjengivelse av mekanismen (KONSTRUERT, ikke live) ─────────────────────────────────────────── */
const lokal = (i) => ({ id: 'NSR:StopPlace:L' + i, navn: 'Lokal ' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i });
const FJERN = { id: 'NSR:StopPlace:F1', navn: 'Fjern', lat: START.lat + 0.3, lon: START.lon + 0.2, m: 34000 };
// «alle» slik ettByttePer/tracerens retninger() gir dem: lengst unna først.
const ALLE = [FJERN, FJERN2(), ...[1, 2, 3, 4, 5].map(lokal)].sort((a, b) => b.m - a.m);
function FJERN2() { return { ...FJERN, id: 'NSR:StopPlace:F2', navn: 'Fjern 2', lat: START.lat + 0.29, m: 33000 }; }
const tidFor = (fra, til) => ((fra && fra.id && fra.id.includes(':F')) || (til && til.id && til.id.includes(':F')) ? 117 : 20);
const kilder = (utvalg) => { const k = konstruerteKilder({ kollektivMin: tidFor }); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nordvest', punkter: utvalg }] }); return k; };

describe('Ranheim onsdag — mekanismen gjengitt med konstruerte kilder', () => {
  it('før-bildet (B2): tracerens `spredt(·,3)` ga en fjern p1 først — det er årsaken, og utvalgsmodellen bruker det ikke lenger', async () => {
    const utvalg = spredt(ALLE, 3); expect(utvalg[0].id).toMatch(/:F/);                      // gammel adapter: første = lengst unna
    const alle = ALLE.map(p => p.id); expect(alle.indexOf(utvalg[0].id)).toBe(0);
  });
  it('etterbildet (diagnose): alle ordnede par blant de lokale stedene gir gjennomførbare pakker under SAMME grenser', async () => {
    const lok = ALLE.filter(p => !p.id.includes(':F')); let g = 0;
    for (const a of lok) for (const b of lok) { if (a.id === b.id) continue; const k = kilder([a, b]), r = await byggPakker(scenario(), k, { maksPakker: 1, maksRetninger: 1 }); if (r.pakker[0] && pakkeKlasse(r.pakker[0]) !== 'IKKE_GJENNOMFØRBAR') g++; }
    expect(g).toBeGreaterThan(0);
  });
  it('grensene 90/60/480 og lunsjgrensen 6 er uendret av undersøkelsen', () => { const s = scenario(); expect(s.grenser).toMatchObject({ maksUtreiseMin: 90, maksVentMin: 60, maksTotalMin: 480 }); expect(s.lunsj.maksKontroll).toBe(6); });
  it('ETTERBILDET (utvalgsmodellen): når ALLE steder leveres (fjerne først i lista) finner byggPakker gjennomførbare pakker og sier hvor mye som er undersøkt', async () => {
    const r = await byggPakker(scenario(), kilder(ALLE)); expect(r.tilstand).toBe('GJENNOMFØRBARE_FUNNET'); expect(r.pakker.some(p => p.kontroll.ord === 'GJENNOMFØRBAR')).toBe(true);
    expect(r.dekning.par.identifisert).toBe(ALLE.length * (ALLE.length - 1)); expect(r.dekning.status).toBe('UFULLSTENDIG');
  });
});

describe('Ranheim onsdag — reglene som avgjør utvalget, pinnet på enkle konstruerte data', () => {
  const dest = (id, lat) => ({ id, name: id, lat, lon: 10.4 });
  const veiTil = (knute, sted, område) => ({ ledd: 2, vindu: 'ordinært', knute, inn: 'L1>a', directionId: 'L2>b', område, opsjon: 'o:' + sted });
  const res = (veier, steder) => ({ veier, opsjoner: steder.map(s => ({ id: 'o:' + s, label: s, destinations: [dest(s, 63.5)] })), grupper: { linjeretning: {} }, knutepunkter: { vurdert: [] } });
  it('ettByttePer velger ÉTT knutepunkt per retning: flest områder vinner over flest steder (derfor kan en annen dag gi andre stopp)', () => {
    const veier = [veiTil('K1', 'a', 'NV|x'), veiTil('K1', 'b', 'NV|y'), ...['c', 'd', 'e', 'f', 'g'].map(s => veiTil('K2', s, 'NV|x'))];
    const r = ettByttePer(res(veier, ['a', 'b', 'c', 'd', 'e', 'f', 'g']), { lat: 63.43, lon: 10.4 }, 'retning').rader[0];
    expect(r.knute).toBe('K1'); expect(r.antallSteder).toBe(2);                                    // K2 har 5 steder men bare 1 område
  });
  it('takene er nå synlige: byggPakker bruker ikke lenger skjulte tak (2 per retning / 3 totalt); budsjettene står i scenarioet og det som utelates telles', async () => {
    const lok = ALLE.filter(p => !p.id.includes(':F')), r = await byggPakker(scenario({ utvalg: { målGjennomførbarePerRetning: 100 } }), kilder(lok));
    expect(r.pakker.length).toBeGreaterThan(3); expect(r.dekning.par.identifisert).toBe(lok.length * (lok.length - 1));
    const lav = await byggPakker(scenario({ utvalg: { maksParPerRetning: 3, målGjennomførbarePerRetning: 100 } }), kilder(lok));
    expect(lav.pakker).toHaveLength(3); expect(lav.dekning.ikkeUndersøkt.BUDSJETT_PAR).toBe(lok.length * (lok.length - 1) - 3); expect(lav.dekning.status).toBe('UFULLSTENDIG');
  });
});
});
