import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gjennomførbarhet, marginTekst } from '../src/anbefaling.js';
import { tikkAktiv, avgjørUtfall, sammendragTekst, sammendrag } from '../src/anbefalingsregnskap.js';

/* S1 (v1.218.616): regnskapet skiller tre spørsmål — hadde appen GRUNNLAG, var anbefalingen GJENNOMFØRBAR, og hvorfor ble den ERSTATTET. Måling, ikke beslutning:
   ingen terskel, rangering eller UI endres. «Ikke avvist av reglene» er ikke «bekreftet». */
const T = Date.parse('2026-12-19T15:00:00+01:00');
const AVG = T + 8 * 60000;
const g = (o) => gjennomførbarhet({ gåOm: 3, buf: 1, målt: true, posGrå: false, ...o });

describe('gjennomførbarhet — de fire verdiene', () => {
  it('målt, fersk, margin → bekreftet', () => expect(g({})).toMatchObject({ verdi: 'bekreftet' }));
  it('stram (gå nå uten margin) → liten-margin', () => expect(g({ gåOm: 0, buf: 0 })).toMatchObject({ verdi: 'liten-margin' }));
  it('målt, fersk, må løpe (gåOm < 0) → ikke', () => expect(g({ gåOm: -2 })).toMatchObject({ verdi: 'ikke', grunn: 'rekker-ikke' }));
  it('grå posisjon er ALLTID ukjent, også med beregnbar (gammel) gangtid', () => {
    for (const gåOm of [5, 0, -3]) expect(g({ gåOm, posGrå: true })).toEqual({ verdi: 'ukjent', grunn: 'posisjon-grå' });
  });
  it('manglende gangtid er ukjent — aldri «ikke»', () => {
    for (const gåOm of [null, undefined, NaN]) expect(g({ gåOm })).toEqual({ verdi: 'ukjent', grunn: 'ingen-gangtid' });
  });
  it('anslått gangtid er aldri bekreftet og heller aldri «ikke»', () => {
    expect(g({ målt: false })).toEqual({ verdi: 'ukjent', grunn: 'anslått-gangtid' });
    expect(g({ målt: false, gåOm: -4 })).toEqual({ verdi: 'ukjent', grunn: 'anslått-gangtid' });
  });
  it('ved stoppet: ingen gange å ha margin på — bekreftet (samme tone som kortet)', () => {
    expect(g({ gåOm: 0, ved: true, minTilAvgang: 3 }).verdi).toBe('bekreftet');
  });
  it('KOMPONERER marginTekst: verdien følger tonen, ikke en egen terskel', () => {
    for (const [gåOm, buf] of [[0, 0], [0, 2], [4, 0], [4, 3]]) {
      const tone = marginTekst({ gåOm, buf, målt: true, posGrå: false }).tone;
      expect(g({ gåOm, buf }).verdi).toBe(tone === 'stram' ? 'liten-margin' : 'bekreftet');
    }
  });
  it('innstilt hører ikke til verdien (egen avgangsstatus i posten)', () => {
    expect(g({ innstilt: true })).toEqual(g({}));
  });
});

const anb = (turId, info = {}) => ({ turId, avgangMs: AVG, info: { gåOm: 2, gangMin: 1, fraStopp: 'S1', gjennomførbarhet: { verdi: 'bekreftet', grunn: null }, avgangsstatus: 'går', grunnlag: { kriterium: 'tidligst-framme', grunn: 'tidligst-framme', alternativer: 3, gangKilde: 'målt', posisjon: 'fersk' }, ...info } });
const rs = (m) => (id) => m[id] || { finnes: false, rekker: false, innstilt: false };
function spill(steg) {
  let aktiv = null, logg = [];
  for (const [sek, a, ekstra = {}] of steg) { const r = tikkAktiv({ aktiv, logg, nå: T + sek * 1000, anb: a, gpsOk: true, ...ekstra }); aktiv = r.aktiv; logg = r.logg; }
  return logg;
}
const hold = (fra, til, a, ekstra) => { const o = []; for (let s = fra; s <= til; s += 5) o.push([s, a, ekstra]); return o; };

describe('posten svarer på tre spørsmål, hvert for seg', () => {
  it('Q1 grunnlag og Q2 gjennomførbarhet (start/sist) og avgangsstatus ligger i posten', () => {
    const l = spill([...hold(0, 30, anb('A')), ...hold(35, 60, anb('A', { gjennomførbarhet: { verdi: 'liten-margin', grunn: null } })), [61, null]]);
    expect(l[0].grunnlag).toMatchObject({ alternativer: 3, gangKilde: 'målt', posisjon: 'fersk' });
    expect(l[0].gjennomførbarhet).toEqual({ start: { verdi: 'bekreftet', grunn: null }, sist: { verdi: 'liten-margin', grunn: null }, avgangsstatus: 'går' });
  });
  it('innstilt lagres som avgangsstatus, ikke som gjennomførbarhet', () => {
    const l = spill([...hold(0, 30, anb('A', { avgangsstatus: 'innstilt' })), [31, null]]);
    expect(l[0].gjennomførbarhet.avgangsstatus).toBe('innstilt');
    expect(l[0].gjennomførbarhet.sist.verdi).toBe('bekreftet');
  });
});

describe('tidlig/sen status', () => {
  it('avgangsstatus følger tikkene: går → innstilt', () => {
    const l = spill([...hold(0, 20, anb('A')), ...hold(25, 40, anb('A', { avgangsstatus: 'innstilt' })), [41, null]]);
    expect(l[0].gjennomførbarhet.avgangsstatus).toBe('innstilt');
  });
  it('avgangen gikk er dokumentert av klokka alene, også uten radStatus', () => {
    const l = spill([...hold(0, 30, anb('A')), [8 * 60 + 5, anb('B')]]);
    expect(l[0].erstatning.årsak).toBe('forrige-gikk');
  });
});

describe('Q3 erstatning: bare det radene kan dokumentere, gjensidig utelukkende', () => {
  const erst = (nå, ny, radStatus, grå = false) => {
    const steg = [...hold(0, 30, anb('A')), [nå, ny, { radStatus, grå }]];
    return spill(steg)[0].erstatning;
  };
  const NÅ = 40;
  it('avgangen gikk', () => expect(erst(8 * 60 + 5, anb('B'), rs({ A: { finnes: true, rekker: true } }))).toEqual({ årsak: 'forrige-gikk', annetStopp: false }));
  it('innstilt', () => expect(erst(NÅ, anb('B'), rs({ A: { finnes: true, rekker: true, innstilt: true } })).årsak).toBe('forrige-innstilt'));
  it('rekker ikke lenger (posisjon fersk)', () => expect(erst(NÅ, anb('B'), rs({ A: { finnes: true, rekker: false } })).årsak).toBe('forrige-rekker-ikke'));
  it('«rekker ikke» legges ikke til når posisjonen er grå', () => {
    expect(erst(NÅ, null, rs({ A: { finnes: true, rekker: false } }), true).årsak).toBe('posisjon-ble-grå');
  });
  it('posisjonen ble grå', () => expect(erst(NÅ, null, rs({ A: { finnes: true, rekker: true } }), true).årsak).toBe('posisjon-ble-grå'));
  it('forrige er ikke lenger i lista: årsaken sies ikke', () => expect(erst(NÅ, anb('B'), rs({})).årsak).toBe('forrige-ikke-i-lista'));
  it('en annen først selv om forrige rekker: bare fakta, med annetStopp', () => {
    expect(erst(NÅ, anb('B', { fraStopp: 'S2' }), rs({ A: { finnes: true, rekker: true } }))).toEqual({ årsak: 'annen-først-forrige-rekker-fortsatt', annetStopp: true });
    expect(erst(NÅ, anb('B'), rs({ A: { finnes: true, rekker: true } })).annetStopp).toBe(false);
  });
  it('ingen ny anbefaling mens forrige rekker', () => expect(erst(NÅ, null, rs({ A: { finnes: true, rekker: true } })).årsak).toBe('ingen-ny-anbefaling'));
  it('uten radStatus konstrueres ingen årsak', () => {
    const l = spill([...hold(0, 30, anb('A')), [NÅ, anb('B')]]);
    expect(l[0].erstatning.årsak).toBe('ukjent-årsak'); expect(l[0].erstattetAv).toBe('B');
  });
  it('en anbefaling som ikke erstattes har ingen erstatning', () => {
    expect(spill([...hold(0, 30, anb('A'))])[0].erstatning).toBeNull();
  });
});

describe('uendret: utfall, sammendrag og tekst', () => {
  it('gamle poster uten nye felt leses som før', () => {
    const p = { id: 'x|1', turId: 'x', avgangMs: AVG, vistMs: T, aktivMs: 20000, oppdateringer: 0, info: {}, gjennomførbarSist: true, gpsVedAvgang: false, erstattetAv: null, utfall: null };
    const u = avgjørUtfall([p], { nå: AVG + 4 * 60000, ombordSett: [] });
    expect(u[0].utfall.kategori).toBe('ukjent');
    expect(sammendragTekst(sammendrag(u, AVG + 4 * 60000))).toContain('1 anbefaling');
  });
  it('auto.js sender radStatus og grå til regnskapet, og bruker samme margin-inndata som kortet', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/radStatus: _radStatus/);
    expect(a).toMatch(/margInn \? gjennomførbarhet\(margInn\)/);
    expect(a).toMatch(/margInn: _margInn/);
    expect(a).toMatch(/marginTekst\(_margInn\)/);
  });
});
