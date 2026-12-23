import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ikkeKort, ikkeTekst } from '../src/ui/tavleRad.js';

const css = readFileSync('src/style/settings.css', 'utf8'), src = readFileSync('src/views/auto.js', 'utf8');
describe('Reisekort: én filterrad med chips (v1.218.584)', () => {
  it('kort form av «ikke rekker» har samme tall som den lange', () => {
    const x = (innstilt) => ({ innstilt });
    expect(ikkeKort([x(false)])).toBe('1 ikke rekker'); expect(ikkeKort([x(false), x(false), x(true)])).toBe('2 ikke rekker · 1 innstilt'); expect(ikkeKort([x(true)])).toBe('1 innstilt'); expect(ikkeKort([])).toBe('');
    expect(ikkeTekst([x(false)])).toBe('1 avgang du ikke rekker');   // den lange står uendret (tooltip, Auto-tavle)
  });
  it('CSS (v1.218.585): én rad uten bryting, panel som flyter over, åpen/aktiv-tilstander', () => {
    expect(css).toMatch(/\.rk-chiprad\{display:flex;flex-wrap:nowrap;/);
    expect(css).toMatch(/\.rk-panel\{position:absolute;left:0;right:0;top:100%;z-index:30;/);
    expect(css).toMatch(/\.rk-fchip\.aktiv\{/); expect(css).toMatch(/\.rk-fchip\.åpen\{/);
  });
  it('kilde: Reisekort bruker kort form og beholder den lange som tooltip; Auto-tavle uendret', () => {
    expect(src).toMatch(/<summary title="' \+ esc\(ikkeTekst\(del\.ikke\)\) \+ '">' \+ esc\(_reisekort \? ikkeKort\(del\.ikke\) : ikkeTekst\(del\.ikke\)\)/);
  });
});

import { filterRadHtml, filterPanelHtml, ikkeRadHtml, filterDelKortHtml, veksleFilterPanel, FILTER_PANELER } from '../src/ui/filterRad.js';
describe('filterRad.js: chip-rad, panel og «ikke rekker»-rad (v1.218.585)', () => {
  const chips = [{ id: 'retning', ikon: '⇄', kort: 'mot sentrum', aktiv: true }, { id: 'transport', ikon: '⛭', kort: 'uten buss', aktiv: true, antall: 2 }, { id: 'steder', ikon: '🏪', kort: 'steder' }];
  it('én rad med chips: aktiv/åpen/antall/aria; ukjent id og tom liste tegnes ikke', () => {
    const h = filterRadHtml({ chips, åpen: 'transport' });
    expect(h).toContain('class="rk-chiprad"'); expect((h.match(/<button/g) || []).length).toBe(3);
    expect(h).toMatch(/class="rk-fchip aktiv" data-filterpanel="retning" aria-expanded="false"/);
    expect(h).toMatch(/class="rk-fchip aktiv åpen" data-filterpanel="transport" aria-expanded="true"/);
    expect(h).toContain('<span class="rk-fchip-antall">2</span>'); expect(h).toContain('▴');   // åpen chip: ▴
    expect(filterRadHtml({ chips: [{ id: 'ukjent', kort: 'x' }] })).toBe(''); expect(filterRadHtml({})).toBe('');
  });
  it('ett panel om gangen', () => {
    expect(veksleFilterPanel(null, 'retning')).toBe('retning'); expect(veksleFilterPanel('retning', 'transport')).toBe('transport'); expect(veksleFilterPanel('transport', 'transport')).toBeNull(); expect(veksleFilterPanel('x', 'ukjent')).toBeNull();
    expect(FILTER_PANELER).toEqual(['retning', 'transport', 'steder']);
  });
  it('panelet: overskrift og «Ferdig»; tomt innhold gir ingenting; venstre/høyre settes', () => {
    const p = filterPanelHtml({ id: 'retning', tittel: 'Retning', innhold: '<b>x</b>', hånd: 'venstre' });
    expect(p).toContain('data-filterpanel-lukk="1"'); expect(p).toContain('✕'); expect(p).not.toContain('Ferdig'); expect(p).toContain('data-hand="venstre"'); expect(p).toContain('<b>x</b>');
    expect(filterPanelHtml({ id: 'retning', innhold: '' })).toBe(''); expect(filterPanelHtml({ id: 'retning', innhold: 'x', hånd: 'noe' })).toContain('data-hand="høyre"');
  });
  it('«ikke rekker»: seksjonsrad uten pille; én pil (▸ lukket, ▾ åpen); hånd styrer siden', () => {
    const l = ikkeRadHtml({ kort: '2 ikke rekker', full: '2 avganger du ikke rekker', åpen: false, hånd: 'høyre' }), å = ikkeRadHtml({ kort: '2 ikke rekker', åpen: true, innhold: '<div>rader</div>', hånd: 'venstre' });
    expect(l).toContain('▸'); expect(l).not.toContain('▾'); expect(l).toContain('data-hand="høyre"'); expect(l).toContain('title="2 avganger du ikke rekker"'); expect(l).not.toContain('rk-ikke-liste');
    expect(å).toContain('▾'); expect(å).toContain('rk-ikke-liste'); expect(å).toContain('<div>rader</div>'); expect(å).toContain('data-hand="venstre"');
    expect(ikkeRadHtml({ kort: '' })).toBe('');
  });
  it('filterDelKortHtml: panelet står i filterraden (flyter over) og bare når åpent; hånd på roten', () => {
    const a = filterDelKortHtml({ chips, åpen: null, panel: { id: 'retning', tittel: 'R', innhold: 'x' }, hånd: 'venstre' }), b = filterDelKortHtml({ chips, åpen: 'retning', panel: { id: 'retning', tittel: 'R', innhold: 'x' } });
    expect(a).not.toContain('class="rk-panel"'); expect(a).toContain('data-hand="venstre"');
    expect(b).toMatch(/<div class="rk-filterrad"><div class="rk-chiprad"[\s\S]*<\/div><section class="rk-panel"/); expect(b).toContain('data-hand="høyre"');
  });
  it('CSS: tommelsiden følger hånden (chip-rad, «ikke rekker»-tittel, panelets Ferdig), ingen pille rundt åpen seksjon', () => {
    expect(css).toMatch(/\.rk-filterdel\[data-hand="høyre"\] \.rk-chiprad > :first-child\{margin-left:auto\}/);
    expect(css).toMatch(/\.rk-filterdel\[data-hand="venstre"\] \.rk-chiprad > :last-child\{margin-right:auto\}/);
    expect(css).toMatch(/\.rk-ikke\[data-hand="høyre"\] \.rk-ikke-tittel\{justify-content:flex-end/);
    expect(css).toMatch(/\.rk-ikke\[data-hand="venstre"\] \.rk-ikke-tittel\{justify-content:flex-end;flex-direction:row-reverse\}/);
    expect(css).toMatch(/\.rk-panel\[data-hand="venstre"\] \.rk-panel-topp\{flex-direction:row-reverse\}/);
    expect(css).not.toMatch(/\.rk-ikke\{[^}]*border-radius:999px/);
  });
  it('kilde: auto.js binder chip/lukk/ikke-veksle og lukker på trykk utenfor og Esc', () => {
    expect(src).toMatch(/_filterPanel = veksleFilterPanel\(_filterPanel, b\.dataset\.filterpanel\)/);
    expect(src).toMatch(/\[data-filterpanel-lukk\]/); expect(src).toMatch(/_atIkkeÅpen = !_atIkkeÅpen/);
    expect(src).toMatch(/!innenforFilter\(e\.target\)\) \{ _filterPanel = null/);   // v1.218.671: også ikonene og panelet expect(src).toMatch(/e\.key === 'Escape'/);
  });
});
