// Reisekort iterasjon 6 (v1.218.547): gangtiden står ÉN gang — i anbefalt-kortet — når kortet gjelder samme stopp som overskriften.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gangStårIKortet } from '../src/anbefaling.js';
import { stopHeadHtml } from '../src/views/auto.js';

const stopp = { id: 'S1', name: 'Mortensrud', lat: 59.83, lon: 10.84, distM: 600 };
const base = { walkMins: 9, walkDist: 600 };
describe('gangStårIKortet', () => {
  it('bare når anbefalt stopp = overskriftens stopp', () => {
    expect(gangStårIKortet({ anbefaltStoppId: 'S1', hodeStoppId: 'S1' })).toBe(true);
    expect(gangStårIKortet({ anbefaltStoppId: 'S2', hodeStoppId: 'S1' })).toBe(false);
    expect(gangStårIKortet({ anbefaltStoppId: null, hodeStoppId: 'S1' })).toBe(false);
    expect(gangStårIKortet()).toBe(false);
  });
});
describe('topplinja', () => {
  it('uten gangtall når den står i kortet; med tall ellers', () => {
    expect(stopHeadHtml(stopp, 0, false, { ...base, gangIKortet: true })).not.toMatch(/min å gå/);
    expect(stopHeadHtml(stopp, 0, false, { ...base, gangIKortet: false })).toMatch(/9 min å gå/);
    expect(stopHeadHtml(stopp, 0, false, base)).toMatch(/9 min å gå/);
  });
  it('auto.js leser den ene definisjonen med kortets anbefaling', () => {
    const k = readFileSync('src/views/auto.js', 'utf8');
    expect(k).toMatch(/gangIKortet: _reisekort && gangStårIKortet\(\{ anbefaltStoppId: _anbKart && _anbKart\.stoppId/);
  });
});
