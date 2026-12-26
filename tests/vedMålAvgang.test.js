import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const s = readFileSync('src/views/selected.js', 'utf8');
describe('Ved målet i avgangsdetaljene (v1.218.716, trinn 2)', () => {
  it('seksjonen står der ✦ sto, før været der du står', () => {
    expect(s).toMatch(/_vedMålSeksjonHtml\(c, dir, arrT\)\s*\+ '<div class="sel-weather"/);
    expect(s).not.toMatch(/\+ _opplevelserVedMålHtml\(c, dir\)\s*\+ '<div class="sel-weather"/);
  });
  it('uten valgte grupper er det som før (bare ✦); med grupper komponeres Ved målet + ✦', () => {
    expect(s).toMatch(/if \(!m \|\| !valgte\.length\) return oppHtml;/);
    expect(s).toMatch(/vedMåletHtml\(\{ anker, valgte, v, vær:[^}]*\}\) \+ oppHtml/);
  });
  it('samme cache og samme ark som Reisekort; bare gjeldende (synlige) grupper', () => {
    expect(s).toMatch(/stederCache\(\{ id: m\.id/); expect(s).toMatch(/hentStederVedStopp\(\{ id: m\.id/); expect(s).toContain('gjeldendeGrupper()');
    expect(s).toMatch(/\[data-ved-sted\][\s\S]{0,40}|data-ved-sted'\)[\s\S]{0,400}åpneStedArk/);
  });
  it('henting begrenset: én per sted og gruppesett, igjen først etter 60 s', () => { expect(s).toMatch(/nå - t0 > 60000/); });
});
