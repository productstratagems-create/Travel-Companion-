/** Transport-panelet sier hvorfor det ikke er noe å velge (v1.218.675). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { transportIngenValgTekst } from '../src/views/auto.js';

const bein = (kode, modus = 'bus', id = 'ATB:Line:' + kode) => ({ kode, modus, linjeId: id, farge: '#000', tekst: kode });
describe('transportIngenValgTekst', () => {
  it('én linje, ett middel: sier hva som går', () => {
    expect(transportIngenValgTekst([bein('280')], 1)).toBe('Bare linje 280 (buss) går herfra — ingenting å filtrere.');
    expect(transportIngenValgTekst([bein('280'), bein('280')], 2)).toContain('linje 280');   // samme linje i to retninger
  });
  it('modusnavnet følger transportmiddelet', () => {
    expect(transportIngenValgTekst([bein('L1', 'rail')], 1)).toContain('(tog)');
    expect(transportIngenValgTekst([bein('11', 'tram')], 1)).toContain('(trikk)');
  });
  it('noe å velge (to linjer eller to midler): ingen tekst', () => {
    expect(transportIngenValgTekst([bein('280'), bein('86')], 2)).toBe('');
    expect(transportIngenValgTekst([bein('280'), bein('11', 'tram')], 2)).toBe('');
  });
  it('retninger uten bein: sier at linjene ikke kan tegnes; ingen retninger: stille', () => {
    expect(transportIngenValgTekst([], 3)).toBe('Linjene herfra kan ikke tegnes nå.');
    expect(transportIngenValgTekst([], 0)).toBe('');
    expect(transportIngenValgTekst([], 1)).toBe('Linjene herfra kan ikke tegnes nå.');   // én retning er nok
  });
  it('panelet bruker den (én definisjon), escapet', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain("_transportDel ? '' : transportIngenValgTekst(filterValg(alleDirs), alleDirs.length)");
    expect(a).toContain("'<p class=\"rk-panel-merk\">' + esc(_ingenValg) + '</p>'");
  });
});
