import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const auto = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/fokus.css', 'utf8');
describe('tomlista motsier seg ikke selv (v1.218.704)', () => {
  it('tom liste for «mot sentrum» viser ikke avstigningslinja («Går av ved … framme»)', () => {
    expect(auto).toContain("merknad + (_atRetning === 'mot' ? '' : hjemMerk) + '<div class=\"dest-prev-empty\">'");
  });
  it('lista MED avganger viser den som før', () => { expect(auto).toContain('merknad + hjemMerk'); });
  it('én «Vis alle» i tomtilstanden: linja «Viser bare» har den, tomlista ikke', () => {
    const i = auto.indexOf("'ingen avganger ' + _retningTekst(_atRetning) + ' herfra nå");
    expect(auto.slice(i, i + 200)).not.toContain('data-nullstill-valg');
  });
  it('linja bryter pent på smal skjerm', () => { expect(css).toMatch(/\.at-aktivt-valg\{[^}]*flex-wrap:wrap/); });
});
