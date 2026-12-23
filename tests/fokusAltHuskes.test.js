/** «Vis alt» huskes per visning mellom visningsskifte og omstart; Fokus av/på nullstiller (v1.218.662). */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const store = {};
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const { initFokus, settFokus, fokusVisning, veksleAlt, altValgt, FOKUS_ALT_KEY } = await import('../src/fokus.js');

const alt = () => document.documentElement.getAttribute('data-fokus-alt');
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  document.documentElement.removeAttribute('data-fokus-alt');
  document.body.innerHTML = '<button id="fokus-btn"></button>'; initFokus(document); settFokus(true, document);
});

describe('vis alt huskes', () => {
  it('overlever visningsskifte', () => {
    fokusVisning('v-auto'); veksleAlt(document); expect(alt()).toBe('v-auto');
    fokusVisning('v-track'); expect(alt()).toBe(null);
    fokusVisning('v-auto'); expect(alt()).toBe('v-auto');
  });
  it('overlever omstart (samme lagring, ny økt)', () => {
    fokusVisning('v-auto'); veksleAlt(document);
    document.documentElement.removeAttribute('data-fokus-alt');   // ny sidelasting
    initFokus(document); fokusVisning('v-auto'); expect(alt()).toBe('v-auto');
  });
  it('«skjul igjen» huskes også, og en visning uten fold-sett får aldri attributtet', () => {
    fokusVisning('v-auto'); veksleAlt(document); veksleAlt(document); expect(alt()).toBe(null);
    fokusVisning('v-track'); fokusVisning('v-auto'); expect(alt()).toBe(null);
    store[FOKUS_ALT_KEY] = JSON.stringify(['v-pakker']); fokusVisning('v-pakker'); expect(alt()).toBe(null);
  });
  it('flere visninger huskes hver for seg', () => {
    fokusVisning('v-auto'); veksleAlt(document); fokusVisning('v-track'); veksleAlt(document);
    expect(altValgt().sort()).toEqual(['v-auto', 'v-track']);
    fokusVisning('v-auto'); expect(alt()).toBe('v-auto');
  });
  it('Fokus av/på nullstiller valget', () => {
    fokusVisning('v-auto'); veksleAlt(document); settFokus(false, document); settFokus(true, document);
    expect(altValgt()).toEqual([]); fokusVisning('v-auto'); expect(alt()).toBe(null);
  });
  it('ødelagt lagring gir tom liste, ikke feil', () => {
    store[FOKUS_ALT_KEY] = '{not json'; expect(altValgt()).toEqual([]); fokusVisning('v-auto'); expect(alt()).toBe(null);
  });
  it('nøkkelen står i storage.js ALL_KEYS', () => { expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.fokusAlt'"); });
});
