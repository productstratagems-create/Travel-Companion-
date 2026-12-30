// v1.218.790 — probe for Valhalla som map matching-lag: ren sammendragslogikk + en probe uten cron/skrivetilgang/secrets.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { persentil, treffAndel, sammendrag, kall, kjør } from '../scripts/maal-valhalla-matching.mjs';

const wf = readFileSync('.github/workflows/valhalla-matching-probe.yml', 'utf8');
describe('sammendrag', () => {
  it('429 og feil er IKKE suksess og telles hver for seg', () => {
    const s = sammendrag([{ ok: true, status: 200, ms: 100 }, { ok: false, status: 429, ms: 5 }, { ok: false, status: 0, ms: 9 }, { ok: true, status: 200, ms: 300 }]);
    expect(s).toMatchObject({ antall: 4, ok: 2, rate429: 1, feil: 1 });
    expect(s.msP50).toBe(300); expect(s.msP95).toBe(300);   // bare vellykkede kall gir latens
  });
  it('persentil: riktig indeks, null for tom', () => {
    expect(persentil([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 95)).toBe(100); expect(persentil([10, 20, 30, 40, 50], 50)).toBe(30); expect(persentil([], 50)).toBeNull();
  });
});
describe('treffAndel', () => {
  const fasit = [{ lat: 59.9, lon: 10.75 }, { lat: 59.9009, lon: 10.75 }];
  it('punkter på linja gir 1, 100 m ved siden gir 0, og «ikke målt» er null, ikke 0', () => {
    expect(treffAndel([{ lat: 59.9, lon: 10.75 }], fasit)).toBe(1);
    expect(treffAndel([{ lat: 59.9, lon: 10.7515 }], fasit)).toBe(0);
    expect(treffAndel([{ lat: 59.9, lon: 10.75 }, { lat: 59.9, lon: 10.7515 }], fasit)).toBe(0.5);
    expect(treffAndel([], fasit)).toBeNull(); expect(treffAndel(null, fasit)).toBeNull();
  });
});
describe('kall og kjør (injisert fetch)', () => {
  it('kall: ikke-ok gir ok:false med status; nettfeil gir status 0', async () => {
    expect((await kall(async () => ({ ok: false, status: 429, headers: new Headers() }), 'u', {})).ok).toBe(false);
    expect((await kall(async () => { throw new Error('nett'); }, 'u', {})).status).toBe(0);
  });
  it('kjør uten kjent rute sier «ikke målt» i stedet for å finne på tall', async () => {
    const r = await kjør(async () => ({ ok: false, status: 503, headers: new Headers() }));
    expect(r.feil).toMatch(/ikke målt/); expect(r.matching).toBeUndefined();
  });
});
describe('workflow', () => {
  it('manuell start, ingen cron, ingen skrivetilgang, ingen secrets', () => {
    expect(wf).toContain('workflow_dispatch'); expect(wf).not.toMatch(/schedule:|cron:/); expect(wf).toContain('contents: read'); expect(wf).not.toMatch(/\$\{\{\s*secrets\./);
  });
});
