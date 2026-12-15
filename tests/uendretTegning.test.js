// Reisekort iterasjon 7 (v1.218.548): lista skrives ikke på nytt når HTML-en er uendret — et trykk over et tikk (1 s) skal ikke miste klikket.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { uendretTegning } from '../src/anbefaling.js';

const n = {}, data = [];
describe('uendretTegning', () => {
  it('hopper over bare når HTML, node og underlag er de samme', () => {
    expect(uendretTegning({ sist: '<a>', ny: '<a>', sistNode: n, node: n, sistData: data, data })).toBe(true);
    expect(uendretTegning({ sist: '<a>', ny: '<b>', sistNode: n, node: n, sistData: data, data })).toBe(false);          // endret tekst
    expect(uendretTegning({ sist: '<a>', ny: '<a>', sistNode: n, node: {}, sistData: data, data })).toBe(false);          // en annen skriver byttet innholdet
    expect(uendretTegning({ sist: '<a>', ny: '<a>', sistNode: n, node: n, sistData: data, data: [] })).toBe(false);       // nye avganger hentet: lyttere må bindes til nye rader
    expect(uendretTegning({ ny: '<a>', node: n, data })).toBe(false);                                                    // første tegning
    expect(uendretTegning()).toBe(false);
  });
});
describe('et trykk som varer over et tikk (jsdom: klikk krever samme node ned og opp)', () => {
  const kjør = guard => {
    const { window } = new JSDOM('<div id="b"></div>'); const b = window.document.getElementById('b'); let klikk = 0;
    const tegn = () => { const h = '<button id="k">x</button>'; if (guard && uendretTegning({ sist: b._h, ny: h, sistNode: b._n, node: b.firstChild, sistData: 1, data: 1 })) return; b.innerHTML = h; b._h = h; b._n = b.firstChild; b.querySelector('#k').addEventListener('click', () => klikk++); };
    tegn();
    const k = b.querySelector('#k'); k.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
    tegn();   // tikket
    (b.querySelector('#k')).dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
    // jsdom sender ikke click av seg selv; klikket gjelder bare om noden er den samme som ved ned
    if (b.querySelector('#k') === k) b.querySelector('#k').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    return klikk;
  };
  it('uten vakt mistes klikket, med vakt kommer det frem', () => { expect(kjør(false)).toBe(0); expect(kjør(true)).toBe(1); });
});
describe('auto.js bruker vakten på lista og den faste toppen', () => {
  const k = readFileSync('src/views/auto.js', 'utf8');
  it('begge skrives bare ved endring', () => {
    expect(k).toMatch(/if \(uendretTegning\(\{ sist: body\._sistHtml, ny: _bodyHtml, sistNode: body\._sistNode, node: body\.firstChild, sistData: body\._sistDirs, data: _dirs \}\)/);
    expect(k).toMatch(/uendretTegning\(\{ sist: fast\._sistHtml, ny: _fastHtml/);
    expect(k).toMatch(/body\.innerHTML = _bodyHtml; body\._sistHtml = _bodyHtml;/);
  });
});
