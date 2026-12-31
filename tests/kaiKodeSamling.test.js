// v1.218.808 — «appen er hakkete»: registersvarene samles til ÉN omtegning per distinkt funksjon, og et svar uten noe synlig nytt gir ingen.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { hentKaiKoder, _nullstillKaiKoder, UTLØS_MS } from '../src/api/kaiKode.js';

const vent = ms => new Promise(r => setTimeout(r, ms));
const med = { stopPlaceType: 'RAIL_STATION', quays: [{ id: 'Q', privateCode: { value: '2' } }] };
const stubb = (svar = med, forsinkelse = 0) => { let n = 0; globalThis.fetch = async () => { n++; if (forsinkelse) await vent(forsinkelse); return { ok: true, json: async () => svar }; }; return () => n; };
beforeEach(() => { _nullstillKaiKoder(); });

describe('samlet omtegning', () => {
  it('åtte stopp som svarer tett gir ÉN utløsning av samme funksjon, og først etter UTLØS_MS', async () => {
    stubb(med, 5); let n = 0; const tegn = () => n++;
    await Promise.all(Array.from({ length: 8 }, (_, i) => hentKaiKoder('NSR:StopPlace:' + i, tegn)));
    expect(n).toBe(0);                               // ikke ett kall per svar
    await vent(UTLØS_MS + 80); expect(n).toBe(1);
    await vent(UTLØS_MS + 80); expect(n).toBe(1);    // og ikke igjen
  });
  it('distinkte funksjoner (tavle, overskrift, detaljer) får hver sin ene utløsning', async () => {
    stubb(); const a = [0, 0, 0]; const f = [() => a[0]++, () => a[1]++, () => a[2]++];
    await Promise.all([hentKaiKoder('NSR:StopPlace:1', f[0]), hentKaiKoder('NSR:StopPlace:2', f[0]), hentKaiKoder('NSR:StopPlace:3', f[1]), hentKaiKoder('NSR:StopPlace:4', f[2])]);
    await vent(UTLØS_MS + 80); expect(a).toEqual([1, 1, 1]);
  });
  it('en funksjon som kommer senere for et stopp som er på vei, blir også kalt', async () => {
    stubb(med, 20); let a = 0, b = 0;
    const p = hentKaiKoder('NSR:StopPlace:1', () => a++); hentKaiKoder('NSR:StopPlace:1', () => b++); await p; await vent(UTLØS_MS + 80);
    expect([a, b]).toEqual([1, 1]);
  });
  it('vanlig buss uten kode, leskur eller retning gir ingen omtegning; ferjekai og stasjon gir', async () => {
    let n = 0; stubb({ stopPlaceType: 'ONSTREET_BUS', quays: [{ id: 'Q' }] }); await hentKaiKoder('NSR:StopPlace:1', () => n++); await vent(UTLØS_MS + 80); expect(n).toBe(0);
    stubb({ stopPlaceType: 'FERRY_STOP' }); await hentKaiKoder('NSR:StopPlace:2', () => n++); await vent(UTLØS_MS + 80); expect(n).toBe(1);
    stubb({ stopPlaceType: 'ONSTREET_BUS', quays: [{ id: 'Q9', compassBearing: 90 }] }); await hentKaiKoder('NSR:StopPlace:3', () => n++); await vent(UTLØS_MS + 80); expect(n).toBe(2);
  });
  it('feil i nettet gir ingen utløsning; en skjerm som kaster stopper ikke de andre', async () => {
    let n = 0; globalThis.fetch = async () => ({ ok: false, status: 500 }); await hentKaiKoder('NSR:StopPlace:1', () => n++); await vent(UTLØS_MS + 80); expect(n).toBe(0);
    stubb(); let ok = 0; await Promise.all([hentKaiKoder('NSR:StopPlace:2', () => { throw new Error('x'); }), hentKaiKoder('NSR:StopPlace:3', () => ok++)]); await vent(UTLØS_MS + 80); expect(ok).toBe(1);
  });
  it('nullstilling tømmer det som venter', async () => {
    stubb(); let n = 0; await hentKaiKoder('NSR:StopPlace:1', () => n++); _nullstillKaiKoder(); await vent(UTLØS_MS + 80); expect(n).toBe(0);
  });
  it('skjermene sender stabile funksjoner (ellers virker ikke samlingen)', () => {
    const a = readFileSync('src/views/auto.js', 'utf8'), s = readFileSync('src/views/selected.js', 'utf8');
    expect(a).toContain('const _tegnWhereNytt = () => _renderWhere();'); expect(a).toContain('const _tegnBodyNytt = () => _renderBody && _renderBody();');
    expect(a).not.toMatch(/hentKaiKoder\([^;\n]*=>/); expect(s).toContain('hentKaiKoder(sid, renderSelected)');
  });
});
