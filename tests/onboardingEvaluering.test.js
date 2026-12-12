// Bindingen mellom docs/onboarding-evaluering.md og koden: ny skjerm uten rad i inventaret = rød test (som docs/reise/paritet.md).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MENY_SKJERMER } from '../src/ui/nav.js';

const doc = readFileSync('docs/onboarding-evaluering.md', 'utf8');
const inventar = doc.split('## Funksjonsinventar')[1]?.split('\n## ')[0] || '';
const html = readFileSync('index.html', 'utf8');

describe('onboarding-evaluering: inventaret dekker alle skjermer', () => {
  it('har et inventar', () => expect(inventar.length).toBeGreaterThan(200));
  const visninger = [...new Set([...html.matchAll(/id="(v-[a-z-]+)"/g)].map(m => m[1]))];
  it('hver v-visning i index.html har en rad', () => { for (const v of visninger) expect(inventar, v).toContain('`' + v + '`'); });
  it('hver menyskjerm har en rad', () => { for (const v of MENY_SKJERMER) expect(inventar, v).toContain('`' + v + '`'); });
  it('hver rad har dom på tre ledd (finner · forstår · verdi)', () => {
    const rader = inventar.split('\n').filter(l => /^\| `v-/.test(l));
    expect(rader.length).toBeGreaterThan(8);
    for (const r of rader) expect(r.split('|').filter(x => x.trim()).length, r).toBeGreaterThanOrEqual(7);
  });
});

// PORTEN (v1.218.484): loopen går parallelt med utvikling. Den kan ikke hoppes over uten at en test ser det.
const FRA_SEKSJON = 63;
const seksjoner = txt => [...txt.split(/\n(?=## \d+\. )/)].map(b => ({ n: Number((b.match(/^## (\d+)\./) || [])[1]), b })).filter(x => Number.isFinite(x.n));
export const mangler = (txt, fra = FRA_SEKSJON) => seksjoner(txt).filter(x => x.n >= fra && !/^Onboarding:/m.test(x.b)).map(x => x.n);
export const loggSover = (doc, versjon, maksBak = 10) => {
  const rader = [...doc.split('## Iterasjonslogg')[1].matchAll(/^\| \d+ \| 1\.218\.(\d+) \|/gm)].map(m => Number(m[1]));
  return !rader.length || Number(String(versjon).split('.')[2]) - Math.max(...rader) > maksBak;
};
describe('porten: onboarding-loopen kan ikke hoppes over', () => {
  const bruker = readFileSync('docs/brukertilstand.md', 'utf8');
  it('hver statusseksjon fra § 63 har en «Onboarding:»-linje', () => { expect(mangler(bruker)).toEqual([]); });
  it('porten slår til: en seksjon uten linja mangler, med linja er ok (før-bildet)', () => {
    expect(mangler('## 63. Status\ntekst\n\n## 64. Status\ntekst\nOnboarding: ingen brukerflate\n')).toEqual([63]);
    expect(mangler('## 62. Status\ntekst\n')).toEqual([]);   // eldre seksjoner er unntatt
  });
  it('iterasjonsloggen er fersk (høyst 10 versjoner bak package.json) og sovner ikke', () => {
    const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
    expect(loggSover(doc, v)).toBe(false);
    expect(loggSover('## Iterasjonslogg\n| 1 | 1.218.400 | x |', '1.218.483')).toBe(true);
  });
  it('regelen står i AGENTS.md og skillen finnes', () => {
    expect(readFileSync('AGENTS.md', 'utf8')).toMatch(/Onboarding-loopen går parallelt/);
    expect(readFileSync('.claude/skills/onboarding-sjekk/SKILL.md', 'utf8')).toMatch(/Tre spørsmål/);
    expect(readFileSync('.github/pull_request_template.md', 'utf8')).toMatch(/Onboarding:/);
  });
});
