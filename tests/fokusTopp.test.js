/** v1.218.754: Fokus på + anbefaling: toppen viser bare det nødvendige; én knapp med ord gjenoppretter vanlig visning. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fokusSelektorer, FOKUS_ALDRI } from '../src/fokus.js';
import { fokusRetningHtml } from '../src/ui/fokusFilter.js';
const sel = fokusSelektorer('v-auto');
describe('toppen foldes bare når handlingsboksen står', () => {
  it('REISEN-raden og «7 ▾»/✦ foldes, med :has-vakt', () => {
    expect(sel.some(s => /:has\(\.fokus-handling\) #auto-ikoner$/.test(s))).toBe(true);
    expect(sel.some(s => /:has\(\.fokus-handling\) \.auto-stop-under \.auto-chips$/.test(s))).toBe(true);
  });
  it('retningen står igjen i ord og er ikke foldbar', () => {
    expect(FOKUS_ALDRI).toContain('.fokus-retning'); expect(FOKUS_ALDRI).not.toContain('#auto-ikoner');
    expect(sel.join('\n')).not.toMatch(/fokus-retning/);
  });
});
describe('fokusRetningHtml', () => {
  it('«alle»/tom gir ingenting; ellers dempet linje med stor forbokstav, escapet', () => {
    expect(fokusRetningHtml('')).toBe('');
    expect(fokusRetningHtml('mot Oslo sentrum')).toContain('>Mot Oslo sentrum<');
    expect(fokusRetningHtml('<b>', s => s.replace(/</g, '&lt;'))).toContain('&lt;b>');
  });
  it('kilden: auto.js viser retning bare når den ikke er «alle»', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/fokusRetningHtml\(_atRetning !== 'alle' \? _retningTekst\(_atRetning\) : ''/);
  });
});
describe('knappene er de to Fokus alltid hadde (v1.218.755)', () => {
  it('kortformen bruker symbolene ◐/☰, ikke ord', () => {
    const s = readFileSync('src/fokus.js', 'utf8');
    expect(s).toContain('(alt ? FOKUS_SYMBOL.alt : FOKUS_SYMBOL.fokus)'); expect(s).not.toMatch(/FOKUS_ORD/);
  });
});
