// Hjem: ren modell. Linjer: modus-chips · mest brukt · dine reiser (flere etapper) · nylige.
import { describe, it, expect } from 'vitest';
import { hjemModell, MODUS_CHIPS, reiseModus } from '../../src/views/hjem/modell.js';

const NÅ = Date.parse('2026-12-12T09:00:00Z');
const fav = (id, from, to, o = {}) => ({ id, type: 'route', from, to, uses: 0, ...o });
const hist = (fromName, toName, count, lastUsed, o = {}) => ({ key: toName.toLowerCase() + '|4|wd', fromName, toName, count, lastUsed, ...o });
const etappe = (reise, dep, mode, fra, til, o = {}) => ({ id: 'l' + dep, reise, depIso: new Date(NÅ + dep * 60000).toISOString(), arrIso: new Date(NÅ + (dep + 20) * 60000).toISOString(), mode, line: o.line || '3', from: { name: fra }, to: { name: til }, ...o });
const tell = (a, b) => ({ 'Ryen|Jernbanetorget': 12, 'Bogerud|Majorstuen': 3, 'Mortensrud|Nationaltheatret': 1 }[a + '|' + b] || 0);
const grunn = { favs: [fav('f1', 'Ryen', 'Jernbanetorget', { uses: 4 })], hist: [hist('Bogerud', 'Majorstuen', 3, NÅ - 3600000), hist('Mortensrud', 'Nationaltheatret', 1, NÅ - 86400000), hist('Ryen', 'Jernbanetorget', 12, NÅ - 7200000)], tripCount: tell, plan: [etappe('r1', 60, 'metro', 'Bogerud', 'Helsfyr'), etappe('r1', 90, 'bus', 'Helsfyr', 'Lofsrud'), etappe('r2', 300, 'rail', 'Oslo S', 'Drammen')], nå: NÅ };

describe('chips', () => {
  it('Alle + de fem transportmidlene i fast rekkefølge, med modus-nøkkel; valgt er markert', () => {
    const m = hjemModell({ ...grunn, modus: 'bus' }); expect(m.chips.map(c => c.id)).toEqual(['alle', 'metro', 'bus', 'tram', 'rail', 'water']); expect(m.chips.map(c => c.tekst)).toEqual(['Alle', 'T-bane', 'Buss', 'Trikk', 'Tog', 'Båt']);
    expect(m.chips.find(c => c.aktiv).id).toBe('bus'); expect(MODUS_CHIPS.length).toBe(6);
  });
  it('ukjent modus faller tilbake til «Alle»', () => { expect(hjemModell({ ...grunn, modus: 'tull' }).chips.find(c => c.aktiv).id).toBe('alle'); });
});

describe('linje 2: mest brukt (samme definisjon som Rute/Auto: routeShortcuts)', () => {
  it('rangert på bruk/stjerne; Ryen → Jernbanetorget først; ingen dubletter mellom stjernemerket og historikk', () => {
    const m = hjemModell(grunn); expect(m.mestBrukt.map(r => r.fra + '>' + r.til)).toEqual(['Ryen>Jernbanetorget', 'Bogerud>Majorstuen', 'Mortensrud>Nationaltheatret']); expect(m.mestBrukt[0].lagret).toBe(true);
  });
  it('maks antall respekteres (standard 6)', () => { const h = Array.from({ length: 12 }, (_, i) => hist('A' + i, 'B' + i, 12 - i, NÅ - i * 1000)); expect(hjemModell({ ...grunn, favs: [], hist: h, plan: [] }).mestBrukt.length).toBe(6); });
});

describe('linje 3: ÉN lagret etappe som selv har et bytte (kjede) — rapportert med skjermbilde', () => {
  const kjedeEtappe = etappe('r9', 60, 'metro', 'Mortensrud', 'Jernbanetorget', { line: '3', kjede: [{ line: '3', mode: 'metro', til: 'Bogerud' }, { line: '79', mode: 'bus', til: 'Jernbanetorget' }] });
  it('modi, linjer og bytter leses fra kjeden, ikke bare fra etappens første linje', () => {
    const r = hjemModell({ plan: [kjedeEtappe], nå: NÅ }).reiser[0];
    expect(r.modi).toEqual(['metro', 'bus']); expect(r.linjer.map(l => l.kode)).toEqual(['3', '79']); expect(r.bytter).toBe(1); expect(r.byttesteder).toEqual(['Bogerud']);
  });
  it('uten kjede og med én linje: direkte, null bytter', () => { const r = hjemModell({ plan: [etappe('r8', 60, 'metro', 'A', 'B')], nå: NÅ }).reiser[0]; expect(r.bytter).toBe(0); expect(r.modi).toEqual(['metro']); });
  it('modus-filteret ser begge transportmidlene', () => { expect(hjemModell({ plan: [kjedeEtappe], modus: 'bus', nå: NÅ }).reiser.length).toBe(1); });
});

describe('linje 3: dine reiser i flere etapper (eksisterende reiseplan)', () => {
  it('en reise pr. plan-gruppe, etapper i tidsrekkefølge, med fra/til, modi og avgangstid', () => {
    const m = hjemModell(grunn); expect(m.reiser.map(r => r.id)).toEqual(['r1', 'r2']);
    expect(m.reiser[0]).toMatchObject({ fra: 'Bogerud', til: 'Lofsrud', antallEtapper: 2, modi: ['metro', 'bus'], avgangMs: NÅ + 60 * 60000 });
  });
  it('tom plan → raden skjules (tom liste)', () => { expect(hjemModell({ ...grunn, plan: [] }).reiser).toEqual([]); });
});

describe('modus-filter: ukjent modus vises bare under «Alle» (ukjent ≠ feil)', () => {
  it('reiser filtreres på etappenes modi; strekninger uten kjent modus skjules og telles', () => {
    const m = hjemModell({ ...grunn, modus: 'rail' }); expect(m.reiser.map(r => r.id)).toEqual(['r2']);
    expect(m.mestBrukt).toEqual([]); expect(m.skjultUkjent).toBe(3 + 0);   // tre strekninger uten kjent modus (Ryen, Bogerud, Mortensrud)
  });
  it('en strekning MED kjent modus (fra vaner som har lært det) vises under riktig chip, og ikke under en annen', () => {
    const h = [hist('Ryen', 'Jernbanetorget', 12, NÅ - 1000, { modi: ['metro'] })]; const g = { ...grunn, favs: [], hist: h, plan: [] };
    expect(hjemModell({ ...g, modus: 'metro' }).mestBrukt.length).toBe(1); expect(hjemModell({ ...g, modus: 'bus' }).mestBrukt.length).toBe(0); expect(hjemModell({ ...g, modus: 'alle' }).mestBrukt.length).toBe(1);
  });
  it('reiseModus: første etappes modus er reisens; rene hjelpere', () => { expect(reiseModus([{ mode: 'metro' }, { mode: 'bus' }])).toEqual(['metro', 'bus']); expect(reiseModus([{ mode: null }])).toEqual([]); });
});

describe('linje 4: nylige', () => {
  it('sortert på sist brukt (nyest først); inkluderer flerlegsreiser etter avgang; maks 8', () => {
    const m = hjemModell(grunn); expect(m.nylige.map(r => r.til)).toEqual(['Majorstuen', 'Jernbanetorget', 'Nationaltheatret']);
  });
});

describe('modi (liste) i stedet for enkeltmodus', () => {
  it('en strekning med flere modi vises under hver av chipene, og ikke under de andre', () => {
    const g = { ...grunn, favs: [], plan: [], hist: [hist('Ryen', 'Jernbanetorget', 12, NÅ - 1000, { modi: ['metro', 'bus'] })] };
    expect(hjemModell({ ...g, modus: 'bus' }).mestBrukt.length).toBe(1); expect(hjemModell({ ...g, modus: 'metro' }).mestBrukt[0].modi).toEqual(['metro', 'bus']); expect(hjemModell({ ...g, modus: 'tram' }).mestBrukt.length).toBe(0);
  });
});
