/** v1.218.758: Fokus-kartet rammer inn stedet anbefalingen går fra (Øgården), ikke bare overskriftens stopp (Mortensrud). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { avgangRamme } from '../src/ui/fokusKart.js';
const du = { lat: 59.84, lon: 10.82 }, øgården = { id: 'ØG', lat: 59.86, lon: 10.80 }, mortensrud = { id: 'MR', lat: 59.83, lon: 10.84 };
describe('avgangRamme', () => {
  it('REPRODUKSJON: anbefalt stopp (Øgården) står i rammen selv om hodet er Mortensrud', () => {
    const r = avgangRamme({ du, anbefalt: øgården, hode: mortensrud });
    expect(r.pts).toContainEqual([øgården.lat, øgården.lon]); expect(r.pts).toContainEqual([du.lat, du.lon]);
  });
  it('hodet er med når det er et annet stopp; ikke dobbelt når det er samme', () => {
    expect(avgangRamme({ du, anbefalt: øgården, hode: mortensrud }).pts).toContainEqual([mortensrud.lat, mortensrud.lon]);
    expect(avgangRamme({ du, anbefalt: øgården, hode: øgården }).pts.length).toBe(2);
  });
  it('gangpunktene tas med; uten anbefalt stopp: null (ingenting gjettes)', () => {
    expect(avgangRamme({ du, anbefalt: øgården, gang: [[59.85, 10.81]] }).pts).toContainEqual([59.85, 10.81]);
    expect(avgangRamme({ du, anbefalt: null, hode: mortensrud })).toBeNull(); expect(avgangRamme({})).toBeNull();
  });
});
describe('koblingen (kildebinding)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('Fokus-kartet bruker avgangRamme med anbefalt stopp fra id, og nøkkelen følger det', () => {
    expect(s).toMatch(/const _avgR0 = _fkAkt && !_ankomstAkt && _anbKart \? avgangRamme\(\{ du: userPos, anbefalt: _avgS/);
    expect(s).toMatch(/const rammePts = _ankomstAkt \? _ankomstPts\.pts : _avgR \? _avgR\.pts : gåRamme/);
    expect(s).toMatch(/'\|anb:' \+ \(_fkAkt && _anbKart \? _anbKart\.stoppId : ''\) \+ \(_fkAkt \? _anbListe\.map/);   // v1.218.773: alle anbefalte stopp i rammenøkkelen
  });
});
