import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ruteTittelHtml, sistTekst } from '../../src/views/hjem/ruteTittel.js';
const kilde = fs.readFileSync('src/views/hjem/index.js', 'utf8');
const css = fs.readFileSync('src/style/hjem.css', 'utf8');
describe('Hjem: én «Fra → Til»-fremstilling (v1.218.524)', () => {
  it('fra før til, med pil; til i eget ledd', () => {
    const h = ruteTittelHtml('Bogerud', 'Majorstuen');
    expect(h.indexOf('Bogerud')).toBeLessThan(h.indexOf('Majorstuen'));
    expect(h).toContain('hj-rute-fra">Bogerud →');
    expect(h).toContain('hj-rute-til">Majorstuen');
  });
  it('escaper, og tom fra gir bare til uten dinglende pil', () => {
    expect(ruteTittelHtml('A&B', 'C<D')).toContain('A&amp;B');
    expect(ruteTittelHtml('', 'Jernbanetorget')).not.toContain('→');
  });
  it('alle tre flater bruker den felles hjelperen, ingen egen «fra …»-linje', () => {
    expect(kilde).toMatch(/ruteTittelHtml\(r\.fra, r\.til\)/);
    expect((kilde.match(/ruteTittelHtml\(/g) || []).length).toBe(2);   // flis + kort (Dine reiser og Nylige deler kort)
    expect(kilde).not.toMatch(/'<small>fra ' \+ esc\(r\.fra\)/);
    expect(kilde).not.toMatch(/small class="hj-kort-under">fra /);
  });
  it('til klippes aldri før fra: fra er én linje med ellipsis, til to', () => {
    expect(css).toMatch(/\.hj-rute-fra\{[^}]*text-overflow:ellipsis;white-space:nowrap/);
    expect(css).toMatch(/\.hj-rute-til\{[^}]*-webkit-line-clamp:2/);
  });
  it('sist brukt', () => {
    const nå = Date.UTC(2026, 11, 14, 12);
    expect(sistTekst(nå - 3600e3, nå)).toBe('i dag');
    expect(sistTekst(nå - 86400e3, nå)).toBe('i går');
    expect(sistTekst(nå - 5 * 86400e3, nå)).toBe('5 dager siden');
    expect(sistTekst(nå - 90 * 86400e3, nå)).toBe('over en måned siden');
    expect(sistTekst(0, nå)).toBe('');
  });
});
