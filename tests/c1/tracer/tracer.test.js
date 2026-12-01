/**
 * C1 integrasjonstracer: FAKTISKE søkPakker-hendelser → oppdaterSøkemodell → visSøk, kontrakten sjekkes etter hver hendelse (tests/c1/tracer/sporSøk.js).
 * Deterministiske kilder (offline). Viser IKKE: ekte nett, ytelse på enhet, DOM med levende hendelser, brukerforståelse.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { sporSøk, kontrollerSteg, livsløp } from './sporSøk.js';
import { scenario, konstruerteKilder, START, kafé } from '../../pakker/hjelp.js';
import { kilderMed } from '../scenarier.js';
import { visSøk } from '../../../prototype/pakker/visningsmodell.js';

const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 };
const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
/** Klokke som går ett sekund for hver avlesning (deterministisk; ingen ekte tid). */
const klokke = (stegMs = 1000) => { let t = Date.parse('2026-12-05T07:00:00.000Z'); return () => (t += stegMs); };

const CASER = {
  'A gjennomførbare, progressiv': async () => [scenario({ utvalg: { ...UBEGR, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } }), kilderMed(stopp(4))],
  'B uttømt, alle brutt': async () => [scenario({ utvalg: { ...UBEGR, målGjennomførbarePerRetning: 100, maksParPerRetning: 100 } }), kilderMed(stopp(3), { kollektivMin: () => 117 })],
  'C ufullstendig (budsjett)': async () => [scenario({ utvalg: { ...UBEGR, maksParPerRetning: 2, målGjennomførbarePerRetning: 100 } }), kilderMed(stopp(6), { kollektivMin: () => 117 })],
  'D API-feil': async () => [scenario({ utvalg: { ...UBEGR } }), kilderMed(stopp(4), { kollektiv: 'feil' })],
  'E manglende lunsj (tomt)': async () => [scenario({ utvalg: { ...UBEGR, maksParPerRetning: 4 } }), kilderMed(stopp(4), { steder: 'tom' })],
  'K kun usikre (ukjent åpningstid)': async () => [scenario({ utvalg: { ...UBEGR, maksParPerRetning: 3, samtidighet: 1 } }), kilderMed(stopp(3), { stederVed: { A: [kafé('Ukjent', START, { rawHours: null })], P1: [], P2: [] } })],
  'F ukjent gangrute': async () => [scenario({ utvalg: { ...UBEGR, maksParPerRetning: 4 } }), kilderMed(stopp(4), { gå: 'mangler' })],
  'G stoppet av kallgrensen': async () => [scenario({ utvalg: { ...UBEGR, maksKall: 60, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 50 } }), kilderMed(stopp(5))],
  'H stoppet av tidsgrensen': async () => { const k = kilderMed(stopp(5)); k.klokke = klokke(2000); return [scenario({ utvalg: { ...UBEGR, maksTidMs: 12000, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 50 } }), k]; },
  'I stoppet av kandidatgrensen': async () => [scenario({ utvalg: { ...UBEGR, maksKandidater: 3, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 50 } }), kilderMed(stopp(5))],
  'J ressursbrudd (tungt forsøk)': async () => {
    const sc = scenario({ retur: { vinduerMin: Array.from({ length: 30 }, (_, i) => i * 5) }, utvalg: { ...UBEGR, maksKall: 100, samtidighet: 4, målGjennomførbarePerRetning: 100, maksParPerRetning: 100 } });
    const k = konstruerteKilder(); k.retninger = async () => ({ status: 'ok', retninger: [0, 1, 2, 3].map(i => ({ navn: 'r' + i, punkter: stopp(7, 3000 + i * 1000).map(p => ({ ...p, id: p.id + 'r' + i })) })) }); return [sc, k]; },
};
const SPOR = {};
beforeAll(async () => { for (const [navn, lag] of Object.entries(CASER)) { const [sc, k] = await lag(); SPOR[navn] = await sporSøk(sc, k); } }, 240000);

describe('tracer: kontrakten holder etter HVER faktiske hendelse', () => {
  it('hvert spor har hendelser, slutter med nøyaktig én ferdig-hendelse, og ingen steg har brudd', () => {
    for (const [navn, steg] of Object.entries(SPOR)) {
      expect(steg.length, navn).toBeGreaterThan(1); expect(steg.filter(s => s.type === 'ferdig').length, navn).toBe(1); expect(steg.at(-1).type, navn).toBe('ferdig');
      for (const s of steg) expect(s.brudd, `${navn} steg ${s.nr} (${s.type})`).toEqual([]);
    }
  });
  it('sporene er faktiske hendelser (retninger → pakke … → ferdig), ikke innspilte eller konstruerte modeller', () => {
    for (const [navn, steg] of Object.entries(SPOR)) { expect(steg[0].type, navn).toBe('retninger'); expect(steg.slice(1, -1).every(s => s.type === 'pakke'), navn).toBe(true); }
  });
  it('visning kalt på delmodellen mens søket pågår er aldri et sluttresultat: status «Søket pågår», aldri «ingen funnet»', () => {
    for (const [navn, steg] of Object.entries(SPOR)) for (const s of steg.filter(x => x.modell.pågår)) { expect(s.visning.tilstand.status, navn).toBe('Søket pågår'); if (s.modell.pakker.length === 0) expect(s.visning.tilstand.overskrift, navn).not.toMatch(/ingen gjennomførbare/i); }
  });
});

describe('tracer: livsløpet er dekket av faktiske hendelser (og det som IKKE ble dekket sies)', () => {
  const alle = () => { const s = new Set(); for (const steg of Object.values(SPOR)) for (const x of livsløp(steg)) s.add(x); return s; };
  it('alle livsløpstilstandene brukeren skal se er observert minst én gang', () => {
    const d = alle(); const krav = ['pågår, ingen pakker', 'delresultat', 'delresultat med bekreftet', 'usikkert', 'mangler', 'kildefeil', 'ikke beregnet', 'ferdig uttømt', 'ferdig:KUN_USIKRE_PAKKER', 'ferdig:GJENNOMFØRBARE_FUNNET', 'ferdig:API_FEIL'];
    for (const k of krav) expect(d.has(k), `ikke dekket: ${k}  (dekket: ${[...d].sort().join(', ')})`).toBe(true);
  });
  it('stoppet søk: alle tre grensene (kall, tid, kandidater) er observert', () => {
    const d = alle(), grenser = ['GRENSE_KALL', 'GRENSE_TID', 'GRENSE_KANDIDATER'].filter(g => d.has('stoppet:' + g)); console.log('TRACER stoppet-dekning:', grenser.join(', ') || 'ingen', '| ressursbrudd:', d.has('ressursbrudd'));
    expect(grenser.sort()).toEqual(['GRENSE_KALL', 'GRENSE_KANDIDATER', 'GRENSE_TID']);
  });
});

describe('tracer: kontrollen KAN feile (mutasjonskontroll av selve sporeren)', () => {
  const steg = () => SPOR['A gjennomførbare, progressiv'].at(-2);
  it('stoppede søk gir status «Søket stoppet av …» (ikke «ferdig»), og en ferdig-status på et stoppet søk blir brudd', () => {
    const sl = SPOR['H stoppet av tidsgrensen'].at(-1); expect(sl.visning.tilstand.status).toBe('Søket stoppet av tidsgrensen'); expect(kontrollerSteg(sl.modell, { ...sl.visning, tilstand: { ...sl.visning.tilstand, status: 'Søket er ferdig' } }, { type: 'ferdig' }, null).join()).toMatch(/søkestatus/);
  });
  it('ødelagte modeller gir brudd', () => {
    const s = steg(), m = s.modell, v = s.visning;
    expect(kontrollerSteg(m, { ...v, oversikt: { ...v.oversikt, bekreftet: v.oversikt.bekreftet + 1 } }, { type: 'pakke' }, null).join()).toMatch(/oversikt/);
    expect(kontrollerSteg({ ...m, pågår: false }, visSøk({ ...m, pågår: false }), { type: 'pakke' }, null).join()).toMatch(/pågår = false før ferdig/);
    expect(kontrollerSteg(m, { ...v, tilstand: { ...v.tilstand, status: 'Søket er ferdig' } }, { type: 'pakke' }, null).join()).toMatch(/søkestatus/);
    expect(kontrollerSteg(m, { ...v, tilstand: { ...v.tilstand, tekst: v.tilstand.tekst + ' 73 %' } }, { type: 'pakke' }, null).join()).toMatch(/prosent/);
    expect(kontrollerSteg(m, { ...v, tilstand: { ...v.tilstand, overskrift: v.tilstand.overskrift + ' ennå', status: 'Søket er ferdig' } }, { type: 'pakke' }, null).length).toBeGreaterThan(0);
    const forrige = { m: { ...m, pakker: [...m.pakker, m.pakker[0]] }, v: visSøk({ ...m, pakker: [...m.pakker, m.pakker[0]] }), h: {} };
    expect(kontrollerSteg(m, v, { type: 'pakke' }, forrige).join()).toMatch(/antall pakker gikk ned/);
  });
});
