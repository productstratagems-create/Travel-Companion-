/** v1.218.759: bil-behovene kaffe/dagligvare/butikker mistet kategoriene da gruppene ble utfaset (v1.218.726). */
import { describe, it, expect, vi } from 'vitest';
import { BIL_BEHOV } from '../src/bilForan.js';
import { STEDSGRUPPER, UTFASEDE_GRUPPER, kategorierForGruppe } from '../src/stedsgrupper.js';
import { hentBilSteder } from '../src/api/bilSteder.js';
const P = { lat: 59.9, lon: 10.8 };
describe('bil-behovene har kategorier', () => {
  it('REPRODUKSJON: alle seks behov har minst én kategori', () => {
    for (const b of BIL_BEHOV) expect(b.kat.length, b.id).toBeGreaterThan(0);
  });
  it('én definisjon: kaffe/dagligvare/butikker = de utfasede gruppenes kategorier', () => {
    for (const id of ['kaffe', 'dagligvare', 'butikker']) {
      expect(BIL_BEHOV.find(b => b.id === id).kat).toEqual(UTFASEDE_GRUPPER.find(g => g.id === id).kat);
      expect(kategorierForGruppe(id)).toEqual(UTFASEDE_GRUPPER.find(g => g.id === id).kat);
    }
    expect(kategorierForGruppe('mat')).toEqual(STEDSGRUPPER.find(g => g.id === 'mat').kat);
    expect(kategorierForGruppe('finnesikke')).toEqual([]);
  });
  it('utfasingen er ikke gjenåpnet: grensesnittet har fortsatt bare mat og kultur', () => {
    expect(STEDSGRUPPER.map(g => g.id)).toEqual(['mat', 'kultur']);
  });
  it('søket for kaffe sendes med kategoristreng', async () => {
    const h = vi.fn(async () => []);
    await hentBilSteder('kaffe', P, { hent: h });
    expect(h.mock.calls[0][2]).toMatch(/catering\.cafe/);
  });
});
