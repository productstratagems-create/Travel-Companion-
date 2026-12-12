// Onboarding-loopen, runde 1 (docs/onboarding-evaluering.md): «første 60 sekunder» som tester. Hver skjerm skal vise en neste handling og ikke lyve om hva appen gjør.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { monterHjem } from '../../src/views/hjem/index.js';
import { MENY_MAKS } from '../../src/ui/nav.js';
import { storage } from '../../src/storage.js';

beforeEach(() => { document.body.innerHTML = '<div id="v-hjem"></div>'; for (const k of ['t.favs', 't.smartHist', 't.plan']) storage.remove(k); });

describe('F1: Hjem uten historikk er ikke en blindvei', () => {
  it('tomtilstanden har én synlig neste handling som fører til å velge en rute, og sier hva som skjer etterpå', () => {
    const velgRute = vi.fn(); const h = monterHjem({ tving: true, handlinger: { velgRute, bruk: vi.fn(), innstillinger: vi.fn(), reise: vi.fn(), visAlt: vi.fn() } }); h.start();
    const tom = document.querySelector('.hj-tom'); expect(tom).toBeTruthy();
    const knapp = tom.querySelector('#hj-velgrute'); expect(knapp, 'neste steg mangler').toBeTruthy(); expect(knapp.textContent).toMatch(/velg (en )?rute/i);
    knapp.click(); expect(velgRute).toHaveBeenCalledTimes(1);
    expect(tom.textContent).toMatch(/dukker opp her|husker/i);   // forklarer hvorfor lista er tom og hva som fyller den
  });
  it('med innhold står ikke tomtilstanden der', () => {
    storage.set('t.smartHist', JSON.stringify([{ key: 'x|4|wd', fromName: 'A', toName: 'B', count: 3, lastUsed: Date.now(), bucket: 4, isWeekend: false }]));
    monterHjem({ tving: true }).start(); expect(document.querySelector('.hj-tom')).toBe(null);
  });
});

describe('F2: mikroteksten om menylinja lyver ikke om antallet', () => {
  it('«opptil N valg» leses fra MENY_MAKS, ikke skrevet inn to steder', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).not.toMatch(/opptil tre valg/);
    expect(html).toMatch(/id="pref-meny-maks"/);
    expect(readFileSync('src/ui/nav.js', 'utf8')).toMatch(/pref-meny-maks/);
    expect(MENY_MAKS).toBe(5);
  });
});
