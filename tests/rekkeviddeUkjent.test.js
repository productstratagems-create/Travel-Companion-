// «Hvor langt»-filteret skjulte ALT når stedene var ukjente, og sa «ingen avganger herfra går bare nært» (usant). Ukjent filtreres ikke bort (v1.218.514).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { passerRekkevidde, tellRekkevidde } from '../src/rekkevidde.js';
import { rekkeviddeRadHtml } from '../src/views/auto.js';
import { filtrerRekkevidde } from '../src/views/reise/inngang.js';

const rad = (id, r) => ({ id, rekkevidde: { r, anslått: false } });

describe('passerRekkevidde (én definisjon)', () => {
  it('tabell: uten valg passerer alt; ukjent passerer ALLTID; ellers må skalaen være lik', () => {
    for (const r of ['lokalt', 'regionalt', 'nasjonalt', 'ukjent']) expect(passerRekkevidde({ r }, null)).toBe(true);
    for (const v of ['lokalt', 'regionalt', 'nasjonalt']) expect(passerRekkevidde({ r: 'ukjent' }, v)).toBe(true);
    expect(passerRekkevidde({ r: 'lokalt' }, 'lokalt')).toBe(true); expect(passerRekkevidde({ r: 'regionalt' }, 'lokalt')).toBe(false); expect(passerRekkevidde({ r: 'nasjonalt' }, 'regionalt')).toBe(false);
    expect(passerRekkevidde(undefined, 'lokalt')).toBe(true);   // ingen dom = ukjent, ikke «utenfor»
  });
});

describe('Reise: filtrerRekkevidde bruker samme regel', () => {
  it('16 ukjente + «lokalt» → alle 16 beholdes (var 0); blandet: lokale + ukjente, regionale ut', () => {
    const alle = Array.from({ length: 16 }, (_, i) => rad(i, 'ukjent')); expect(filtrerRekkevidde(alle, 'lokalt').length).toBe(16);
    const bl = [rad('a', 'lokalt'), rad('b', 'regionalt'), rad('c', 'ukjent'), rad('d', 'nasjonalt')]; expect(filtrerRekkevidde(bl, 'lokalt').map(r => r.id)).toEqual(['a', 'c']); expect(filtrerRekkevidde(bl, 'regionalt').map(r => r.id)).toEqual(['b', 'c']); expect(filtrerRekkevidde(bl, null).length).toBe(4);
  });
});

describe('notatet og chips (Reisekort)', () => {
  const t = (o = {}) => ({ lokalt: 0, regionalt: 0, nasjonalt: 0, ukjent: 16, anslått: 0, ...o });
  it('med valg: «16 vet vi ikke hvor ender — vist uansett»; uten valg: «16 uten kjent sted»; 0-chips forklarer de ukjente', () => {
    const med = rekkeviddeRadHtml('lokalt', t()); expect(med).toContain('16 vet vi ikke hvor ender — vist uansett'); expect(med).not.toContain('uten kjent sted'); expect(med).toMatch(/title="ingen kjente herfra nå \(16 med ukjent sted vises uansett\)"/);
    const uten = rekkeviddeRadHtml(null, t()); expect(uten).toContain('16 uten kjent sted'); expect(uten).toMatch(/title="ingen herfra nå"/);
  });
  it('uten ukjente er chips og notat som før', () => { const h = rekkeviddeRadHtml('lokalt', { lokalt: 3, regionalt: 0, nasjonalt: 0, ukjent: 0, anslått: 0 }); expect(h).not.toMatch(/vist uansett|uten kjent sted/); expect(h).toContain('title="ingen herfra nå"'); });
});

describe('Reisekort bruker regelen, og tom-meldingen er sann', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('filteret i auto.js er passerRekkevidde (ikke en streng likhet)', () => { expect(s).toMatch(/const med = x => passerRekkevidde\(x\.rekkevidde, _rekkevidde\)/); expect(s).not.toMatch(/x\.rekkevidde\.r === _rekkevidde/); });
  it('tellerne er uendret: 16 ukjente telles som ukjent, ikke som nært', () => { expect(tellRekkevidde(Array.from({ length: 16 }, () => ({ r: 'ukjent' })))).toEqual({ lokalt: 0, regionalt: 0, nasjonalt: 0, ukjent: 16, anslått: 0 }); });
});
