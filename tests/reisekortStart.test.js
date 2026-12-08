// Reisekort er startskjermen (v1.218.406): står den i menyen, åpner appen der — foran lagret rute, helgemodus og «sist brukte».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { landingChoice } from '../src/firstRun.js';

describe('landingChoice med Reisekort i menyen', () => {
  const med = o => landingChoice({ reisekortStart: true, ...o });
  it('REPRODUKSJON (uten flagget): en lagret rute, helgemodus og gammelt mål sendte appen til Rute/Utforsk', () => {
    expect(landingChoice({ storedRoute: true })).toBe('stored');
    expect(landingChoice({ weekend: true })).toBe('leisure');
    expect(landingChoice({ savedDest: 'X' })).toBe('legacy');
  });
  it('med flagget: auto (Reisekort) foran lagret rute, helg og gammelt mål', () => {
    expect(med({ storedRoute: true })).toBe('auto'); expect(med({ weekend: true })).toBe('auto'); expect(med({ savedDest: 'X' })).toBe('auto');
    expect(med({ autoPref: 'on', storedRoute: true })).toBe('auto'); expect(med({})).toBe('auto');
  });
  it('men en reise som pågår, en delt lenke og en åpen Utflukt går fortsatt foran', () => {
    expect(med({ hasJourney: true })).toBe('journey'); expect(med({ hasDeepLink: true })).toBe('deeplink'); expect(med({ hasUtfluktFortsett: true })).toBe('utflukt');
  });
  it('og et UTTRYKKELIG «auto-reise av» (Rute) vinner: valget ditt overstyres ikke', () => {
    expect(med({ autoPref: 'off', storedRoute: true })).toBe('stored'); expect(med({ autoPref: 'off' })).toBe('rute');
  });
  it('uten Reisekort i menyen er alt som før', () => {
    expect(landingChoice({ reisekortStart: false, storedRoute: true })).toBe('stored');
  });
  it('main.js sender menyen til landingChoice', () => {
    expect(readFileSync('src/main.js', 'utf8')).toMatch(/reisekortStart: reisekortIMeny\(\),/);
  });
});
