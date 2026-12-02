// Åpningstid-lenker: én ren definisjon. Aldri en lenke med farlig skjema; navn og koordinater kodes; bare det vi har.
import { describe, it, expect } from 'vitest';
import { åpningsLenker } from '../src/pakker/lenker.js';

const STED = { navn: 'Pizzabakeren Ulsrud', lat: 59.8886, lon: 10.8212 };
const typer = l => l.map(x => x.type);

describe('åpningsLenker', () => {
  it('bare navn og koordinater: én kartlenke med navn og posisjon kodet', () => {
    const l = åpningsLenker(STED); expect(typer(l)).toEqual(['kart']); const u = new URL(l[0].href);
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/search/'); expect(u.searchParams.get('api')).toBe('1'); expect(u.searchParams.get('query')).toBe('Pizzabakeren Ulsrud 59.8886,10.8212'); expect(l[0].tekst).toBe('Se åpningstid i kart');
  });
  it('navn med æøå, & og # kodes slik at de ikke bryter lenken', () => {
    const u = new URL(åpningsLenker({ ...STED, navn: 'Røde & Grønne #1 – Café' })[0].href); expect(u.searchParams.get('query')).toBe('Røde & Grønne #1 – Café 59.8886,10.8212'); expect(u.hash).toBe('');
  });
  it('nettside først, så kart, så telefon; alle tre når alt finnes', () => {
    const l = åpningsLenker({ ...STED, website: 'https://pizzabakeren.no/ulsrud', phone: '+47 22 12 34 56' }); expect(typer(l)).toEqual(['nettside', 'kart', 'telefon']);
    expect(l[0]).toMatchObject({ href: 'https://pizzabakeren.no/ulsrud', tekst: 'Nettside' }); expect(l[2]).toMatchObject({ href: 'tel:+4722123456', tekst: 'Ring' });
  });
  it('nettside uten skjema får https; http beholdes; farlige og ukjente skjema avvises', () => {
    expect(åpningsLenker({ ...STED, website: 'www.sted.no' })[0].href).toBe('https://www.sted.no/'); expect(åpningsLenker({ ...STED, website: 'http://sted.no/meny' })[0].href).toBe('http://sted.no/meny');
    for (const w of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<b>x', 'file:///etc/passwd', 'ftp://x.no', 'vbscript:x', '  javascript:alert(1)  ', '', '   ', null, undefined, 42]) expect(typer(åpningsLenker({ ...STED, website: w })), String(w)).toEqual(['kart']);
  });
  it('telefon renses (mellomrom, parenteser, bindestrek) og for kort/tom telefon utelates', () => {
    expect(åpningsLenker({ ...STED, phone: '(+47) 22-12 34 56' }).find(x => x.type === 'telefon').href).toBe('tel:+4722123456'); expect(åpningsLenker({ ...STED, phone: '22 12 34 56; DROP' }).find(x => x.type === 'telefon').href).toBe('tel:22123456');
    for (const p of ['', '12', 'ring oss', null]) expect(typer(åpningsLenker({ ...STED, phone: p })), String(p)).toEqual(['kart']);
  });
  it('uten navn eller gyldige koordinater: ingen kartlenke (ingen gjetning); nettside/telefon står likevel', () => {
    expect(åpningsLenker({ lat: 1, lon: 2 })).toEqual([]); expect(åpningsLenker({ navn: 'X' })).toEqual([]); expect(åpningsLenker({ navn: 'X', lat: NaN, lon: 2 })).toEqual([]); expect(åpningsLenker()).toEqual([]);
    expect(typer(åpningsLenker({ website: 'https://x.no' }))).toEqual(['nettside']);
  });
  it('koordinater rundes til 5 desimaler (ingen flyttallsstøy som 10.860999999999999)', () => {
    const u = new URL(åpningsLenker({ navn: 'X', lat: 59.88100000000001, lon: 10.860999999999999 })[0].href); expect(u.searchParams.get('query')).toBe('X 59.881,10.861');
    expect(new URL(åpningsLenker({ navn: 'X', lat: 59.1234567, lon: 10.7654321 })[0].href).searchParams.get('query')).toBe('X 59.12346,10.76543');
  });
});
