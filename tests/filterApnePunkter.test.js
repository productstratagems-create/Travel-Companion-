import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fokusFilterTekst, fokusFilterHtml } from '../src/ui/fokusFilter.js';
import { FOKUS_ALDRI } from '../src/fokus.js';
const s = readFileSync('src/views/auto.js', 'utf8');
const fn = (navn) => { const i = s.indexOf('function ' + navn); return s.slice(i, s.indexOf('\n}\n', i) + 3); };

describe('«Filter på» i Fokus (v1.218.699)', () => {
  it('tom linje uten filter; tekst + «vis alt» med', () => {
    expect(fokusFilterHtml({})).toBe('');
    expect(fokusFilterHtml({ tekst: '', rekkevidde: '' })).toBe('');
    const h = fokusFilterHtml({ tekst: 'uten buss · linje 74 skjult', rekkevidde: 'regionalt' });
    expect(h).toContain('Uten buss · linje 74 skjult · bare regionalt');
    expect(h).toContain('data-fokus-filter-av="1"');
    expect(fokusFilterTekst({ rekkevidde: 'nasjonalt' })).toBe('bare nasjonalt');
  });
  it('linja er aldri foldet bort, og nullstilling tar også «hvor langt»', () => {
    expect(FOKUS_ALDRI).toContain('.fokus-filter');
    const i = s.indexOf("[data-fokus-filter-av]"), b = s.slice(i, i + 420);
    expect(b).toContain('nullstillFilter()');
    expect(b).toContain('_rekkevidde = null; _område = null;');
  });
  it('linja settes inn i Fokus fra samme filtertekst som filterlinja', () => {
    expect(s).toContain("const _fokusFilterLinje = fokusFolder('v-auto') ? fokusRetningHtml(_atRetning !== 'alle' ? _retningTekst(_atRetning) : '', esc) + fokusFilterHtml({ tekst: filterTekstFor(alleDirs)");
    expect(s).toContain('const _bodyHtml0 = _ovRkHtml + _fokusFilterLinje + _aktivtValg + _avSteder + (');
  });
});

describe('Filtrene styrer «beste stopp» og kartet følger rekkevidde (v1.218.699)', () => {
  it('beste stopp leser retningene kortet viser', () => {
    expect(s).toContain('avgangerPerStopp(_kortRetninger(nå), _stop.id, nå)');
    expect(s).toContain('listeStoppKandidat(_kortRetninger(nåW), _tavle().id');
  });
  it('rekkevidde og område er med i definisjonen, med samme regel som radene', () => {
    const f = fn('_passerRekkeDir');
    expect(f).toContain('passerRekkevidde(x.rekkevidde, _rekkevidde)');
    expect(f).toContain('iOmrådeValg(x, skala, _område, _mineOmr)');
    expect(f).toContain('radRekkevidde(d.call, here, d.frontText)');
  });
  it('kartet tegnes på nytt når «hvor langt» endres', () => {
    expect(s).toContain("'|rv' + (_rekkevidde || '-') + ':' + (_område || '-')");
    expect(s).toContain("_område = null; _aKey = '';");
  });
});
