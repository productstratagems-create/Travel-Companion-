// Panelet «sjekk om reisen går frem i tid» i Lagret: fire utfall, handlinger, og knappen i planen.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { monterSjekkPanel } from '../src/views/reiseSjekkPanel.js';
import { loadPlan, clearPlan } from '../src/api/plan.js';
import { clk } from '../src/ui/fmt.js';

const D = (hm, dag = '2026-12-14') => Date.parse(`${dag}T${hm}:00+01:00`), iso = ms => new Date(ms).toISOString();
const sted = (navn, id) => ({ id, name: navn, lat: 59.9, lon: 10.8 });
const legs = [
  { id: 'a', reise: 'r1', line: '3', lineId: 'L3', mode: 'metro', from: sted('Mortensrud', 'S1'), to: sted('Hellerud', 'S2'), depIso: iso(D('06:48', '2026-12-12')), arrIso: iso(D('07:01', '2026-12-12')) },
  { id: 'b', reise: 'r1', line: '2', lineId: 'L2', mode: 'metro', from: sted('Hellerud', 'S2'), to: sted('Tveita T', 'S3'), depIso: iso(D('07:03', '2026-12-12')), arrIso: iso(D('07:05', '2026-12-12')) },
  { id: 'c', reise: 'r1', line: '69', lineId: 'L69', mode: 'bus', from: sted('Tveita T', 'S3'), to: sted('Dr. Dedichens vei', 'S4'), depIso: iso(D('07:09', '2026-12-12')), arrIso: iso(D('07:13', '2026-12-12')) },
];
const ben = (mode, kode, fra, til, s, e) => ({ mode, expectedStartTime: iso(D(s)), expectedEndTime: iso(D(e)), fromPlace: { name: fra, latitude: 59.9, longitude: 10.8 }, toPlace: { name: til }, serviceJourney: { id: 'SJ' + kode + s, line: { publicCode: kode, id: 'L' + kode } } });
const bra = { legs: [ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13')] };
const knapp = { legs: [bra.legs[0], ben('metro', '2', 'Hellerud', 'Tveita T', '07:02', '07:04'), bra.legs[2]] };
const NÅ = Date.parse('2026-12-12T21:00:00+01:00');
const tick = () => new Promise(r => setTimeout(r, 0));
const mont = async (hent, o = {}) => { const rot = document.createElement('div'); document.body.append(rot); monterSjekkPanel(document, rot, legs, { nå: () => NÅ, hent, ...o }); rot.querySelector('.sjekk-søk').click(); await tick(); await tick(); return rot; };
beforeEach(() => { document.body.innerHTML = ''; localStorage.clear(); clearPlan(); });

describe('panelet', () => {
  it('ingress med reglene; fire valg + eget; søk sender søkets krav og tidspunkt til hent', async () => {
    const hent = vi.fn().mockResolvedValue([bra]); const rot = await mont(hent);
    expect(rot.querySelector('.sjekk-ingress').textContent).toMatch(/Bytte minst 2 min, høyst 15 min venting, reisetid høyst 40 min/); expect(rot.querySelectorAll('.sjekk-chip[data-valg]').length).toBe(5);
    const [krav, tid] = hent.mock.calls[0]; expect(krav.linjeIder).toEqual(['L3', 'L2', 'L69']); expect(tid).toBeGreaterThan(NÅ);
  });
  it('«går»: melding med marginene, etapper med bytte-min, og handlingene (åpne, lagre, del, kopier)', async () => {
    const rot = await mont(async () => [bra]);
    expect(rot.querySelector('.sjekk-ja').textContent).toMatch(/Reisen går — 2 bytter, marginer 2 og 4 min/); expect(rot.querySelectorAll('.sjekk-etapper li').length).toBe(3); expect(rot.querySelector('.sjekk-etapper').textContent).toMatch(/bytte 2 min/);
    expect([...rot.querySelectorAll('.sjekk-knapp')].map(b => b.textContent)).toEqual(['Åpne', 'Lagre som planlagt reise', 'Lagre som generisk reise', 'Del reiseflyt', 'Kopier']);
  });
  it('«lagre» legger reisen i planen (to reiser nå), og andre trykk sier «allerede»', async () => {
    const lagret = vi.fn(); const rot = await mont(async () => [bra], { lagret }); const b = [...rot.querySelectorAll('.sjekk-knapp')].find(x => /Lagre/.test(x.textContent));
    b.click(); expect(loadPlan().length).toBe(3); expect(lagret).toHaveBeenCalled(); expect(b.textContent).toMatch(/Lagret/);
  });
  it('«del» gir reiseflyt-dokumentet (etapper, marginer, regler, forbehold)', async () => {
    const del = vi.fn(); const rot = await mont(async () => [bra], { del }); [...rot.querySelectorAll('.sjekk-knapp')].find(x => /Del/.test(x.textContent)).click(); await tick();
    expect(del.mock.calls[0][0]).toMatch(/Reiseflyt: Mortensrud → Dr\. Dedichens vei[\s\S]*Bytte 1 på Hellerud: 2 min[\s\S]*Bytte 2 på Tveita T: 4 min[\s\S]*Regler for vurderingen[\s\S]*Sanntid kan endre/);
  });
  it('for knapt bytte: «ikke rimelig» med årsak og nærmeste forslag; ingen lagre-knapp', async () => {
    const rot = await mont(async () => [knapp]); expect(rot.querySelector('.sjekk-nei').textContent).toMatch(/ikke med rimelige overganger/); expect(rot.querySelector('.sjekk-feil').textContent).toMatch(/Hellerud.*1 min/); expect(rot.querySelector('.sjekk-knapp')).toBe(null);
  });
  it('ingen tur og feil sier hver sin ting (ukjent er ikke «nei»)', async () => {
    expect((await mont(async () => [])).querySelector('.sjekk-melding').textContent).toMatch(/Ingen reise funnet/);
    document.body.innerHTML = ''; expect((await mont(async () => 'feil')).querySelector('.sjekk-ukjent').textContent).toMatch(/Kunne ikke sjekke/);
  });
});

describe('kjedesøk i panelet (v1.218.497): alle etapper sjekkes', () => {
  const T = [[ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01')], [ben('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05')], [ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13')]];
  const hentE = tab => vi.fn(async (i, atMs) => tab[i].filter(l => Date.parse(l.expectedStartTime) >= atMs));
  const montE = async (hentEtappe, o = {}) => { const rot = document.createElement('div'); document.body.append(rot); monterSjekkPanel(document, rot, legs, { nå: () => NÅ, hentEtappe, ...o }); rot.querySelector('.sjekk-søk').click(); for (let i = 0; i < 8; i++) await tick(); return rot; };
  it('tre kall (en per etappe), alle tre etapper i svaret, og søkegrunnlaget står der', async () => {
    const f = hentE(T), rot = await montE(f);
    expect(f.mock.calls.map(c => c[0])).toEqual([0, 1, 2]); expect(rot.querySelectorAll('.sjekk-etapper li').length).toBe(3); expect(rot.querySelector('.sjekk-ja').textContent).toMatch(/Reisen går — 2 bytter/);
    expect(rot.querySelector('.sjekk-grunnlag').textContent).toMatch(/hver etappe for seg: 3, 2, 69/);
  });
  it('«lagre» lagrer ALLE tre etapper', async () => {
    const rot = await montE(hentE(T)); [...rot.querySelectorAll('.sjekk-knapp')].find(x => /Lagre/.test(x.textContent)).click(); expect(loadPlan().map(l => l.line)).toEqual(['3', '2', '69']);
  });
  it('brudd på etappe 2: etappene vises med ✔ og ✘, aldri «går»', async () => {
    const rot = await montE(hentE([T[0], [], T[2]])); expect(rot.querySelector('.sjekk-ja')).toBe(null);
    expect(rot.querySelector('.sjekk-nei').textContent).toMatch(/etappe 2 \(2 Hellerud → Tveita T\)/); const li = [...rot.querySelectorAll('.sjekk-etapper li')].map(x => x.textContent[0]); expect(li).toEqual(['✔', '✘', '–']);
  });
  it('et nett-svar med bare etappe 69 gir aldri «Reisen går» (helreisesøk-reserven er også vernet)', async () => {
    const rot = await mont(async () => [{ legs: [ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13')] }]); expect(rot.querySelector('.sjekk-ja')).toBe(null); expect(rot.querySelector('.sjekk-nei').textContent).toMatch(/1 av 3 etapper/);
  });
});

describe('avgang eller ankomst innen (v1.218.498)', () => {
  const T = [[ben('metro', '3', 'Mortensrud', 'Hellerud', '06:30', '06:43'), ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('metro', '3', 'Mortensrud', 'Hellerud', '07:00', '07:13'), ben('metro', '3', 'Mortensrud', 'Hellerud', '07:30', '07:43')], [ben('metro', '2', 'Hellerud', 'Tveita T', '06:45', '06:47'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:15', '07:17'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:45', '07:47')], [ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '06:50', '06:54'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:20', '07:24'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:50', '07:54')]];
  const hentE = vi.fn(async (i, atMs) => T[i].filter(l => Date.parse(l.expectedStartTime) >= atMs));
  const kjør = async (retning, tidLokal) => { document.body.innerHTML = ''; const rot = document.createElement('div'); document.body.append(rot); monterSjekkPanel(document, rot, legs, { nå: () => NÅ, hentEtappe: hentE });
    if (retning) rot.querySelector('[data-retning=' + retning + ']').click(); const d = new Date(D(tidLokal)), p2 = n => String(n).padStart(2, '0'), f = rot.querySelector('.sjekk-egen'); f.value = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; f.dispatchEvent(new Event('change')); rot.querySelector('.sjekk-søk').click(); for (let i = 0; i < 10; i++) await tick(); return rot; };
  it('to valg (Avgang / Ankomst innen), avgang er standard', async () => { const rot = await kjør(null, '06:40'); expect([...rot.querySelectorAll('[data-retning]')].map(b => b.textContent)).toEqual(['Avgang', 'Ankomst innen']); expect(rot.querySelector('[data-retning=avgang]').getAttribute('aria-pressed')).toBe('true'); });
  it('«ankomst innen 07:30» velger kjeden som kommer SENEST fram uten å passere (07:24), ikke den første', async () => {
    const rot = await kjør('ankomst', '07:30'); const t = rot.querySelector('.sjekk-etapper').textContent; expect(rot.querySelector('.sjekk-ja')).not.toBe(null); expect(t).toContain('69: Tveita T ' + clk(D('07:20')) + ' → Dr. Dedichens vei ' + clk(D('07:24'))); expect(rot.querySelector('.sjekk-grunnlag').textContent).toContain('ankomst senest kl. ' + clk(D('07:30')));
  });
  it('«ankomst innen 07:10» når ingen kjede rekker det: sier hvor mye for sent, aldri «går»', async () => {
    const rot = await kjør('ankomst', '07:10'); expect(rot.querySelector('.sjekk-ja')).toBe(null); expect(rot.querySelector('.sjekk-feil').textContent).toContain('etter ønsket ' + clk(D('07:10')));
  });
  it('avgang fra 07:00 tar første kjede som starter ≥ 07:00', async () => { const rot = await kjør(null, '07:00'); expect(rot.querySelector('.sjekk-etapper').textContent).toContain('3: Mortensrud ' + clk(D('07:00'))); });
  it('Hjem: «spill av» — autoSøk sjekker fra nå uten å trykke Søk', async () => {
    const f = vi.fn(async () => []); document.body.innerHTML = ''; const rot = document.createElement('div'); document.body.append(rot); monterSjekkPanel(document, rot, legs, { nå: () => NÅ, hentEtappe: f, autoSøk: true }); for (let i = 0; i < 5; i++) await tick();
    expect(f).toHaveBeenCalled(); expect(f.mock.calls[0][1]).toBeGreaterThanOrEqual(NÅ); expect(rot.querySelector('[data-valg=nå]').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('lukke og gjenta (v1.218.499)', () => {
  const med = async (o = {}) => { const rot = document.createElement('div'); document.body.append(rot); monterSjekkPanel(document, rot, legs, { nå: () => NÅ, hent: async () => [], ...o }); return rot; };
  it('Lukk-knapp (44 px, aria-label) og Esc lukker; lukk() kalles', async () => {
    const lukk = vi.fn(); let rot = await med({ lukk }); const k = rot.querySelector('.sjekk-lukk'); expect(k.getAttribute('aria-label')).toBe('Lukk'); k.click(); expect(lukk).toHaveBeenCalledTimes(1);
    rot.querySelector('.sjekk-panel').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(lukk).toHaveBeenCalledTimes(2);
    document.body.innerHTML = ''; rot = await med(); rot.querySelector('.sjekk-lukk').click(); expect(rot.querySelector('.sjekk-panel')).toBe(null);   // uten lukk(): panelet tømmes selv
  });
  it('panelet er en region med tittel (fra → til), fokuserbar', async () => { const rot = await med(); const p = rot.querySelector('.sjekk-panel'); expect(p.getAttribute('role')).toBe('region'); expect(p.getAttribute('tabindex')).toBe('-1'); expect(rot.querySelector('.sjekk-tittel').textContent).toBe('Mortensrud → Dr. Dedichens vei'); });
  it('gjenta: reisen i planen får ukedager på ALLE etapper; forhåndsvalg «hverdager»; slå av fjerner', async () => {
    const { savePlan } = await import('../src/api/plan.js'); savePlan(legs); const rot = await med();
    rot.querySelector('[data-forh=hverdager]').click(); expect(loadPlan().every(l => l.gjentak && l.gjentak.dager.join() === '1,2,3,4,5')).toBe(true); expect(rot.querySelector('.sjekk-gjenta').textContent).toMatch(/Gjentas hverdager/);
    rot.querySelector('[data-dag="6"]').click(); expect(loadPlan()[0].gjentak.dager).toContain(6);
    rot.querySelector('[data-av]').click(); expect(loadPlan().some(l => l.gjentak)).toBe(false);
  });
  it('gjentakelsen rører bare DENNE reisen, ikke en annen reise i planen', async () => {
    const { savePlan } = await import('../src/api/plan.js'); const andre = { ...legs[0], id: 'z', reise: 'r2' }; savePlan([...legs, andre]); const rot = await med();
    rot.querySelector('[data-forh=helg]').click(); expect(loadPlan().find(l => l.id === 'z').gjentak).toBeUndefined(); expect(loadPlan().find(l => l.id === 'a').gjentak.dager).toEqual([0, 6]);
  });
  it('ikke i planen: ingen gjenta-valg før reisen er lagret', async () => { const rot = await med(); expect(rot.querySelector('[data-forh]')).toBe(null); });
});

describe('Hjem-kortet viser gjentakelsen (v1.218.499)', () => {
  it('modellen gir reisens ukedager når alle etapper har dem, ellers null', async () => {
    const { reiseGjentak } = await import('../src/api/plan.js'); expect(reiseGjentak(legs.map(l => ({ ...l, gjentak: { dager: [1, 2] } })))).toEqual([1, 2]); expect(reiseGjentak(legs)).toBe(null); expect(reiseGjentak([{ ...legs[0], gjentak: { dager: [1] } }, legs[1]])).toBe(null);
  });
});

describe('knappen i Lagret', () => {
  it('står på reiser med bytte (ikke enkeltetapper) og monterer panelet', () => {
    const p = readFileSync('src/views/plan.js', 'utf8'); expect(p).toMatch(/if \(legs\.length > 1\) actionsHtml \+= '<button class="plan-add-btn plan-sjekk-btn"/); expect(p).toMatch(/monterSjekkPanel\(document, rot, grp\.legs/);
  });
});

describe('panelet flyter ikke ut av rammen (v1.218.500)', () => {
  const css = readFileSync('src/style/components.css', 'utf8');
  it('rutenettet har minmax(0,1fr) og tittelen kan krympe — ellers sprenger den lange tittelen kolonnen (målt: Playwright 390 px, 9 elementer utenfor før)', () => {
    expect(css).toMatch(/\.sjekk-panel\{[^}]*grid-template-columns:minmax\(0,1fr\)/); expect(css).toMatch(/\.sjekk-tittel\{min-width:0;/); expect(css).toMatch(/\.sjekk-gjenta\{[^}]*grid-template-columns:minmax\(0,1fr\)/); expect(css).toMatch(/\.sjekk-panel>\*\{min-width:0\}/);
  });
});
