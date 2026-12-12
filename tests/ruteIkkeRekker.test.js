// Auto-rute (Rute-kortet): avganger du ikke rekker foldes bort som i Reisekort (v1.218.490). Raden slettes aldri.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { ruteDel, ruteListeHtml, ikkeTekst } from '../src/ui/tavleRad.js';

const rad = (id, o = {}) => ({ id, html: `<div class="dep-row" data-id="${id}"></div>`, missed: false, innstilt: false, ...o });

describe('ruteDel: én definisjon av «ikke»', () => {
  it('delt: rekker/ukjent i hovedlista; missed og innstilt i folden; rekkefølgen beholdes', () => {
    const d = ruteDel([rad('a', { missed: true }), rad('b'), rad('c', { innstilt: true }), rad('d')]);
    expect(d.hoved.map(x => x.id)).toEqual(['b', 'd']); expect(d.ikke.map(x => x.id)).toEqual(['a', 'c']);
  });
  it('ingenting går tapt: hoved + ikke = alle', () => { const r = [rad('a', { missed: true }), rad('b')]; const d = ruteDel(r); expect(d.hoved.length + d.ikke.length).toBe(r.length); });
});

describe('ruteListeHtml: fold over lista, lukket som standard', () => {
  it('«N avganger du ikke rekker · M innstilt» over hovedradene; radene ligger i folden (ikke slettet)', () => {
    const h = ruteListeHtml([rad('a', { missed: true }), rad('b', { missed: true }), rad('c', { innstilt: true }), rad('d')], { åpen: false });
    expect(h).toContain('<summary>2 avganger du ikke rekker · 1 innstilt</summary>'); expect(h.indexOf('class="at-ikke')).toBeLessThan(h.indexOf('data-id="d"'));
    expect(h).toMatch(/<details class="at-ikke dep-ikke" data-fold="rute-ikke">/); expect(h).not.toMatch(/<details[^>]* open/);
    for (const id of ['a', 'b', 'c']) expect(h.slice(h.indexOf('<details'), h.indexOf('</details>'))).toContain(`data-id="${id}"`);
    expect(h.slice(h.indexOf('</details>'))).toContain('data-id="d"');
  });
  it('åpen-tilstanden kommer fra lagring (parameter), ikke fra DOM', () => { expect(ruteListeHtml([rad('a', { missed: true }), rad('b')], { åpen: true })).toMatch(/<details[^>]* open>/); });
  it('ingen «ikke»: ingen fold, bare radene', () => { const h = ruteListeHtml([rad('a'), rad('b')], { åpen: false }); expect(h).not.toContain('<details'); expect(h).toContain('data-id="a"'); });
  it('alle rader i folden: «ingen avganger du kan ta nå» over folden', () => {
    const h = ruteListeHtml([rad('a', { missed: true })], { åpen: false }); expect(h).toContain('ingen avganger du kan ta nå'); expect(h.indexOf('ingen avganger')).toBeLessThan(h.indexOf('<details'));
  });
  it('ordlyden er Reisekorts (ikkeTekst)', () => { expect(ikkeTekst([{ innstilt: false }])).toBe('1 avgang du ikke rekker'); expect(ruteListeHtml([rad('a', { missed: true })], {})).toContain('1 avgang du ikke rekker'); });
});

describe('board.js bruker det', () => {
  const b = readFileSync('src/views/board.js', 'utf8');
  it('radene samles som {html, missed, innstilt} og tegnes via ruteListeHtml med lagret åpen-tilstand', () => {
    expect(b).toMatch(/ruteListeHtml/); expect(b).toMatch(/foldÅpen\('rute-ikke'/); expect(b).toMatch(/settFold\('rute-ikke'/); expect(b).toMatch(/missed: missed, innstilt: isCancelled/);
  });
});
