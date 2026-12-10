// Sted · posisjon som fast innstilling (v1.218.378): byttet mellom GPS og valgt sted finnes alltid, også når stedslinja i Auto er skjult.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const les = f => fs.readFileSync(f, 'utf8');

describe('Innstillinger → sted · posisjon', () => {
  it('index.html har seksjonen med status og begge valgene', () => {
    const h = les('index.html');
    expect(h).toMatch(/id="pref-sted-status"/); expect(h).toMatch(/id="pref-sted"/);
    expect(h).toMatch(/data-val="gps"[^>]*>Bruk posisjonen min/); expect(h).toMatch(/data-val="velg"[^>]*>Velg sted/);
  });
  it('status: GPS, valgt sted med navn, valgt sted uten navn', async () => {
    const src = les('src/views/settings.js');
    expect(src).toMatch(/export function stedStatus/);
    const fn = new Function('return ' + src.match(/function stedStatus\(wf\) \{[^\n]*\}/)[0])();
    expect(fn(null)).toMatch(/GPS/); expect(fn({ label: 'Majorstuen' })).toBe('Du har valgt: Majorstuen'); expect(fn({ lat: 1, lon: 2 })).toBe('Du har valgt et sted');
  });
  it('«Bruk posisjonen min» går tilbake til GPS (clearWalkFrom via _brukGps) og starter posisjon; «Velg sted» åpner samme stedvelger', () => {
    const s = les('src/views/settings.js'), a = les('src/views/auto.js');
    expect(s).toMatch(/window\._brukGps\(\)/); expect(s).toMatch(/window\.__startPos\(\)/); expect(s).toMatch(/window\._åpneSted\(\)/);
    expect(a).toMatch(/function _brukGps\(\) \{ clearWalkFrom\(\);/); expect(a).toMatch(/window\._brukGps = _brukGps; window\._åpneSted = _stedFraInnstillinger/);
    expect(a).toMatch(/function _stedFraInnstillinger\(\) \{ navTo\('v-auto'\);[^}]*_åpneStedPanel\(\)/);
  });
  it('stedslinja, stedvelgeren og Innstillinger bruker ÉN «tilbake til GPS» (ingen kopi av clearWalkFrom-kjeden)', () => {
    const a = les('src/views/auto.js');
    expect(a).toMatch(/v === 'gps'\) \{ _brukGps\(\)/); expect(a).toMatch(/onGps: \(\) => _brukGps\(\)/);
    expect((a.match(/clearWalkFrom\(\); _herAnker = null; _herSist = null; if \(hvorErDu\(\)\.gps\) _hentStoppVed/g) || []).length).toBe(1);
  });
});
