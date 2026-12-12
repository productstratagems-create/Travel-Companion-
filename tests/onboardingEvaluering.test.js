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
