// v1.218.610: avstigningsvurdering (produktstrategien kap. 8.2/8.6) — preferansen er et signal, avvik krever «vesentlig bedre» og begrunnes.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { rangerAvstigning, avstigningTekst, tidligstFramme, AVVIK_MIN } from '../src/avstigningsvalg.js';
import { HJEM_SLAKK_MIN } from '../src/hjemover.js';

const T0 = Date.parse('2026-12-14T17:00:00+01:00'), min = n => new Date(T0 + n * 60_000).toISOString();
const tp = (endMin, mode = 'metro') => ({ legs: [{ mode, expectedStartTime: min(0), expectedEndTime: min(endMin) }] });
const M = (id, name, ...ender) => ({ mål: { id, name }, mønstre: ender.map(e => tp(e)) });
const A = { id: 'A', name: 'Skøyen' }, B = { id: 'B', name: 'Lysaker' };
const klokke = ms => new Date(ms).toISOString().slice(11, 16);

describe('rangerAvstigning', () => {
  it('terskelen er én definisjon: samme tall som «bare gode forslag»', () => { expect(AVVIK_MIN).toBe(HJEM_SLAKK_MIN); });
  it('ingen preferanse: raskeste anbefales, uten tekst', () => {
    const v = rangerAvstigning([M('A', 'Skøyen', 30), M('B', 'Lysaker', 20)], null);
    expect(v.status).toBe('ingen-preferanse'); expect(v.anbefalt.id).toBe('B'); expect(avstigningTekst(v, klokke)).toBe('');
  });
  it('foretrukket som er litt senere (under terskelen) følges: preferansen er ikke bare et filter, men heller ikke overstyrt av småting', () => {
    const v = rangerAvstigning([M('A', 'Skøyen', 20 + AVVIK_MIN - 1), M('B', 'Lysaker', 20)], A);
    expect(v.status).toBe('foretrukket'); expect(v.anbefalt.id).toBe('A');
    expect(avstigningTekst(v, klokke)).toMatch(/Går av ved Skøyen \(din foretrukne\)/);
  });
  it('vesentlig bedre (≥ terskelen) avviker fra preferansen — og avviket begrunnes med tid og navn på begge', () => {
    const v = rangerAvstigning([M('A', 'Skøyen', 20 + AVVIK_MIN), M('B', 'Lysaker', 20)], A);
    expect(v.status).toBe('avvik'); expect(v.anbefalt.id).toBe('B'); expect(v.forskjellMin).toBe(AVVIK_MIN);
    const t = avstigningTekst(v, klokke);
    expect(t).toContain('Gå av ved Lysaker'); expect(t).toContain(AVVIK_MIN + ' min tidligere'); expect(t).toContain('foretrukne Skøyen'); expect(t).toContain('16:20'); expect(t).toContain('16:30');
  });
  it('foretrukket er raskest eller likt: den følges', () => {
    expect(rangerAvstigning([M('A', 'Skøyen', 20), M('B', 'Lysaker', 20)], A).anbefalt.id).toBe('A');
    expect(rangerAvstigning([M('A', 'Skøyen', 15), M('B', 'Lysaker', 40)], A).status).toBe('foretrukket');
  });
  it('si hva vi ikke vet: ingen reise til foretrukket sies høyt; ingen data gir ingen påstand', () => {
    const v = rangerAvstigning([M('A', 'Skøyen'), M('B', 'Lysaker', 20)], A);
    expect(v.status).toBe('foretrukket-uten-reise'); expect(v.anbefalt.id).toBe('B'); expect(avstigningTekst(v, klokke)).toBe('Fant ingen reise til foretrukne Skøyen herfra nå.');
    const n = rangerAvstigning([M('A', 'Skøyen'), M('B', 'Lysaker')], A);
    expect(n.status).toBe('ingen-data'); expect(n.anbefalt).toBe(null); expect(avstigningTekst(n, klokke)).toBe('');
    expect(rangerAvstigning([], null).status).toBe('ingen-data'); expect(rangerAvstigning(null, A).status).toBe('ingen-data');
  });
  it('tidligst framme leser siste etappes slutt, expected foran aimed, og tåler tomme forslag', () => {
    expect(tidligstFramme([tp(40), tp(25)])).toBe(T0 + 25 * 60_000);
    expect(tidligstFramme([{ legs: [{ aimedEndTime: min(9), expectedEndTime: min(12) }] }])).toBe(T0 + 12 * 60_000);
    expect(tidligstFramme([{ legs: [] }, null])).toBe(null);
  });
  it('rører ikke referansen eller preferansen (rene funksjoner)', () => {
    const f = Object.freeze({ ...A }); expect(() => rangerAvstigning([Object.freeze(M('A', 'Skøyen', 20))], f)).not.toThrow();
  });
});
describe('koblet inn', () => {
  it('Auto-tavle søker også det foretrukne stoppet og viser vurderingen for hjemover og jobbover (v1.218.612: parametrisert, se jobbAvstigning.test.js)', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/rangerAvstigning\(/); expect(a).toMatch(/avstigningTekst\(/); expect(a).toContain("rangerAvstigning(hs.perMål, foretrukket(id))"); expect(a).toContain('post.perMål = mål.map('); expect(a).toMatch(/\[\.\.\.\(forh \? \[forh\] : \[\]\), \.\.\.liste\]/); expect(a).toMatch(/_atRetning !== 'hjem' \|\| !hs \? ''/);
  });
});

describe('én definisjon (ingen overlappende funksjoner)', () => {
  const les = f => readFileSync(f, 'utf8');
  it('«framme» og etappens tider leses ÉTT sted (src/etappetid.js); de fire som lå som private kopier bruker den', () => {
    for (const f of ['src/hjemover.js', 'src/reiseTil.js', 'src/opplevelser.js', 'src/avstigningsvalg.js']) {
      const s = les(f);
      expect(s, f).toContain("from './etappetid.js'");
      expect(s, f).not.toMatch(/expectedEndTime|aimedEndTime|expectedStartTime|aimedStartTime|'expected' \+|'aimed' \+/);
    }
    expect(les('src/etappetid.js')).toMatch(/expectedEndTime \|\| l\.aimedEndTime/);
  });
  it('navnet er ikke lenger delt med api/avstigning.js (GPS-målt avgang)', () => {
    expect(() => les('src/avstigning.js')).toThrow();
    expect(les('src/api/avstigning.js')).toMatch(/GPS/);
  });
});
