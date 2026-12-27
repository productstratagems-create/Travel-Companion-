// v1.218.728 — Tidsrom-standarden gjelder hele appen: 60 min og over skrives «1 t 5 min»,
// aldri «65 min» eller «1t 05m». Én definisjon (`varighetTekst` → `fmtMins` → `reisetidTekst`);
// ingen rå «+ ' min'» i brukerflaten utenfor den navngitte unntakslista.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { varighetTekst, fmtMins } from '../src/ui/fmt.js';
import { omMin } from '../src/views/reise/visningsmodell.js';

const ALLE = (d) => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? ALLE(p) : p.endsWith('.js') ? [p] : []; });

// Unntak med grunn: rene moduler som ikke får importere ui/ (arkitekturtestene), pakke-laget (egen varighet),
// logglinjer og sekundnivå. Å utvide lista krever en grunn her.
const UNNTAK = {
  'src/ui/fmt.js': 'definisjonen',
  'src/ui/reisetid.js': 'definisjonen',
  'src/views/track.js': 'stor «2 t» + liten «15 min» i to spenn (samme tekst, delt for størrelsen)',
  'src/views/auto.js': 'bare logMsg-linja (auto: åpnet …)',
  'src/position.js': 'ren modul (arkitekturtesten forbyr import av ui/)',
  'src/opplevelserScore.js': 'ren modul (ingen ui-import)',
  'src/svarKontrakt.js': 'kontrakt uten ui-import',
  'src/reiseSjekk.js': 'tekstrapport for terminal/valgfri sjekk, ikke brukerflate',
  'src/nettverksutforsker.js': 'grunn-tekst for utforsker/diagnostikk',
  'src/testruter.js': 'testrute-diagnostikk',
  'src/ettBytte.js': 'valg av tidsvindu (egen timer-skrivemåte)',
  'src/api/ics.js': 'kalendertekst med fast liten margin',
  'src/geo.js': 'diagnostikk',
  'src/views/plan.js': 'sekunder («5 min 12s»)',
};
const MØNSTER = /\+ ' min( |'|<|\)|$)|\+ ' min (gange|å gå|igjen|siden|senere|tidligere|margin|byttetid|gammel|før|forsinkelse|gangavstand)/;

describe('tidsrom-standarden i hele appen (v1.218.728)', () => {
  it('varighetTekst: under 60 min «N min», fra 60 «1 t 5 min», <1 «0 min»', () => {
    expect(varighetTekst(5)).toBe('5 min');
    expect(varighetTekst(59)).toBe('59 min');
    expect(varighetTekst(65)).toBe('1 t 5 min');
    expect(varighetTekst(120)).toBe('2 t');
    expect(varighetTekst(0)).toBe('0 min');
    expect(varighetTekst(NaN)).toBe('0 min');
    expect(varighetTekst(65)).toBe(fmtMins(65));
  });
  it('Reise-visningen: «om 1 t 5 min» (omMin følger samme definisjon)', () => {
    expect(omMin(65)).toBe('om 1 t 5 min');
    expect(omMin(9)).toBe('om 9 min');
    expect(omMin(0)).toBe('nå');
  });
  it('ingen rå «+ \' min\'» i src utenfor den navngitte unntakslista', () => {
    const brudd = [];
    for (const f of ALLE('src')) {
      if (f.startsWith('src/pakker/') || f.startsWith('src/views/utflukt/') || UNNTAK[f]) continue;
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(l) || /logMsg|\bconsole\./.test(l)) return;
        if (MØNSTER.test(l)) brudd.push(`${f}:${i + 1}: ${l.trim().slice(0, 100)}`);
      });
    }
    expect(brudd).toEqual([]);
  });
  it('«gå om» fra 3 timer er klokkeslett, også i Reise-visningen', () => {
    expect(readFileSync('src/views/reise/visningsmodell.js', 'utf8')).toMatch(/gåOmTekstLinje\(min, nå\)/);
  });
});
