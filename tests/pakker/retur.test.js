/** Returalternativer (src/pakker/retur.js): flere søkevinduer, faktisk ankomst mot seneste hjemkomst, ikke uttømmende, full proveniens. */
import { describe, it, expect } from 'vitest';
import { velgRetur, UTFALL } from '../../src/pakker/retur.js';
import { RETURSØK_BEGRENSNING } from '../../src/pakker/konstanter.js';
import { mønster, MIN } from './hjelp.js';

const KLAR = Date.parse('2026-12-05T15:00:00Z'), SENEST = Date.parse('2026-12-05T19:00:00Z'), BUF = 2;
const kl = (h, m = 0) => Date.parse(`2026-12-05T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
const mp = (avg, var_) => mønster({ avgang: avg, varMin: var_, tilKoord: true });
/** kollektiv som svarer ulikt per søkevindu (indeks i vinduerMin). */
const pervindu = svar => { let i = 0; const f = async () => { const r = svar[i++]; return typeof r === 'function' ? r() : r; }; f.antall = () => i; return f; };
const kjør = (kollektiv, o = {}) => velgRetur({ fra: { navn: 'S2', id: 's2', lat: 1, lon: 1 }, til: { navn: 'Hjem', lat: 2, lon: 2 }, klarMs: KLAR, bufferMin: BUF, senestMs: SENEST, kollektiv, ...o });

describe('flere returalternativer vurderes — første returnerte velges ikke automatisk', () => {
  it('et senere søkevindu finner en raskere reise som slår første vindus alternativ innenfor tidsrammen', async () => {
    const r = await kjør(pervindu([
      { status: 'ok', mønstre: [mp(kl(15, 10), 230)] },                    // 15:10 → 19:00 + 5 gange = 19:05: for sent
      { status: 'ok', mønstre: [mp(kl(15, 50), 60)] },                     // 15:50 → 17:05: kommer tidligere
      { status: 'ok', mønstre: [] }, { status: 'ok', mønstre: [] }]));
    expect(r.status).toBe('ok');
    expect(r.valgt.innenforRamme).toBe(true); expect(r.valgt.t.slutt).toBe(kl(15, 50) + 65 * MIN);
    expect(r.provenanse.førsteReturnerteErValgt).toBe(false);
    expect(r.provenanse.valgt).toMatchObject({ innenforRamme: true, fraSøkVinduMin: 45 });
  });
  it('proveniens: hva som ble forespurt, vurdert, valgt og forkastet — med grunn', async () => {
    const r = await kjør(pervindu([{ status: 'ok', mønstre: [mp(kl(14, 40), 20), mp(kl(15, 10), 230), mp(kl(15, 30), 100)] }, { status: 'ok', mønstre: [mp(kl(15, 10), 230)] }, { status: 'ok', mønstre: [] }, { status: 'feil', feil: 'HTTP 503' }]));
    const p = r.provenanse;
    expect(p.forespurt.map(f => [f.vinduMin, f.status, f.funnet])).toEqual([[0, 'ok', 3], [45, 'ok', 1], [90, 'ok', 0], [180, 'feil', 0]]);
    expect(p.antallAlternativer).toBe(3);                                                            // dupliserte alternativer på tvers av søk telles én gang
    const u = Object.fromEntries(p.alternativer.map(a => [a.avgang, a.vurdering.utfall]));
    expect(u[kl(14, 40)]).toBe(UTFALL.REKKER_IKKE);                                                  // gikk før du er klar
    expect(u[kl(15, 10)]).toBe(UTFALL.FOR_SENT);
    expect(u[kl(15, 30)]).toBe(UTFALL.VALGT);
    expect(p.delvisFeil).toHaveLength(1); expect(p.begrensning).toBe(RETURSØK_BEGRENSNING);
  });
  it('blant de som holder velges tidligste ANKOMST (ikke tidligste avgang); de andre er «IKKE_VALGT_SENERE_ANKOMST»', async () => {
    const r = await kjør(pervindu([{ status: 'ok', mønstre: [mp(kl(15, 10), 120), mp(kl(15, 20), 40)] }, { status: 'ok', mønstre: [] }, { status: 'ok', mønstre: [] }, { status: 'ok', mønstre: [] }]));
    expect(r.valgt.t.avgang).toBe(kl(15, 20));
    expect(r.provenanse.alternativer.find(a => a.avgang === kl(15, 10)).vurdering).toMatchObject({ utfall: UTFALL.SENERE });
  });
  it('alternativ som akkurat rekker: ankomst = seneste hjemkomst er innenfor; 1 ms etter er for sent', async () => {
    const t = mp(kl(15, 10), 0); t.legs[t.legs.length - 1].expectedEndTime = new Date(SENEST).toISOString();
    expect((await kjør(async () => ({ status: 'ok', mønstre: [t] }), { vinduerMin: [0] })).valgt.innenforRamme).toBe(true);
    t.legs[t.legs.length - 1].expectedEndTime = new Date(SENEST + 1).toISOString();
    expect((await kjør(async () => ({ status: 'ok', mønstre: [t] }), { vinduerMin: [0] })).valgt.innenforRamme).toBe(false);
  });
  it('avgang som akkurat rekkes (klar + buffer) er innenfor; 1 ms før er REKKER_IKKE', async () => {
    const på = mp(KLAR + BUF * MIN, 30), før = mp(KLAR + BUF * MIN - 1, 30);
    const a = await kjør(async () => ({ status: 'ok', mønstre: [på] }), { vinduerMin: [0] }); expect(a.status).toBe('ok'); expect(a.valgt.innenforRamme).toBe(true);
    const b = await kjør(async () => ({ status: 'ok', mønstre: [før] }), { vinduerMin: [0] }); expect(b.status).toBe('tom'); expect(b.kode).toBe('TOMT_INGEN_AVGANG_ETTER_KLAR_TID');
  });
});

describe('alle returalternativer kommer for sent', () => {
  it('valgt er den tidligste ankomsten, merket innenforRamme: false med grunn — valideringen avgjør bruddet', async () => {
    const r = await kjør(pervindu([{ status: 'ok', mønstre: [mp(kl(15, 10), 260)] }, { status: 'ok', mønstre: [mp(kl(15, 50), 240)] }, { status: 'ok', mønstre: [] }, { status: 'ok', mønstre: [] }]));
    expect(r.status).toBe('ok'); expect(r.valgt.innenforRamme).toBe(false);
    expect(r.provenanse.valgt).toMatchObject({ innenforRamme: false, grunn: 'ALLE_REKKBARE_ANKOMMER_ETTER_SENESTE' });
    expect(r.provenanse.alternativer.every(a => a.vurdering.utfall === UTFALL.FOR_SENT)).toBe(true);
  });
});

describe('feil ≠ tomt ≠ for sent', () => {
  it('alle søk feiler → feil (API_FEIL_ENTUR)', async () => { const r = await kjør(async () => ({ status: 'feil', feil: 'HTTP 503' })); expect(r).toMatchObject({ status: 'feil', kode: 'API_FEIL_ENTUR' }); expect(r.provenanse.forespurt.every(f => f.status === 'feil')).toBe(true); });
  it('ingen reiser i noen søk → tom (TOMT_RESULTAT_ENTUR), ikke feil', async () => { expect(await kjør(async () => ({ status: 'ok', mønstre: [] }))).toMatchObject({ status: 'tom', kode: 'TOMT_RESULTAT_ENTUR' }); });
  it('noen søk feilet og det som kom bare er for sent → feil (kan ikke konkludere «for sent» når et søk mangler)', async () => {
    const r = await kjør(pervindu([{ status: 'ok', mønstre: [mp(kl(15, 10), 260)] }, { status: 'feil', feil: 'HTTP 500' }, { status: 'ok', mønstre: [] }, { status: 'ok', mønstre: [] }]));
    expect(r).toMatchObject({ status: 'feil', kode: 'API_FEIL_ENTUR' }); expect(r.feil).toMatch(/1 av 4 retursøk feilet/);
  });
  it('noen søk feilet, men et alternativ innen rammen er funnet → ok; feilene står i proveniensen', async () => {
    const r = await kjør(pervindu([{ status: 'feil', feil: 'timeout' }, { status: 'ok', mønstre: [mp(kl(15, 50), 60)] }, { status: 'ok', mønstre: [] }, { status: 'ok', mønstre: [] }]));
    expect(r.status).toBe('ok'); expect(r.provenanse.delvisFeil).toHaveLength(1);
  });
  it('kollektiv som kaster behandles av kalleren (her: svarer feil) — resultatet er feil, ikke tomt', async () => {
    const r = await kjør(async () => ({ status: 'feil', feil: 'kastet' })); expect(r.status).toBe('feil');
  });
});

describe('begrensningen er eksplisitt i hvert resultat', () => {
  it('arriveBy: false, ikke uttømmende, ikke optimalisert — og søkene som faktisk ble gjort står der', async () => {
    const r = await kjør(async () => ({ status: 'ok', mønstre: [mp(kl(15, 50), 60)] }));
    expect(r.provenanse.begrensning).toMatchObject({ arriveBy: false, uttømmende: false, optimalisert: false });
    expect(r.provenanse.begrensning.merknad).toMatch(/arriveBy/); expect(r.provenanse.begrensning.merknad).toMatch(/ikke alle mulige/);
    expect(r.provenanse.forespurt).toHaveLength(4);
    expect(r.provenanse.forespurt.map(f => f.søkMs)).toEqual([0, 45, 90, 180].map(v => KLAR + (BUF + v) * MIN));
  });
  it('søkevinduene er konfigurerbare', async () => { const r = await kjør(async () => ({ status: 'ok', mønstre: [] }), { vinduerMin: [0, 30] }); expect(r.provenanse.forespurt).toHaveLength(2); });
});
