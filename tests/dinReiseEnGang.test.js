// Reisen du følger står ÉN gang i kortet (v1.218.420): før avgang i raden (merket «din reise»), underveis i stripa; «din reise»-linja er borte i kortformen.
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../src/ui/linjemerke.js', () => ({ linjemerke: () => '<span class="lm">3</span>' }));
vi.mock('../src/ui/confirm.js', () => ({ confirmTap: (el, t, fn) => fn() }));
vi.mock('../src/ankomst.js', () => ({ ankomstMs: () => Date.UTC(2026, 11, 8, 21, 28) }));
vi.mock('../src/ui/fmt.js', async () => ({ ...(await vi.importActual('../src/ui/fmt.js')), clk: () => '22:28' }));
vi.mock('../src/state.js', () => ({ state: { jny: { lineCode: '3', dest: 'Jernbanetorget', frontText: 'Kolsås', arrival: { clk: '22:28' }, legs: [] } } }));

import { tavleRadHtml } from '../src/ui/tavleRad.js';
import { updateOnboardChip, settKortStripeSkjult } from '../src/ui/chip.js';

const rad = o => ({ d: { lines: [{ id: 'RUT:3', code: '3' }], frontText: 'Kolsås' }, ms: 1000, call: { quay: { publicCode: '1' } }, rekker: true, innstilt: false, gåOm: 2, ...o });

describe('raden til reisen du følger', () => {
  it('REPRODUKSJON: markeres «din reise» (feilet før)', () => {
    const h = tavleRadHtml(rad({ dinReise: true }), 0, 0);
    expect(h).toMatch(/class="at-rad[^"]*\bat-din\b/);
    expect(h).toMatch(/at-merk-din">din reise</);
  });
  it('andre rader er uendret', () => {
    expect(tavleRadHtml(rad({}), 0, 0)).not.toMatch(/at-din|din reise/);
  });
});

describe('stripa i kortet', () => {
  beforeEach(() => { document.body.innerHTML = '<div id="onboard-chip"></div><div id="rk-chip" style="display:none"></div>'; settKortStripeSkjult(false); });
  it('skjules når reisen står i raden (før avgang), vises ellers', () => {
    updateOnboardChip();
    expect(document.getElementById('rk-chip').style.display).toBe('flex');
    settKortStripeSkjult(true);
    expect(document.getElementById('rk-chip').style.display).toBe('none');
    updateOnboardChip();                                                                 // en ny tegning husker valget
    expect(document.getElementById('rk-chip').style.display).toBe('none');
    expect(document.getElementById('onboard-chip').style.display).toBe('flex');        // stripa over menyen er uendret
    settKortStripeSkjult(false);
    expect(document.getElementById('rk-chip').style.display).toBe('flex');
  });
});

describe('auto.js: én plass per fase', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('«din reise»-linja tegnes ikke i kortformen når en reise er valgt', () => {
    expect(a).toMatch(/if \(_reisekort && h\.styrke === 'reise'\) return '';/);
  });
  it('raden til reisen merkes bare i kortformen, med sammeTur på tur-id', () => {
    expect(a).toMatch(/x\.dinReise = !!\(_reisekort && jid && sammeTur\(/);
    expect(a).toMatch(/settKortStripeSkjult\(/);
  });
});
