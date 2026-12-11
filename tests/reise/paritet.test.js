/**
 * PARITETSMATRISEN MÅ HOLDE SEG KOMPLETT (v1.218.456). Hver eksporterte `*Html`-funksjon i src/views/auto.js skal stå i docs/reise/paritet.md med en gyldig status, så «hva mangler i Reise?»
 * aldri blir en gjetning, og så en ny Auto-funksjon ikke kan komme uten at noen har tatt stilling til om Reise trenger den.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const auto = readFileSync('src/views/auto.js', 'utf8');
const doc = readFileSync('docs/reise/paritet.md', 'utf8');
const STATUSER = ['har', 'egen', 'mangler', 'auto-reise', 'vurderes'];
const eksporterte = [...auto.matchAll(/^export (?:async )?function ([A-Za-zæøåÆØÅ_0-9]*Html)\b/gm)].map(m => m[1]);

describe('docs/reise/paritet.md', () => {
  it('hver eksporterte *Html-funksjon i auto.js er nevnt i matrisen', () => {
    expect(eksporterte.length).toBeGreaterThan(20);
    expect(eksporterte.filter(n => !doc.includes('`' + n + '`') && !doc.includes(n))).toEqual([]);
  });
  it('hver rad har en gyldig status (har, egen, mangler, auto-reise eller vurderes)', () => {
    const rader = doc.split('\n').filter(l => /^\|/.test(l) && !/^\|[-| ]+\|$/.test(l) && !/^\| (Funksjon|Status)/.test(l));
    expect(rader.length).toBeGreaterThan(30);
    for (const r of rader) { const celler = r.split('|').map(c => c.trim()).filter((c, i, a) => i > 0 && i < a.length - 0 && c !== ''); const status = celler[1]?.replace(/\*/g, ''); expect(STATUSER, r).toContain(status); }
  });
  it('de to definisjonene av «anbefalt» er dokumentert (og må bli én i trinn 3)', () => {
    expect(doc).toMatch(/\*\*egen\*\*/); expect(doc).toContain('velgAnbefalt'); expect(doc).toContain('tilbudPerModus');
    expect(readFileSync('src/anbefaling.js', 'utf8')).toMatch(/export function velgAnbefalt/);
    expect(readFileSync('src/views/reise/tilbud.js', 'utf8')).toMatch(/export function tilbudPerModus/);
  });
});
