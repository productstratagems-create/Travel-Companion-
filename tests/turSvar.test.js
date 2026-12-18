// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { turAv, hent, registrerBeregner, registrerBekreft, bekreftTur, beregn, AVVIST_OMBORD, _tilbakestill } from '../src/ombordTilstand.js';
import { turMerkeHtml, oppdaterTurMerker } from '../src/ui/turMerke.js';
const k = { nøkkel: 'SJ:1', linje: '3', front: 'Kolsås' };
describe('brukerens svar på merket (v1.218.593)', () => {
  beforeEach(() => { _tilbakestill(); document.body.innerHTML = '<div id="rk-tur"></div>'; });
  it('«ser ut som» har ✓ Ja og ✕ Nei; «du sitter på» bare ×', () => {
    const s = turMerkeHtml({ nøkkel: 'a', linje: '3', front: 'K', bekreftelse: 'sannsynlig' });
    expect(s).toContain('data-tur-ja'); expect(s).toContain('✕ Nei');
    const b = turMerkeHtml({ nøkkel: 'a', linje: '3', front: 'K', bekreftelse: 'bekreftet' });
    expect(b).not.toContain('data-tur-ja'); expect(b).toContain('data-tur-nei');
  });
  it('Ja gjør turen bekreftet for alle lesere; Nei avviser den', () => {
    let kilde = 'gjettet';
    registrerBeregner(() => ({ nå: 1, dom: { kind: 'vet-ikke', kandidater: [] }, lås: AVVIST_OMBORD.has('SJ:1') ? null : { k, kilde }, påLinja: null }));
    registrerBekreft(n => { if (n === 'SJ:1') kilde = 'valgt'; });
    beregn();
    expect(turAv(hent()).bekreftelse).toBe('sannsynlig');
    document.getElementById('rk-tur').hidden = false; oppdaterTurMerker();
    document.querySelector('[data-tur-ja]').click();
    expect(turAv(hent()).bekreftelse).toBe('bekreftet');
    expect(document.querySelector('[data-tur-ja]')).toBeNull();
  });
  it('Nei: turen foreslås ikke igjen', () => {
    registrerBeregner(() => ({ nå: 1, dom: { kind: 'vet-ikke', kandidater: [] }, lås: AVVIST_OMBORD.has('SJ:1') ? null : { k, kilde: 'gjettet' }, påLinja: null }));
    beregn(); oppdaterTurMerker();
    document.querySelector('[data-tur-nei]').click();
    expect(turAv(hent())).toBeNull();
  });
  it('bekreftTur uten registrert funksjon gjør ingenting (ukjent ≠ ja)', () => {
    expect(() => bekreftTur('SJ:1')).not.toThrow();
  });
  it('auto.js registrerer bekreftelsen mot lås/valg', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/registrerBekreft\(nøkkel => \(_lås && _lås\.k\.nøkkel === nøkkel \? _bekreftLinje\(\) : _velgLinje\(nøkkel\)\)\)/);
  });
});
