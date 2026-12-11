// Trinn 6: akseptansescenarioer
import { describe, it, expect } from 'vitest';
import { bygg, MODI, REKKEFØLGE, VEKT, KARUSELL_MAKS, kl, posisjonTekst } from '../../src/views/reise/visningsmodell.js';
import { avgjør, SITUASJON as S, ny } from '../../src/views/reise/situasjon.js';
import { reiseFase } from '../../src/reisefase.js';

const T0 = Date.parse('2026-12-05T10:00:00'), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString(), t = m => T0 + m * MIN;
const pos = (o = {}) => ({ kind: 'ok', label: 'ok', usable: true, grå: false, acc: 12, ...o });
const linje = { code: '300', bg: '#e60000', fg: '#fff', mode: 'bus' };
const rad = (id, m, o = {}) => ({ id, linje, mot: 'Jernbanetorget', nesteMs: t(m), flereMs: [t(m + 10), t(m + 20)], ...o });
const legs = [
  { lineCode: '300', lineBg: '#e60000', lineFg: '#fff', mode: 'bus', frontText: 'Jernbanetorget', fromStation: 'Bogerud', toStation: 'Helsfyr', depTime: { time: iso(6), clk: kl(t(6)) }, arrTime: { time: iso(20), clk: kl(t(20)) }, quay: 'B', gåEtter: 3, blisittende: false, stops: [] },
  { lineCode: '5', lineBg: '#ec700c', lineFg: '#fff', mode: 'metro', frontText: 'Vestli', fromStation: 'Helsfyr', toStation: 'Jernbanetorget', depTime: { time: iso(25), clk: kl(t(25)) }, arrTime: { time: iso(40), clk: kl(t(40)) }, quay: '2', gåEtter: null, blisittende: false, stops: [] },
];
const jny = { dest: 'Jernbanetorget', from: 'Bogerud', arrival: { time: iso(40), clk: kl(t(40)) }, legs };
const stopp = [{ navn: 'Bogerud', gangMin: 4, gangKilde: 'gangrute', rader: [rad('a', 8), rad('b', 15)] }];
const disc = (o = {}) => ({ status: 'ok', stopp, mot: [rad('a', 8)], hjem: [], ...o });
const valgt = { rad: rad('a', 8), fraNavn: 'Bogerud', tilNavn: 'Jernbanetorget', avgangMs: t(8), ankomstMs: t(28), gangMin: 4, gangKilde: 'gangrute', quay: 'B', stopp: [{ navn: 'Bogerud', ms: t(8) }, { navn: 'Helsfyr', ms: t(20) }], alternativer: [rad('b', 15)] };
const modell = (inn, nå, forrige = null) => { const full = { nå, posisjon: pos(), sanntid: 'fersk', ...inn }; const m = avgjør(forrige, { nå, valgt: full.valgt || null, aktiv: full.jny ? {} : null, fase: full.fase ? full.fase.fase : null, ombord: full.ombord, posisjon: full.posisjon, sanntid: full.sanntid, avstigningBekreftet: !!full.avstigningBekreftet }, nå, { gjenopprett: true }); return bygg(full, m); };

// TRINN 6 (v1.218.467): de ni akseptansescenarioene fra planen «Én situasjonsbevisst Reise» som tester. Hvert scenario er ÉN fortelling i modellen (kjede med dwell der det betyr noe), ikke en enkeltregel.
const med = (nå, o = {}) => ({ jny, fase: reiseFase(legs, nå), ...o });
const kjede = (steg) => { let forrige = null, ut = null; for (const [nå, inn] of steg) { const full = { nå, posisjon: pos(), sanntid: 'fersk', ...inn }; forrige = avgjør(forrige, { nå, valgt: full.valgt || null, aktiv: full.jny ? {} : null, fase: full.fase ? full.fase.fase : null, ombord: full.ombord, posisjon: full.posisjon, sanntid: full.sanntid, avstigningBekreftet: !!full.avstigningBekreftet }, nå, { gjenopprett: ut === null }); ut = bygg(full, forrige); } return ut; };

describe('Trinn 6: akseptansescenarioer', () => {
  it('1. Åpne stille: ingen reise og ingen valgt → DISCOVER med beste avgang og «Velg denne»; ingenting startes av seg selv', () => {
    const m = kjede([[t(0), { discover: disc() }], [t(0.1), { discover: disc() }]]);
    expect(m.situasjon).toBe(S.DISCOVER); expect(m.neste.knapper.map(k => k.id)).toEqual(['velg']); expect(m.neste.tittel).toMatch(/Buss 300 mot Jernbanetorget/);
  });
  it('2. Åpne gående: gangtid og «rekker du den» står på toppkortet; margin sies', () => {
    const m = kjede([[t(0), { discover: disc() }]]);
    expect(m.neste.under).toMatch(/Ca\. 4 min å gå til Bogerud/); expect(m.neste.under).toMatch(/Du rekker den/); expect(m.neste.margin && m.neste.margin.tekst).toMatch(/Går du om 4 min/);
  });
  it('3. Velge avgang: SELECTED med avreise, gangtid, spor og ankomst; «Start reisen» og «avvelg» finnes', () => {
    const m = kjede([[t(0), { discover: disc() }], [t(1), { valgt, discover: disc() }]]);
    expect(m.situasjon).toBe(S.SELECTED); expect(m.neste.tittel).toMatch(/10:08/); expect(m.neste.under).toMatch(/4 min å gå/); expect(m.neste.fakta[0]).toEqual({ etikett: 'spor', verdi: 'B' }); expect(m.forløp.ankomst).toBe('10:28'); expect(m.neste.knapper.map(k => k.id)).toEqual(['start', 'avvelg']);
  });
  it('4. Mistet GPS midt i reisen: den aktive reisen forsvinner ikke, og appen påstår ikke «gå nå»', () => {
    const m = kjede([[t(10), { ...med(t(10)), fremdrift: { next: 'Ryen', left: 3 } }], [t(11), { ...med(t(11)), fremdrift: { next: 'Ryen', left: 2 }, posisjon: pos({ kind: 'gammel', usable: false, grå: true }) }]]);
    expect(m.situasjon).toBe(S.ONBOARD); expect(m.neste.tittel).toMatch(/Neste stopp|Ryen/); expect(JSON.stringify(m.neste)).not.toMatch(/gå nå/i);
  });
  it('5. Sannsynlig om bord med tvil: bekreftelsen sies som «usikker», ikke som bekreftet', () => {
    const m = kjede([[t(10), { ...med(t(10)), ombord: 'ombord-tvil', fremdrift: { next: 'Ryen', left: 3 } }]]);
    expect(m.situasjon).toBe(S.ONBOARD); expect(m.hode.status.join(' ')).toMatch(/usikker/);
  });
  it('6. Bytte: «Bytt til …» med spor, gangforbindelse og overgangstid; knapp overgang advarer', () => {
    const m = kjede([[t(22), med(t(22))]]);
    expect(m.situasjon).toBe(S.TRANSFER); expect(m.neste.tittel).toBe('Bytt til T-bane 5 mot Vestli'); expect(m.neste.fakta[0]).toEqual({ etikett: 'spor', verdi: '2' });
    expect(kjede([[t(24), med(t(24))]]).neste.tone).toBe('varsel');
  });
  it('7. Avstigning nær målet: «Gå av på …», stopp igjen og ankomsttid', () => {
    const m = kjede([[t(37), { ...med(t(37)), fremdrift: { next: 'Jernbanetorget', left: 1 } }]]);
    expect(m.situasjon).toBe(S.ARRIVING); expect(m.neste.tittel).toBe('Gå av på Jernbanetorget'); expect(m.neste.under).toMatch(/Ankomst 10:40/);
  });
  it('8. Avslutning uten ny automatisk reise: etter ankomst blir Reise stående på «ferdig» (beregnet, ikke bekreftet) og starter aldri en ny av seg selv', () => {
    const m = kjede([[t(45), med(t(45))], [t(50), { ...med(t(50)), discover: disc() }], [t(80), { ...med(t(80)), discover: disc() }]]);
    expect(m.situasjon).toBe(S.COMPLETED); expect(m.neste.tittel).toBe('Du er framme!'); expect(m.neste.under).toMatch(/beregnet etter rutetid, ikke bekreftet/); expect(m.neste.knapper.map(k => k.id)).toEqual(['ny']);
  });
  it('9. Nye muligheter etter ankomst: «Mot sentrum»/«Hjemover» som rader, avganger herfra, og veier videre (Utflukt, Rute)', () => {
    const m = kjede([[t(45), { ...med(t(45)), discover: disc({ mot: [rad('mot1', 50)], hjem: [rad('hjem1', 55)] }) }]]);
    expect(m.alternativer.snarveier.map(g => g.tittel)).toEqual(['Mot sentrum', 'Hjemover']); expect(m.alternativer.tittel).toBe('Reisemuligheter herfra'); expect(m.neste.utforsk.map(u => u.id)).toEqual(['utforsk-pakker', 'utforsk-rute']);
  });
});
