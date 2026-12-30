// «Underveis»-stripa skal også stå i Reisekort-kortet, rett under tittelen (v1.218.410).
// Rapportert: Auto-rute viser «3 # underveis · til jernbanetorget ANK 09:04 ×», Reisekort viser ingenting.
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'fs';

vi.mock('../src/ui/linjemerke.js', () => ({ linjemerke: () => '<span class="lm">3</span>' }));
vi.mock('../src/ui/confirm.js', () => ({ confirmTap: (el, t, fn) => fn() }));
vi.mock('../src/ankomst.js', () => ({ ankomstMs: () => Date.UTC(2026, 11, 8, 8, 4) }));
vi.mock('../src/ui/fmt.js', () => ({ clk: () => '09:04', clkDay: () => '09:04' }));   // v1.218.780: stripa bruker clkDay (dag når ikke i dag)
const jny = { lineCode: '3', dest: 'Jernbanetorget', frontText: 'Kolsås', arrival: { clk: '09:04' }, legs: [] };
vi.mock('../src/state.js', () => ({ state: { jny: null } }));

import { state } from '../src/state.js';
import { updateOnboardChip } from '../src/ui/chip.js';

describe('stripa i kortet', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="onboard-chip"></div><div id="v-auto"><div id="auto-topp"><div class="auto-tittel"></div><div id="rk-chip" style="display:none"></div></div></div>';
    state.jny = jny;
  });
  it('v1.218.777: kortstripa #rk-chip fylles ikke lenger — stripa står ÉN gang, nederst (#onboard-chip), også i Reisekort/Auto', () => {
    updateOnboardChip();
    const k = document.getElementById('rk-chip'), n = document.getElementById('onboard-chip');
    expect(k.style.display).toBe('none'); expect(k.innerHTML).toBe('');
    expect(n.style.display).toBe('flex');
    expect(n.textContent).toContain('underveis · til jernbanetorget'); expect(n.textContent).toContain('ank 09:04');
    expect(n.querySelector('.chip-end')).not.toBeNull();
  });
  it('uten reise er den skjult', () => {
    updateOnboardChip(); state.jny = null; updateOnboardChip();
    expect(document.getElementById('rk-chip').style.display).toBe('none');
  });
  it('Auto-rute-stripa er uendret', () => {
    updateOnboardChip();
    expect(document.getElementById('onboard-chip').textContent).toContain('underveis · til jernbanetorget');
  });
  it('index.html: #rk-chip står rett etter tittelen, og skjules utenfor kortformen', () => {
    const h = readFileSync('index.html', 'utf8');
    expect(h).toMatch(/class="auto-tittel">[\s\S]{0,120}<\/div>\s*(<!--[\s\S]*?-->\s*)?<div id="rk-chip"/);
    expect(readFileSync('src/style/settings.css', 'utf8')).toMatch(/#rk-chip\{display:none!important\}/);
  });
});
