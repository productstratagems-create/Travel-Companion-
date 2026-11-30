/* Adressefeltet i «sett sted»-kartet lå under klokka (v1.218.347): fullskjermslaget dekker body::before-stripa, så toppfeltet må selv ta statuslinjas høyde. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const css = fs.readFileSync('src/style/settings.css', 'utf8');
const regel = k => { const i = css.indexOf(k + '{'); expect(i, k).toBeGreaterThan(-1); return css.slice(i, css.indexOf('}', i)); };
describe('stedkart under statuslinja', () => {
  it('toppfeltet har safe-area-inset-top i polstringen', () => {
    expect(regel('.stedkart-topp')).toMatch(/padding:calc\(\.6rem \+ env\(safe-area-inset-top,0px\)\)/);
  });
  it('laget ligger over stripa som ellers dekker statuslinja, så polstringen er det som holder feltet fritt', () => {
    expect(regel('.stedkart')).toMatch(/position:fixed;inset:0;z-index:2000/);
    const base = fs.readFileSync('src/style/base.css', 'utf8');
    expect(base).toMatch(/z-index:1050/);
  });
  it('bunnen har sin tilsvarende polstring (uendret)', () => {
    expect(regel('.stedkart-bunn')).toMatch(/env\(safe-area-inset-bottom\)/);
  });
});
