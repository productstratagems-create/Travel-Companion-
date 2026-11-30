/** Tid (Europe/Oslo), Entur-mønstre og nøkkeltall: de rene hjelperne under pakkene (portet fra B0-testene). */
import { describe, it, expect } from 'vitest';
import { osloDeler, osloMs, osloKlokke, osloDato, nesteLørdag } from '../../src/pakker/tid.js';
import { mønsterTider, mønsterNøkkel } from '../../src/pakker/monster.js';
import { nøkkeltall } from '../../src/pakker/valider.js';
import { MIN, mønster, KONSTRUERT_NÅ } from './hjelp.js';
import { byggPakker } from '../../src/pakker/pakke.js';
import { scenario, konstruerteKilder } from './hjelp.js';
import { sammendragMd } from '../../scratchpad/tracerPakker.mjs';

describe('tid i Europe/Oslo (maskinen kan stå i UTC)', () => {
  it('osloMs: sommertid og vintertid; osloDeler gir veggtid og ukedag (0 = mandag)', () => {
    expect(osloMs(2026, 7, 4, 10, 0)).toBe(Date.parse('2026-07-04T08:00:00Z')); expect(osloMs(2026, 12, 5, 10, 0)).toBe(Date.parse('2026-12-05T09:00:00Z'));
    expect(osloDeler(Date.parse('2026-12-05T09:30:00Z'))).toMatchObject({ år: 2026, mnd: 12, dag: 5, time: 10, min: 30, ukedag: 5 });     // lørdag
    expect(osloDeler(Date.parse('2026-12-07T09:30:00Z')).ukedag).toBe(0);
    expect(osloKlokke(Date.parse('2026-12-05T09:30:00Z'))).toMatch(/10[.:]30/); expect(osloDato(Date.parse('2026-12-05T23:30:00Z'))).toBe('2026-12-06');
  });
  it('overgang til sommertid: 29.3.2026 02:00 finnes ikke, og osloMs gir en gyldig, stigende tid', () => {
    expect(osloMs(2026, 3, 29, 3, 0) - osloMs(2026, 3, 29, 1, 59)).toBe(1 * MIN);   // 01:59 → 03:00 er ett minutt på klokka
  });
  it('neste lørdag er alltid en framtidig lørdag, 10–20', () => {
    const r = nesteLørdag(Date.parse('2026-12-05T12:00:00Z'));
    expect(r.dato).toBe('2026-12-12'); expect(r.senest - r.tidligst).toBe(10 * 60 * MIN); expect(nesteLørdag(Date.parse('2026-12-02T12:00:00Z')).dato).toBe('2026-12-05');
  });
});

describe('Entur-mønstre', () => {
  it('mønsterTider: avgang, ankomst, bytter, sanntid; tomt mønster gir null', () => {
    const t = mønsterTider(mønster({ avgang: KONSTRUERT_NÅ, varMin: 20, fraKoord: true, tilKoord: true, sanntid: false }));
    expect(t).toMatchObject({ avgang: KONSTRUERT_NÅ, bytter: 0, kollektiv: true, sanntid: false }); expect(t.start).toBe(KONSTRUERT_NÅ - 5 * MIN); expect(t.slutt).toBe(KONSTRUERT_NÅ + 25 * MIN);
    expect(mønsterTider({ legs: [] })).toBeNull();
  });
  it('samme avgang, ankomst og linjer gir samme nøkkel på tvers av søk', () => {
    const a = mønsterTider(mønster({ avgang: KONSTRUERT_NÅ, varMin: 20 })), b = mønsterTider(mønster({ avgang: KONSTRUERT_NÅ, varMin: 20 })), c = mønsterTider(mønster({ avgang: KONSTRUERT_NÅ + MIN, varMin: 20 }));
    expect(mønsterNøkkel(a)).toBe(mønsterNøkkel(b)); expect(mønsterNøkkel(a)).not.toBe(mønsterNøkkel(c));
  });
});

describe('nøkkeltall og resultatdata', () => {
  it('nøkkeltall regnes av etappene, ikke hardkodet', async () => {
    const p = (await byggPakker(scenario(), konstruerteKilder())).pakker[0], n = nøkkeltall(p.etapper);
    expect(n.totalMin).toBe(Math.round((p.etapper.at(-1).slutt - p.etapper[0].start) / MIN)); expect(n.reiseMin).toBeGreaterThan(0); expect(n.gangMin).toBeGreaterThan(0); expect(p.nøkkeltall).toEqual(n);
  });
  it('resultatet er maskinlesbart (JSON) med grenser, lunsjtelling, retur-proveniens og de fire klassene; sammendraget nevner begrensningene', async () => {
    const sc = scenario(), r = await byggPakker(sc, konstruerteKilder());
    const res = JSON.parse(JSON.stringify({ kjørt: '2026-12-05T07:00:00Z', modus: 'mock', startpunkter: [{ navn: 'T', scenario: sc, ...r }] }));
    const p = res.startpunkter[0].pakker[0];
    expect(p.kontroll.grenser.length).toBeGreaterThan(0); expect(p.lunsj.kandidatTelling.length).toBe(3); expect(p.retur.forespurt).toHaveLength(4); for (const k of ['brudd', 'feil', 'tomt', 'ukjent']) expect(Array.isArray(p.kontroll[k])).toBe(true);
    const md = sammendragMd(res); expect(md).toMatch(/arriveBy/); expect(md).toMatch(/scenarioantakelser — ikke målt eller bekreftet/); expect(md).toMatch(/opphold 60 min scenarioantakelse/); expect(md).toMatch(/lunsjsøk: A:/); expect(md).toMatch(/retur: 4 søk/);
  });
});
