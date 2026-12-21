/** Terskler som svarer på samme spørsmål har ÉN verdi (v1.218.633, docs/beslutningsmotor.md §3). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SLAKK_FORSLAG_MIN, GEVINST_SAGT_MIN } from '../src/terskler.js';
import { HJEM_SLAKK_MIN, GÅ_HJEM_FORSPRANG_MIN } from '../src/hjemover.js';
import { KOMBI_SLAKK_MIN, KOMBI_MIN_GEVINST_MIN as FRA_REISETIL } from '../src/reiseTil.js';
import { KOMBI_MIN_GEVINST_MIN } from '../src/anbefaling.js';
import { RASKERE_MIN } from '../src/raskere.js';
import { AVVIK_MIN } from '../src/avstigningsvalg.js';

describe('terskler', () => {
  it('verdiene er de samme som før samlingen (ingen atferdsendring)', () => {
    expect(SLAKK_FORSLAG_MIN).toBe(10);
    expect(GEVINST_SAGT_MIN).toBe(3);
  });
  it('«godt nok forslag»: hjem, bytte-rader og avstigning er samme tall', () => {
    expect([HJEM_SLAKK_MIN, KOMBI_SLAKK_MIN, AVVIK_MIN]).toEqual([SLAKK_FORSLAG_MIN, SLAKK_FORSLAG_MIN, SLAKK_FORSLAG_MIN]);
  });
  it('«bedre før vi sier det»: kombi, raskere-her og gå-hjem er samme tall', () => {
    expect([KOMBI_MIN_GEVINST_MIN, FRA_REISETIL, RASKERE_MIN, GÅ_HJEM_FORSPRANG_MIN]).toEqual([GEVINST_SAGT_MIN, GEVINST_SAGT_MIN, GEVINST_SAGT_MIN, GEVINST_SAGT_MIN]);
  });
  it('ingen modul skriver tallet på nytt: navnene er avledet, ikke tilordnet en bokstav', () => {
    const les = f => readFileSync('src/' + f, 'utf8');
    expect(les('hjemover.js')).toMatch(/HJEM_SLAKK_MIN = SLAKK_FORSLAG_MIN;/);
    expect(les('hjemover.js')).toMatch(/GÅ_HJEM_FORSPRANG_MIN = GEVINST_SAGT_MIN;/);
    expect(les('reiseTil.js')).toMatch(/KOMBI_SLAKK_MIN = SLAKK_FORSLAG_MIN;/);
    expect(les('anbefaling.js')).toMatch(/KOMBI_MIN_GEVINST_MIN = GEVINST_SAGT_MIN;/);
    expect(les('raskere.js')).toMatch(/RASKERE_MIN = GEVINST_SAGT_MIN;/);
  });
  it('terskler.js importerer ingenting (kan leses av alle domenemodulene)', () => {
    expect(readFileSync('src/terskler.js', 'utf8')).not.toMatch(/^\s*import\s/m);
  });
});
