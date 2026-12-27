import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { aktivtValgHtml, aktivtValgTekst } from '../src/ui/aktivtValg.js';
import { levende, VALG_LEVETID_T } from '../src/retningsminne.js';
import { FOKUS_ALDRI } from '../src/fokus.js';
const s = readFileSync('src/views/auto.js', 'utf8');
const H = 3_600_000;

describe('Aktivt retningsvalg: synlig, enkelt, kortlevd (v1.218.701)', () => {
  it('linja finnes bare når et valg begrenser, og har «Vis alle»', () => {
    expect(aktivtValgTekst({ retning: 'alle' })).toBe('');
    expect(aktivtValgHtml({ tekst: '' })).toBe('');
    expect(aktivtValgTekst({ retning: 'mot', retningTekst: 'mot Trondheim sentrum' })).toBe('mot Trondheim sentrum');
    expect(aktivtValgTekst({ retning: 'alle', rekkevidde: 'regionalt', rekkeTekst: 'regionalt' })).toBe('regionalt');
    expect(aktivtValgTekst({ retning: 'alle', retningTekst: 'alle', rekkevidde: 'regionalt', rekkeTekst: 'regionalt' })).toBe('regionalt');   // «alle» er ikke et valg som begrenser
    const h = aktivtValgHtml({ tekst: 'mot Trondheim sentrum · regionalt' });
    expect(h).toContain('Viser bare: <b>mot Trondheim sentrum · regionalt</b>');
    expect(h).toContain('data-nullstill-valg="1"');
    expect(h).toContain('Vis alle');
  });
  it('et valg gjelder 2 timer; «husk» finnes ikke lenger', () => {
    expect(VALG_LEVETID_T).toBe(2);
    const nå = 1e12;
    expect(levende({ tid: nå - 119 * 60_000, nå })).toBe(true);
    expect(levende({ tid: nå - 121 * 60_000, nå })).toBe(false);
    expect(levende({ tid: nå - 99 * H, husk: true, nå })).toBe(false);
    expect(levende({ tid: NaN, nå })).toBe(false);
  });
  it('auto.js: linja settes inn over lista, panelet har bare «Vis alle», husk-handler og -nøkkel er borte', () => {
    // v1.218.737 (bevisst endret): i kortformen tegnes linja ikke lenger; «Vis alle» står i Reisen-raden (filterIkonerHtml)
    expect(s).toContain("const _aktivtValg = _reisekort ? '' : aktivtValgHtml(");
    expect(s).toContain('_fokusFilterLinje + _aktivtValg + _avSteder + (');
    expect(s).not.toContain('data-husk-valg');
    expect(s).not.toContain('HUSK_KEY');
    expect(s).toContain('>Vis alle</button>');
  });
  it('linja er aldri foldet bort i Fokus', () => { expect(FOKUS_ALDRI).toContain('.at-aktivt-valg'); });
  it('tomlista sier hvilket valg som begrenser, uten egen «Vis alle» (den står i linja over, v1.218.704)', () => {
    const i = s.indexOf("'ingen avganger ' + _retningTekst(_atRetning) + ' herfra nå");
    expect(i).toBeGreaterThan(0);
    expect(s.slice(i, i + 200)).not.toContain('data-nullstill-valg');
  });
});
