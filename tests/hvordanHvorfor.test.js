import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { filterIkonerHtml } from '../src/ui/filterRad.js';
const auto = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');
const t = { full: 'Hvordan: transportmidler og linjer', aktiv: false }, st = { full: 'Hvorfor: steder ved stoppet', aktiv: true };

describe('«Hvordan» og «hvorfor» som to knapper (v1.218.702)', () => {
  it('tre knapper: retning, hvordan (buss-SVG), hvorfor (kopp-SVG) — ikke tannhjulet', () => {
    const h = filterIkonerHtml({ retning: { kort: 'alle', aktiv: false }, transport: t, steder: st });
    expect(h).toContain('data-filterpanel="retning"'); expect(h).toContain('data-filterpanel="transport"'); expect(h).toContain('data-filterpanel="steder"');
    expect(h).toContain('uf-ikon--buss'); expect(h).toContain('uf-ikon--kopp'); expect(h).not.toContain('⛭');
    expect(h).toMatch(/fi-knapp fi-steder aktiv"/); expect(h).toMatch(/fi-knapp fi-transport"/);
    expect(h).toContain('aria-label="Hvordan: transportmidler og linjer"'); expect(h).toContain('aria-label="Hvorfor: steder ved stoppet"');
  });
  it('steder er valgfri (slått av i Innstillinger): da bare retning + hvordan', () => {
    const h = filterIkonerHtml({ retning: { kort: 'alle' }, transport: t });
    expect(h).not.toContain('fi-steder');
  });
  it('åpen markerer riktig knapp', () => {
    expect(filterIkonerHtml({ transport: t, steder: st, åpen: 'steder' })).toMatch(/fi-steder aktiv åpen" data-filterpanel="steder" aria-expanded="true"/);
  });
  it('auto.js: egne paneler — transport uten steder, steder uten transport; ingen sammenslåing', () => {
    expect(auto).not.toContain("_filterPanel === 'steder' ? 'transport' : _filterPanel");
    expect(auto).toContain("tittel: 'Hvordan: transport'");
    expect(auto).toContain("tittel: 'Hvorfor: steder på turen'");   // v1.218.736 (bevisst endret)
    expect(auto).toContain('const _transportInnhold = _transportDel ||');
    expect(auto).not.toMatch(/_transportInnhold = [^\n]*_stederSeksjon/);
  });
  it('hvorfor-knappen vises bare når steder ved stoppet er slått på', () => { expect(auto).toContain('steder: _stSynlig ? { full:'); });
  it('CSS: ikonene har størrelse', () => { expect(css).toContain('.fi-knapp svg{'); });
});
