// Innstillinger ryddet (v1.218.416): test- og måleverktøy i egen undermeny, resten med spørsmål og hjelpetekst.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const del = id => { const a = html.indexOf('<div id="' + id + '"'); const b = html.indexOf('\n<!-- ══', a + 10); return html.slice(a, b > a ? b : undefined); };
const prefs = del('v-prefs'), test = del('v-prefs-test');
const MÅLE_IDER = ['testpos-sec', 'testpos-sok', 'testpos-av', 'mem-turer', 'tjenestelogg', 'tjenestelogg-kopier', 'tjenestelogg-tom', 'mem-fikstakt', 'fikstakt-kopier', 'fikstakt-slett', 'mem-drift', 'drift-kopier', 'drift-slett', 'kb-list', 'kb-copy', 'kb-clear', 'kb-antall'];

describe('Innstillinger: test-ting i egen undermeny', () => {
  it('REPRODUKSJON: ingen test- eller måleverktøy i hovedlista; alle ligger i «testing og måling»', () => {
    MÅLE_IDER.forEach(id => {
      expect(prefs.includes('id="' + id + '"'), id + ' i Innstillinger').toBe(false);
      expect(test.includes('id="' + id + '"'), id + ' i testing og måling').toBe(true);
    });
  });
  it('hver id finnes nøyaktig én gang i dokumentet (settings.js finner dem som før)', () => {
    MÅLE_IDER.forEach(id => expect(html.split('id="' + id + '"').length - 1, id).toBe(1));
  });
  it('raden til undermenyen står i Innstillinger, og tilbake-knappen i undermenyen', () => {
    expect(prefs).toMatch(/id="prefs-test-btn"/);
    expect(test).toMatch(/id="prefs-test-back"/);
    expect(readFileSync('src/ui/nav.js', 'utf8')).toMatch(/'v-prefs-test'/);
  });
  it('måleblokkene ligger bak samtykket: wrapper skjult, og forklaring uten samtykke', () => {
    expect(test).toMatch(/<div id="test-maling" hidden>/);
    expect(test).toMatch(/<div id="test-maling-av" class="mem-why" hidden>/);
    expect(readFileSync('src/views/settings.js', 'utf8')).toMatch(/maling\.hidden = !on; if \(malingAv\) malingAv\.hidden = on;/);
  });
  it('hver set-label i Innstillinger har en forklaring, uten interne begreper', () => {
    const seksjoner = prefs.split('<div class="set-section"').slice(1);
    seksjoner.forEach(s => {
      if (!/class="set-label"/.test(s)) return;
      const navn = (s.match(/class="set-label">([^<]+)</) || [])[1];
      if (navn === 'hva appen husker om deg') return;   // har egne forklaringer (mem-why)
      expect(/set-hint|mem-why|pref-meny-merk/.test(s), 'forklaring til «' + navn + '»').toBe(true);
    });
    ['eksperiment', '(måling)', 'Nivå'].forEach(ord => expect(prefs.includes(ord), ord).toBe(false));
  });
  it('Innstillinger er gruppert i fem vanlige grupper pluss «for testere», i den rekkefølgen', () => {
    const grupper = [...prefs.matchAll(/set-gruppe"[^>]*>([^<]+)</g)].map(m => m[1]);
    expect(grupper).toEqual(['Menylinja og start', 'Gange og tid', 'Posisjon og sted', 'Utseende og bruk', 'Personvern og minne', 'For testere']);
  });
});
