// v1.218.829 — «ditt vanlige mål · går du av et annet sted? ▾» brøt med pilen alene på linje to.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { _hvorAvHtml } from '../src/views/selected.js';

const dir = (extra) => ({ key: 'auto-tavle', to: 'Jernbanetorget', ...extra });
describe('_hvorAvHtml', () => {
  it('REPRODUKSJON: vanlig mål → egen lead-linje, og hovedteksten med pilen i ETT element', () => {
    const h = _hvorAvHtml({}, dir({ _målKjent: true }));
    expect(h).toContain('<span class="sv-lead">ditt vanlige mål</span>');
    expect(h).toContain('<span class="sv-hoved">går du av et annet sted? ▾</span>');
    expect(h).not.toContain('ditt vanlige mål ·');
  });
  it('uten vanlig mål: ingen lead, som før', () => {
    const h = _hvorAvHtml({}, dir({}));
    expect(h).not.toContain('sv-lead'); expect(h).toContain('<span class="sv-hoved">går du av et annet sted? ▾</span>');
  });
  it('uten mål: «hvor går du av?» uendret', () => { expect(_hvorAvHtml({}, { key: 'auto-tavle' })).toContain('hvor går du av? ▾'); });
});
describe('CSS', () => {
  const css = readFileSync('src/style/board.css', 'utf8');
  it('hovedteksten brytes ikke, leaden er dempet', () => {
    expect(css).toContain('.sv-hoved{white-space:nowrap}');
    expect(css).toMatch(/\.sv-lead\{font-size:11px;color:var\(--text-muted\)/);
    expect(css).toMatch(/\.sv-bytt\{display:inline-flex;flex-direction:column/);
  });
});
