// «Når du åpner appen, vis» er Auto-rute, Auto-kort eller Reisekort (v1.218.419, bestilt).
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { startSkjermLagret, startSkjermPref, saveStartSkjerm, START_SKJERMER, loadAutoMode, loadWeekendMode } from '../src/geo.js';
import { landingChoice } from '../src/firstRun.js';
import { autoStartModus } from '../src/ui/nav.js';
import { storage } from '../src/storage.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });

describe('startskjermen', () => {
  it('REPRODUKSJON: innstillingen tilbyr Auto-rute, Auto-kort og Reisekort (ikke Rute/Auto-reise/Utforsk)', () => {
    const h = readFileSync('index.html', 'utf8');
    const del = h.slice(h.indexOf('id="pref-landing"'), h.indexOf('</div>', h.indexOf('id="pref-landing"')));
    expect([...del.matchAll(/data-val="([^"]+)"/g)].map(m => m[1])).toEqual(['autorute', 'autokort', 'reisekort', 'reise', 'hjem']);
    expect(del).toMatch(/Auto-rute/); expect(del).toMatch(/Auto-kort/); expect(del).toMatch(/Reisekort/);
    expect(del).not.toMatch(/Utforsk|Auto-reise/);
  });
  it('lagret valg; uten valg er lagret null og visningen sier Reisekort', () => {
    expect(START_SKJERMER).toEqual(['autorute', 'autokort', 'reisekort', 'reise', 'hjem']);
    expect(startSkjermLagret()).toBeNull(); expect(startSkjermPref()).toBe('reisekort');
    saveStartSkjerm('autokort'); expect(startSkjermLagret()).toBe('autokort');
    saveStartSkjerm('nonsens'); expect(startSkjermLagret()).toBe('autokort');   // ugyldig ignoreres
  });
  it('det eldre auto-flagget følger valget, og helgemodus slås av', () => {
    saveStartSkjerm('reisekort'); expect(loadAutoMode()).toBe(true); expect(loadWeekendMode()).toBe(false);
    saveStartSkjerm('autorute'); expect(loadAutoMode()).toBe(false);
  });
  it('landingChoice: valget styrer oppstarten, men en reise, delt lenke og pågående Utflukt går foran', () => {
    expect(landingChoice({ startSkjerm: 'autorute', storedRoute: true })).toBe('rute');
    expect(landingChoice({ startSkjerm: 'autokort' })).toBe('auto');
    expect(landingChoice({ startSkjerm: 'reisekort', weekend: true })).toBe('auto');
    expect(landingChoice({ startSkjerm: 'autorute', hasJourney: true })).toBe('journey');
    expect(landingChoice({ startSkjerm: 'autorute', hasDeepLink: true })).toBe('deeplink');
    expect(landingChoice({ startSkjerm: 'autorute', hasUtfluktFortsett: true })).toBe('utflukt');
    expect(landingChoice({ storedRoute: true })).toBe('stored');   // uten valg: som før
  });
  it('autoStartModus følger valget for Auto-kort og Reisekort', () => {
    storage.set('t.menyValg', JSON.stringify(['v-autorute']));
    saveStartSkjerm('autokort'); expect(autoStartModus()).toBe('autokort');
    saveStartSkjerm('reisekort'); expect(autoStartModus()).toBe('reisekort');
  });
  it('main.js slår på Auto-rute ved oppstart når valget er Auto-rute', () => {
    expect(readFileSync('src/main.js', 'utf8')).toMatch(/startSkjermLagret\(\) === 'autorute' && window\._settRuteKort/);
  });
  it('t.startSkjerm er i ALL_KEYS', () => {
    expect(readFileSync('src/storage.js', 'utf8')).toMatch(/'t\.startSkjerm'/);
  });
});
