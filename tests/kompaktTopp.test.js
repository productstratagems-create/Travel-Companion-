import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bestFor } from '../src/views/auto.js';

const css = readFileSync('src/style/settings.css', 'utf8'), src = readFileSync('src/views/auto.js', 'utf8');
describe('Reisekort: kompakt overskrift (v1.218.583)', () => {
  it('«REISEKORT»-tittelen er skjult i kortformen, navnet er mindre og luftene strammet inn', () => {
    expect(css).toMatch(/#v-auto\.reisekort \.auto-tittel\{display:none\}/);
    expect(css).toMatch(/#v-auto\.reisekort \.auto-stop-label\{font-size:clamp\(1\.5rem,6\.2vw,1\.95rem\)\}/);
    expect(css).toMatch(/#v-auto\.reisekort \.auto-stop-under\{margin:-\.3rem 0 \.35rem\}/);
  });
  it('etiketten sier ikke retningen i kortformen (den står i filterlinja), men gjør det ellers', () => {
    expect(src).toMatch(/function beste_for\(m\) \{ return bestFor\(m, _autoTavle && !_reisekort \? _atRetning : 'alle', _retningTekst\(_atRetning\)\); \}/);
    expect(bestFor('beste stopp herfra', 'mot', 'mot Oslo sentrum')).toBe('beste stopp mot Oslo sentrum');   // Auto-tavle (ikke kort): som før
    expect(bestFor('beste stopp herfra', 'alle', 'alle')).toBe('beste stopp herfra');
  });
});
