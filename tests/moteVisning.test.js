/** v1.218.760: møteplanleggerens visning, bryteren og arkitekturgrensen. FIKTIVE data. Av = ingenting nytt i appen. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { moteResultatHtml, delingsTekst, deltakerLinje, moteForsøk, settMoteForsøk, initMote, MOTE_KEY } from '../src/mote/visning.js';
import { planlegg } from '../src/mote/motor.js';
import { STATUS } from '../src/mote/modell.js';
import { storage } from '../src/storage.js';
import { importerI } from './arkitektur.test.js';
import { reise, T0 } from './moteFikstur.js';
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); document.body.innerHTML = ''; storage.remove(MOTE_KEY); });
afterEach(() => vi.useRealTimers());
const D = [{ navn: 'Kari', fra: { lat: 59.9, lon: 10.7 } }, { navn: 'Ola', fra: { lat: 59.95, lon: 10.8 } }];
const K = [{ id: 'a', navn: 'Jernbanetorget', pos: { lat: 59.91, lon: 10.75 } }, { id: 'b', navn: 'Nationaltheatret', pos: { lat: 59.914, lon: 10.734 } }];
describe('resultatet vises med komponenter og grunn', () => {
  it('rader per person, grunn, «vet ikke» for det som ikke er svart, antall søk', async () => {
    const res = await planlegg({ deltakere: D, kandidater: K, klarMs: T0, reiser: async (f, t) => (t.lat > 59.912 ? null : [reise({ d: 10, a: 30, kode: '74' })]) });
    const h = moteResultatHtml(res);
    expect(h).toContain('Jernbanetorget'); expect(h).toContain('Kari: gå'); expect(h).toContain('74'); expect(h).toContain('venter'); expect(h).toContain('tidligst felles ankomst');
    expect(h).toContain('Nationaltheatret: vet ikke'); expect(h).toMatch(/\d+ reisesøk/);
    expect(h).not.toMatch(/score|beste valg|anbefalt/i);
  });
  it('delingsteksten har møtested, tid og en linje per person; ukjent/umulig sies', async () => {
    const res = await planlegg({ deltakere: D, kandidater: K.slice(0, 1), klarMs: T0, reiser: async () => [reise({ d: 10, a: 30 })] });
    const t = delingsTekst(res.alternativer[0]);
    expect(t.split('\n').length).toBe(3); expect(t).toMatch(/^Møte Jernbanetorget kl\. \d\d[:.]\d\d/);
    expect(deltakerLinje({ navn: 'X', k: { status: STATUS.UMULIG } })).toContain('rekker ikke fram');
    expect(deltakerLinje({ navn: 'X', k: { status: STATUS.UKJENT, grunn: 'søket feilet' } })).toContain('vet ikke');
  });
  it('ingen sentre og ingen svar: sier det, ikke tom stillhet', () => {
    expect(moteResultatHtml({ alternativer: [], vurderte: [], kall: 0, utvidet: false, begrenset: false })).toContain('legg til et møtested selv');
  });
});
describe('bryteren: av som standard, og av betyr ingenting nytt', () => {
  const sett = () => { document.body.innerHTML = '<div id="pref-mote"><button class="pref-btn" data-val="av"></button><button class="pref-btn" data-val="på"></button></div><button id="mote-åpne" hidden></button>'; };
  it('standard av; på viser knappen; av skjuler den igjen; huskes', () => {
    sett(); initMote(document);
    expect(moteForsøk()).toBe(false); expect(document.getElementById('mote-åpne').hidden).toBe(true);
    document.querySelector('#pref-mote [data-val="på"]').click();
    expect(moteForsøk()).toBe(true); expect(document.getElementById('mote-åpne').hidden).toBe(false);
    settMoteForsøk(false, document); expect(storage.get(MOTE_KEY)).toBeFalsy(); expect(document.getElementById('mote-åpne').hidden).toBe(true);
  });
  it('uten å åpne planleggeren finnes ingen møtekomponenter i dokumentet; nøkkelen er med i ALL_KEYS', () => {
    sett(); initMote(document); expect(document.getElementById('mote-ark')).toBeNull(); expect(readFileSync('src/storage.js', 'utf8').slice(0, readFileSync('src/storage.js', 'utf8').indexOf('];'))).toContain("'" + MOTE_KEY + "'");
  });
  it('index.html: seksjonen er der med av/på og skjult åpne-knapp; ingen eksisterende innstilling er fjernet', () => {
    const h = readFileSync('index.html', 'utf8');
    expect(h).toContain('id="pref-mote"'); expect(h).toMatch(/id="mote-åpne" hidden/);
    for (const id of ['pref-bil', 'pref-fokus', 'pref-palette']) expect(h).toContain('id="' + id + '"');
  });
  it('main.js starter planleggeren, men ingen eksisterende visning importerer den', () => {
    expect(readFileSync('src/main.js', 'utf8')).toContain('initMote(document)');
    const alle = (d => { const ut = []; const g = p => readdirSync(p, { withFileTypes: true }).forEach(e => { const q = resolve(p, e.name); e.isDirectory() ? (e.name !== 'mote' && g(q)) : e.name.endsWith('.js') && ut.push(q); }); g(d); return ut; })(resolve('src'));
    const brukere = alle.filter(f => /from '[^']*\/mote\//.test(readFileSync(f, 'utf8'))).map(f => relative(resolve('src'), f));
    expect(brukere).toEqual(['main.js']);
  });
});
describe('arkitekturgrensen: møtemodulene er egne', () => {
  const fil = n => resolve('src', n);
  const nåbare = start => { const sett = new Set(), kø = [start]; while (kø.length) { const f = kø.pop(); if (sett.has(f)) continue; sett.add(f); importerI(f).forEach(x => kø.push(x)); } return [...sett].map(f => relative(resolve('src'), f)); };
  it('motor/modell/kandidater når ikke snarveiene, mulighetene eller visningene', () => {
    for (const f of ['mote/modell.js', 'mote/motor.js', 'mote/kandidater.js']) {
      const n = nåbare(fil(f));
      for (const forbudt of ['reiseoppgaver.js', 'mulighetsoppdagelse.js', 'views/auto.js']) expect(n, f + ' → ' + forbudt).not.toContain(forbudt);
    }
  });
  it('reiseoppgaver, mulighetsoppdagelse og reiseberegning når ikke møtemodulene', () => {
    for (const f of ['reiseoppgaver.js', 'mulighetsoppdagelse.js', 'reiseberegning.js']) expect(nåbare(fil(f)).some(x => x.startsWith('mote/')), f).toBe(false);
  });
});
