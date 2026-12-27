import { describe, it, expect } from 'vitest';
import { _hero } from '../src/views/selected.js';
import { sideVehicleSvg } from '../src/ui/mapIcons.js';
import { _stripLabel } from '../src/views/board.js';
const NÅ = 1e12;
describe('markørene følger tidsrom-standarden (v1.218.724)', () => {
  it('nedtellingstallet i avgangsdetaljene: «2 t» over «15 min»', () => {
    expect(_hero(2 * 3600 + 15 * 60, NÅ + 4 * 3600e3, NÅ, 'r-ok')).toMatchObject({ num: '2 t', unit: '15 min' });
    expect(_hero(2 * 3600, NÅ + 4 * 3600e3, NÅ, 'r-ok')).toMatchObject({ num: '2 t', unit: '' });
    expect(_hero(12 * 60, NÅ + 20 * 60e3, NÅ, 'r-ok')).toMatchObject({ num: 12, unit: 'min' });
  });
  it('bussikonet: «1 t»…«9 t», så «10t» (3 tegn), og teksten når fram i SVG-en', () => {
    expect(_stripLabel({ ago: null, mins: 75 })).toBe('1 t'); expect(_stripLabel({ ago: null, mins: 1209 })).toBe('20t');
    expect(sideVehicleSvg('bus', '#c00', '1 t', false)).toContain('>1 t</text>');
  });
});
