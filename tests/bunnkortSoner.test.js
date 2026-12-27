// v1.218.737 — Bunnkortets topp: Fra · Reisen · Fokus, i reisens rekkefølge.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fraSoneMerke } from '../src/views/auto.js';
import { filterIkonerHtml } from '../src/ui/filterRad.js';

const html = readFileSync('index.html', 'utf8');
const pos = id => html.indexOf('id="' + id + '"');

describe('DOM-rekkefølge: Fra → Reisen → filterlinja (v1.218.737)', () => {
  it('der du står (auto-where) → hvor du står/har valgt (auto-her) → reisen (auto-ikoner) → ikke rekker (auto-fast)', () => {
    expect(pos('auto-where')).toBeGreaterThan(0);
    expect(pos('auto-her')).toBeGreaterThan(pos('auto-where'));
    expect(pos('auto-ikoner')).toBeGreaterThan(pos('auto-her'));
    expect(pos('auto-fast')).toBeGreaterThan(pos('auto-ikoner'));
  });
  it('retning/transport/steder ligger ikke lenger i den flytende toppraden (før auto-where)', () => {
    expect(pos('auto-ikoner')).toBeGreaterThan(pos('auto-where'));
  });
  it('reisekort.js tar auto-her og auto-ikoner med i den faste toppen', () => {
    const k = readFileSync('src/ui/reisekort.js', 'utf8');
    expect(k).toMatch(/n\.id === 'auto-her' \|\| n\.id === 'auto-ikoner'/);
  });
  it('Fokus er en egen knapp med ord, utenfor filterraden, bundet til samme bryter', () => {
    expect(html).toMatch(/id="auto-fokus"[^>]*>Fokus</);
    expect(pos('auto-fokus')).toBeLessThan(pos('auto-where'));
    const f = readFileSync('src/fokus.js', 'utf8');
    expect(f).toMatch(/getElementById\('auto-fokus'\)/);
    expect(f).toMatch(/kortKnapp\.addEventListener\('click', \(\) => settFokus\(!fokusPå\(\), doc\)\)/);
  });
});

describe('FRA-merket', () => {
  it('standardmerkelappen blir «fra»; tilstandsordene står', () => {
    expect(fraSoneMerke('beste stopp herfra')).toBe('fra');
    expect(fraSoneMerke('du er ved')).toBe('du er ved');
    expect(fraSoneMerke('nærmeste stopp')).toBe('nærmeste stopp');
    expect(fraSoneMerke('neste stopp på 74')).toBe('neste stopp på 74');
  });
  it('kortformen bruker det, andre former ikke', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const merkelappVist = _reisekort \? fraSoneMerke\(merkelapp\) : merkelapp;/);
  });
});

describe('«Vis alle» står i Reisen-raden, ikke som egen linje i lista', () => {
  it('filterIkonerHtml: Vis alle bare når et filter er aktivt', () => {
    const r = { kort: 'mot Oslo sentrum', full: 'Retning', aktiv: true };
    expect(filterIkonerHtml({ retning: r, visAlle: true })).toContain('data-nullstill-valg="1">Vis alle<');
    expect(filterIkonerHtml({ retning: r, visAlle: false })).not.toContain('Vis alle');
  });
  it('«Viser bare»-linja tegnes ikke i kortformen', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const _aktivtValg = _reisekort \? '' : aktivtValgHtml\(/);
  });
});
