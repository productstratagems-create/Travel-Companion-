/**
 * «GÅR» ER EN PÅSTAND OM EN GOD POSISJON (v1.218.451). Ekte turopptak (T-bane, under bakken): posisjoner med ±395–574 m og en fart på ca. 1,1 m/s ga `grunn: 'går'` i 150 sekunder mens brukeren satt på toget.
 * `ombord()` sa «går» så snart Kalman-farten var under 10 km/t, uten å se på om siste fiks var brukbar eller fersk. AGENTS.md regel 4: «ingen fart» og «går» er to setninger; «går» betyr at filteret
 * har svart på noe vi kan stole på. Fiksturen er KONSTRUERT med samme form som opptaket (ikke ekte koordinater).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ombord, OMBORD_MAKS_AVVIK_M, OMBORD_FERSK_MS } from '../src/api/ombord.js';

const T0 = 1_800_000_000_000;
const fiks = (s, acc = 10) => ({ lat: 59.9, lon: 10.7 + s * 1e-5, at: T0 + s * 1000, acc });
const gå = (acc, n = 4) => Array.from({ length: n }, (_, i) => fiks(i * 10, acc));
const kjør = o => ombord({ kandidater: [], ...o });

describe('«går» bare på en god og fersk posisjon', () => {
  it('REPRODUKSJON: ±400–570 m og 1,1 m/s (under bakken) er ikke «går» — det er ukjent', () => {
    const d = kjør({ spor: gå(456), fartMS: 1.1, nå: T0 + 31_000 });
    expect(d.kind).toBe('vet-ikke'); expect(d.grunn).toBe('usikker-posisjon');
  });
  it('en gammel fiks (frosset) er heller ikke «går»', () => {
    const d = kjør({ spor: gå(10), fartMS: 1.0, nå: T0 + 30_000 + OMBORD_FERSK_MS + 5_000 });
    expect(d.grunn).toBe('usikker-posisjon');
  });
  it('god og fersk posisjon i gangfart: «går», som før', () => {
    expect(kjør({ spor: gå(10), fartMS: 1.4, nå: T0 + 31_000 }).grunn).toBe('går');
  });
  it('grensene: akkurat på er god nok, over er ikke', () => {
    expect(kjør({ spor: gå(OMBORD_MAKS_AVVIK_M), fartMS: 1.4, nå: T0 + 31_000 }).grunn).toBe('går');
    expect(kjør({ spor: gå(OMBORD_MAKS_AVVIK_M + 1), fartMS: 1.4, nå: T0 + 31_000 }).grunn).toBe('usikker-posisjon');
    expect(kjør({ spor: gå(10), fartMS: 1.4, nå: T0 + 30_000 + OMBORD_FERSK_MS }).grunn).toBe('går');
    expect(kjør({ spor: gå(10), fartMS: 1.4, nå: T0 + 30_000 + OMBORD_FERSK_MS + 1 }).grunn).toBe('usikker-posisjon');
  });
  it('uten `nå` regnes bare nøyaktigheten (eldre kallere uendret)', () => {
    expect(kjør({ spor: gå(10), fartMS: 1.4 }).grunn).toBe('går'); expect(kjør({ spor: gå(456), fartMS: 1.4 }).grunn).toBe('usikker-posisjon');
  });
  it('ingen fart er fortsatt «ingen-fart», og fart over terskelen berøres ikke', () => {
    expect(kjør({ spor: gå(456), fartMS: null, nå: T0 + 31_000 }).grunn).toBe('ingen-fart');
    expect(kjør({ spor: gå(456), fartMS: 12, nå: T0 + 31_000 }).grunn).not.toBe('usikker-posisjon');
  });
  it('Auto mater `nå` inn i dommen', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/ombord\(\{ spor, fartMS: hvorErDu\(nå\)\.fartMS, nå,/);
  });
});
