import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sentrumAvstigning, sentrumAvstigningTekst } from '../src/avstigningsvalg.js';

const t = m => new Date(Date.UTC(2026, 11, 1, 18, m)).toISOString();
const leg = (mode, a, b, til) => ({ mode, expectedStartTime: t(a), expectedEndTime: t(b), toPlace: { name: til } });
const tur = (...legs) => ({ legs });
const klokke = ms => 'k' + new Date(ms).getUTCMinutes();

describe('sentrumAvstigning', () => {
  it('siste kollektivstopp og gangen etter', () => {
    const v = sentrumAvstigning([tur(leg('bus', 0, 20, 'Jernbanetorget'), leg('foot', 20, 27, 'Sentrum'))]);
    expect(v).toEqual({ navn: 'Jernbanetorget', gangMin: 7, framme: Date.parse(t(27)), lat: null, lon: null });   // v1.218.706: koordinater følger med (null her: fikstur uten koordinater)
    expect(sentrumAvstigningTekst(v, klokke)).toBe('Går av ved Jernbanetorget — 7 min gange til sentrum, framme k27.');
  });
  it('velger raskeste tur', () => {
    const v = sentrumAvstigning([tur(leg('bus', 0, 40, 'Sent')), tur(leg('metro', 0, 25, 'Tidlig'))]);
    expect(v.navn).toBe('Tidlig');
  });
  it('uten gange står ingen gangtid', () => {
    const v = sentrumAvstigning([tur(leg('metro', 0, 20, 'Stortinget'))]);
    expect(sentrumAvstigningTekst(v, klokke)).toBe('Går av ved Stortinget — framme k20.');
  });
  it('bare gange eller tomt gir ingenting (vet ikke)', () => {
    expect(sentrumAvstigning([tur(leg('foot', 0, 9, 'X'))])).toBeNull();
    expect(sentrumAvstigning([])).toBeNull();
    expect(sentrumAvstigningTekst(null, klokke)).toBe('');
  });
  it('er koblet til «mot»-raden i auto.js', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toContain("_atRetning === 'mot' ? sentrumAvstigningHtml(kv, _anbTurId)");
    expect(s).toContain('sentrumAvstigning(kv.tps)');
  });
});
