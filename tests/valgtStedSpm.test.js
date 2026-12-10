import { describe, it, expect } from 'vitest';
import { valgtStedSpmHtml } from '../src/ui/valgtStedSpm.js';
import board from '../src/views/board.js?raw';
import track from '../src/views/track.js?raw';
import html from '../index.html?raw';

const h = (spør, valgt = true) => ({ valgt: valgt ? { lat: 1, lon: 1 } : null, valgtAvvik: { spør, flyttetM: 500 } });

describe('valgt-sted-spørsmål i Rute og Underveis (v1.218.431)', () => {
  it('samme spørsmål som i Auto, med stedets navn', () => {
    const s = valgtStedSpmHtml(h(true), { label: 'Jernbanetorget' });
    expect(s).toContain('Gå tilbake til posisjonen din?'); expect(s).toContain('Jernbanetorget');
    expect(s).toContain('data-her="gps"'); expect(s).toContain('data-her="behold"');
  });
  it('ingenting uten grunn: ikke valgt sted, eller ikke flyttet', () => {
    expect(valgtStedSpmHtml(h(false), { label: 'X' })).toBe('');
    expect(valgtStedSpmHtml(h(true, false), { label: 'X' })).toBe('');
  });
  it('Rute og Underveis tegner det, og elementene finnes i index.html', () => {
    expect(board).toMatch(/visValgtStedSpm\(document\.getElementById\('valgt-sted-spm'\)/);
    expect(track).toMatch(/visValgtStedSpm\(document\.getElementById\('t-valgt-sted-spm'\)/);
    expect(html).toContain('id="valgt-sted-spm"'); expect(html).toContain('id="t-valgt-sted-spm"');
  });
});
