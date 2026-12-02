// Gangtrappen gjennom motoren og tekstene: årsaken følger etappen, «til nærmeste sti» sies, og en feil stopper kjeden presist.
import { describe, it, expect } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { visPakke } from '../../src/pakker/visningsmodell.js';
import { turFra } from '../../src/pakker/turmodell.js';
import { scenario, START } from '../pakker/hjelp.js';
import { kilderMed } from './scenarier.js';

const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 3, målGjennomførbarePerRetning: 100 };
async function kjør(gå) {
  const k = kilderMed(stoppN(4)), orig = k.gå; k.gå = gå ? (...a) => gå(orig, ...a) : orig; const sc = scenario({ måltid: 'ingen', utvalg: UBEGR });
  const m = tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }); expect(validerSøkemodell(m).feil).toEqual([]); return m;
}
const gåEtapper = p => p.etapper.filter(e => e.type === 'gå');

describe('gangårsak gjennom motor og modell', () => {
  it('første gangrute mangler med årsak RATE: kjeden stopper der, årsaken står på etappen og forklares som «søk på nytt»', async () => {
    const m = await kjør(async () => ({ status: 'mangler', årsak: 'RATE' })), p = m.pakker[0], g = gåEtapper(p)[0];
    expect(g).toMatchObject({ id: 'G1', status: 'ukjent', årsak: { kode: 'GANGRUTE_MANGLER', gangÅrsak: 'RATE' } }); expect(p.status.kode).toBe('USIKKER'); expect(p.etapper.some(e => e.id === 'O1')).toBe(false);   // kjeden stopper presist
    const v = visPakke(p), t = turFra(p, v); const rad = t.tidslinje.find(e => e.tekst && /gangruten/.test(e.tekst)); expect(rad.tekst).toMatch(/Gangrute-tjenesten svarte ikke akkurat nå – søk på nytt/); expect(JSON.stringify(v.usikkert)).toMatch(/søk på nytt/);
  });
  it('INGEN_STI: «Stedet ligger langt fra en sti vi kan rute til»; NETT og ukjent årsak: ingen overdreven påstand', async () => {
    const tekst = async å => { const p = (await kjør(async () => ({ status: 'mangler', årsak: å }))).pakker[0], t = turFra(p, visPakke(p)); return t.tidslinje.find(e => /gangruten/.test(e.tekst || '')).tekst; };
    expect(await tekst('INGEN_STI')).toMatch(/Stedet ligger langt fra en sti/); expect(await tekst('NETT')).toMatch(/Vi fikk ikke kontakt med gangrute-tjenesten – søk på nytt/);
    const ukjent = await tekst(undefined); expect(ukjent).toBe('Vi fant ikke gangruten her.');   // ingen årsak → bare det vi vet
  });
  it('snappet rute (valhalla-radius): etappen bærer kilde og tilNærmesteSti, tidslinjen sier «gange til nærmeste sti», og turen er komplett', async () => {
    const m = await kjør(async (orig, fra, til) => { const r = await orig(fra, til); return { ...r, kilde: 'valhalla-radius' }; }), p = m.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'); expect(p).toBeTruthy();
    for (const g of gåEtapper(p)) { expect(g.kilde).toBe('valhalla-radius'); expect(g.gå.tilNærmesteSti).toBe(true); }
    const t = turFra(p, visPakke(p)); expect(t.tidslinje.filter(e => e.type === 'gange').every(e => /gange til nærmeste sti/.test(e.tekst))).toBe(true);
  });
  it('vanlig rute: ingen «nærmeste sti»-merking og etappekilde valhalla; Entur-rute får kilde entur', async () => {
    const vanlig = (await kjør()).pakker[0]; for (const g of gåEtapper(vanlig)) { expect(g.kilde).toBe('valhalla'); expect('tilNærmesteSti' in g.gå).toBe(false); }
    const e = (await kjør(async (orig, fra, til) => ({ ...(await orig(fra, til)), kilde: 'entur' }))).pakker[0]; for (const g of gåEtapper(e)) expect(g.kilde).toBe('entur');
  });
  it('modellen validerer med og uten årsak, og proveniens sier at gangen har en trapp', async () => {
    const m = await kjør(async () => ({ status: 'mangler', årsak: 'INGEN_STI' })); expect(m.pakker[0].proveniens.datakilder.gange).toMatch(/Valhalla, ellers Entur/);
  });
});
