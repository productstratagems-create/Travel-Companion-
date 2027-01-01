// v1.218.830 — samme ord for avstigning og mål på begge kart.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { avLappTekst, målLappTekst } from '../src/ui/kartSymbol.js';
import { _påLappHtml } from '../src/views/selected.js';

describe('kartSymbol', () => {
  it('avLappTekst', () => {
    expect(avLappTekst('Jernbanetorget')).toBe('av her · Jernbanetorget');
    expect(avLappTekst('Jernbanetorget', { plattform: '3' })).toBe('av her · Jernbanetorget · plattform 3');
    expect(avLappTekst('')).toBe('av her'); expect(avLappTekst(null)).toBe('av her');
  });
  it('målLappTekst: navn eller null, aldri oppdiktet', () => {
    expect(målLappTekst('Oslo S')).toBe('Oslo S'); expect(målLappTekst('  ')).toBeNull(); expect(målLappTekst(undefined)).toBeNull();
  });
});
describe('begge kart bruker den', () => {
  const sel = readFileSync('src/views/selected.js', 'utf8'), auto = readFileSync('src/views/auto.js', 'utf8');
  it('kilde', () => {
    expect(sel).toContain('avLappTekst(stedNavn, {})'); expect(sel).toContain('målLappTekst(målNavn(dir.to)) || MÅL_ORD');
    expect(auto).toContain('avLappTekst(slutt.name)');
    expect(sel).not.toContain("'Destinasjon'");
  });
  it('Tavla: målnålen har samme reserve, og ingen kartfil gjetter «Destinasjon»', () => {
    const b = readFileSync('src/views/board.js', 'utf8');
    expect(b).toContain('.bindTooltip(målLappTekst(målNavn(dir.to)) || MÅL_ORD,');
    expect(b).not.toContain("'Destinasjon'");
  });
  it('REPRODUKSJON: AV-lappen i avgangsdetaljer sier «av her · Navn», plattformen i kortformen', () => {
    const h = _påLappHtml({ kind: 'av', tekst: 'Jernbanetorget · plattform 3' }, '');
    expect(h).toContain('<b>av her</b> · Jernbanetorget'); expect(h).toContain('<span class="lapp-lang"> · plattform 3</span>');
    expect(h).not.toContain('<b>av</b>');
  });
});
