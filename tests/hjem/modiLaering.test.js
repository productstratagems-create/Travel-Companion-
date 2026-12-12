// Læring av transportmiddel for strekninger (modi): lagres på vane-oppføringen når en reise startes; gamle oppføringer er uendret; ingenting annet (ingen koordinater utover det som alltid ble lagret).
import { describe, it, expect, beforeEach } from 'vitest';
import { registrerReise, loadSmartHist } from '../../src/api/smart.js';
import { storage } from '../../src/storage.js';
import fs from 'node:fs';

beforeEach(() => { storage.remove('t.smartHist'); });
const reise = (o = {}) => ({ nivå: 'startet', fra: 'Ryen', til: 'Jernbanetorget', ...o });
describe('modi på vane-oppføringen', () => {
  it('en startet reise lagrer transportmidlene i rekkefølge (unike, bare kjente)', () => {
    registrerReise(reise({ modi: ['metro', 'bus', 'metro', 'tull', null] })); expect(loadSmartHist()[0].modi).toEqual(['metro', 'bus']);
  });
  it('nye turer slår sammen unikt uten å miste tidligere kjente', () => {
    registrerReise(reise({ modi: ['metro'] })); registrerReise(reise({ modi: ['bus', 'metro'] })); expect(loadSmartHist().find(e => e.toName === 'Jernbanetorget').modi).toEqual(['metro', 'bus']);
  });
  it('uten modi (som før): ingen modi-felt, oppføringen er som den var', () => { registrerReise(reise()); expect('modi' in loadSmartHist()[0]).toBe(false); });
  it('journey.js sender modi fra begge kallestedene (joinJourney og doBoard)', () => {
    const k = fs.readFileSync('src/journey.js', 'utf8'); expect((k.match(/modi:/g) || []).length).toBeGreaterThanOrEqual(2);
  });
});
