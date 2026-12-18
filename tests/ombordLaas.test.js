// Låsen på turen du sitter på: auto-reise bytter ikke mellom en busslinje og
// en T-banelinje under samme tur.
//
// Rapportert: «Nå svitsjer den mellom stasjoner på en busslinje og en
// tbanelinje under samme reise, det er ulogisk og gir ikke mening for et
// menneske i tid og rom.»
import { describe, it, expect } from 'vitest';
import { ombord, stoppPåLinja, OMBORD_MAKS_AVVIK_M } from '../src/api/ombord.js';
import { oppdaterLås, LÅS_STOPP_MS, LÅS_BRUDD_MS } from '../src/api/ombordLaas.js';

const T0 = Date.parse('2026-11-05T07:00:00Z');
const S = 1000;
const kall = (id, lat, min) => ({ expectedDepartureTime: new Date(T0 + min * 60 * S).toISOString(),
  quay: { latitude: lat, longitude: 10.83, stopPlace: { id, name: id, latitude: lat, longitude: 10.83 } } });
// Bussen kjører nordover langs lengdegrad 10.83, ca 8 m/s, med stopp ved Holdeplass B.
const BUSS = [kall('A', 59.850, 0), kall('B', 59.856, 2), kall('C', 59.866, 6)];
const posBuss = (t) => {                       // der bussen er, sekunder etter T0
  if (t < 90) return 59.850 + 0.000068 * t;        // ~7,5 m/s
  if (t < 130) return 59.850 + 0.000068 * 90;      // står ved B i 40 s
  return 59.850 + 0.000068 * 90 + 0.000068 * (t - 130);
};
const fiks = (t, dLat = 0) => ({ lat: posBuss(t) + dLat, lon: 10.83, at: T0 + t * S, acc: 10 });
// Til SIDEN for ruta (v1.217.1): fram langs ruta er forsinkelse, ikke at du gikk av.
const side = (t, dLon) => ({ lat: posBuss(t), lon: 10.83 + dLon, at: T0 + t * S, acc: 10 });
const kand = (linje, kallene, pos) => (spor) => ({ nøkkel: 'sj' + linje, linje,
  call: { serviceJourney: { id: 'sj' + linje, estimatedCalls: kallene } },
  forventet: spor.map(f => ({ at: f.at, lat: pos((f.at - T0) / S), lon: 10.83 })) });
const B76 = kand('76', BUSS, posBuss);
// T-banen er et annet sted (1 km øst), med en stasjon nærmere enn bussens neste stopp.
const T3 = (spor) => ({ nøkkel: 'sj3', linje: '3', call: { serviceJourney: { id: 'sj3', estimatedCalls: [kall('TBANE', 59.857, 3)] } },
  forventet: spor.map(f => ({ at: f.at, lat: f.lat, lon: 10.85 })) });

/** Én tur, tikk for tikk. Gir overskriftens stopp hvert tikk, gammelt og nytt. */
function tur(fikser, fart) {
  let lås = null; const gammel = [], ny = [], hendelser = [];
  for (let i = 3; i < fikser.length; i++) {
    const spor = fikser.slice(Math.max(0, i - 11), i + 1), nå = spor[spor.length - 1].at;
    const dom = ombord({ spor, fartMS: fart(i), kandidater: [B76(spor), T3(spor)] });
    const fri = stoppPåLinja(dom, nå, []);
    gammel.push(fri ? fri.stop.id : 'NÆRMESTE=TBANE');
    const r = oppdaterLås(lås, { låstK: lås ? B76(spor) : null, vinner: dom.kind === 'ombord' ? dom.kandidater[0] : null,
      fartMS: fart(i), spor, nå });
    if (r.hendelse) hendelser.push(r.hendelse);
    lås = r.lås;
    ny.push(lås ? 'BUSS' : (fri ? fri.stop.id : 'NÆRMESTE=TBANE'));
  }
  return { gammel, ny, hendelser, lås };
}

const FIKSER = Array.from({ length: 36 }, (_, i) => fiks(i * 5));          // 3 min, hvert 5. sekund
const FART = (i) => (i * 5 >= 90 && i * 5 < 130 ? 0 : 7.5);

describe('en busstur med stopp ved holdeplassen', () => {
  it('før-bildet: uten lås faller overskriften til T-banen når bussen står', () => {
    expect(tur(FIKSER, FART).gammel).toContain('NÆRMESTE=TBANE');
  });
  it('med lås: aldri T-banen etter at bussen er låst', () => {
    const { ny, hendelser } = tur(FIKSER, FART);
    const fra = ny.indexOf('BUSS');
    expect(fra).toBeGreaterThanOrEqual(0);
    expect(ny.slice(fra).every(x => x === 'BUSS')).toBe(true);
    expect(hendelser).toEqual(['låst']);
  });
});

describe('låsen slippes når den skal', () => {
  const låst = () => ({ k: B76([fiks(0)]), stilleFra: null });
  it('du går av: sporet går bort fra bussen i over et minutt', () => {
    const spor = Array.from({ length: 14 }, (_, i) => side(60 + i * 5, 0.003 + i * 0.00001));   // ~450 m til siden
    const nå = spor[spor.length - 1].at;
    expect(oppdaterLås(låst(), { låstK: B76(spor), fartMS: 1.2, spor, nå }).hendelse).toBe('sluppet:brudd');
  });
  it('én dårlig fiks slipper den ikke', () => {
    const spor = [fiks(60), fiks(65), fiks(70), fiks(75, 0.004)];
    expect(oppdaterLås(låst(), { låstK: B76(spor), fartMS: 7, spor, nå: spor[3].at }).lås).not.toBeNull();
  });
  it('stille lenger enn tre minutter: sluppet', () => {
    const l1 = oppdaterLås(låst(), { fartMS: 0, spor: [], nå: T0 + 10 * S }).lås;
    expect(oppdaterLås(l1, { fartMS: 0, spor: [fiks(100)], nå: T0 + 10 * S + LÅS_STOPP_MS + 1 }).hendelse).toBe('sluppet:stille');
  });
  it('stille lenger enn tre minutter LANGT FRA et stopp (kø, tunnel): holdes — avstigning skjer ved holdeplass', () => {
    const langt = [{ lat: 59.853, lon: 10.83, at: T0 + 10 * S, acc: 10 }];   // midt mellom A og B
    const l1 = oppdaterLås(låst(), { fartMS: 0, spor: langt, nå: T0 + 10 * S }).lås;
    expect(oppdaterLås(l1, { fartMS: 0, spor: langt, nå: T0 + 10 * S + LÅS_STOPP_MS + 1 }).lås).not.toBeNull();
    const lang = { k: { nøkkel: 'x', linje: '76', call: { serviceJourney: { estimatedCalls: [kall('A', 59.850, 0), kall('B', 59.856, 2), kall('C', 59.866, 40)] } } }, stilleFra: T0 + 10 * S, kilde: 'sikker' };
    expect(oppdaterLås(lang, { fartMS: 0, spor: langt, nå: T0 + 10 * S + 15 * 60 * S + 1 }).hendelse).toBe('sluppet:stille');   // hard grense: ikke ombord for alltid
  });
  it('brudd langt fra et stopp (omkjøring): holdes til den harde grensen', () => {
    const omkjøring = Array.from({ length: 14 }, (_, i) => ({ lat: 59.853, lon: 10.83 + 0.008 + i * 0.0002, at: T0 + (60 + i * 5) * S, acc: 10 }));
    const nå = omkjøring.at(-1).at;
    expect(oppdaterLås(låst(), { låstK: B76(omkjøring), fartMS: 1.2, spor: omkjøring, nå }).lås).not.toBeNull();
  });
  it('stille kortere: holdes', () => {
    const l1 = oppdaterLås(låst(), { fartMS: 0, spor: [], nå: T0 + 10 * S }).lås;
    expect(oppdaterLås(l1, { fartMS: 0, spor: [], nå: T0 + 10 * S + LÅS_STOPP_MS - 1 }).lås).not.toBeNull();
  });
  it('ved endestasjonen: sluppet', () => {
    expect(oppdaterLås(låst(), { fartMS: 7, spor: [], nå: T0 + 7 * 60 * S }).hendelse).toBe('sluppet:ende');
  });
  it('tersklene', () => {
    expect(LÅS_BRUDD_MS).toBe(60_000);
    expect(OMBORD_MAKS_AVVIK_M).toBe(150);
  });
});

describe('koblingen', () => {
  const s = require('node:fs').readFileSync('src/views/auto.js', 'utf8');
  it('«du er ved» bruker låsen', () => {
    expect(s).toContain('påLinja: _autoTavle ? null : _påLinjaMedLås(nåW)');
    expect(s).toMatch(/const r = oppdaterLås\(_lås, \{ låstK, vinner/);
  });
  it('låst er i fart, også når bussen står', () => {
    expect(s).toContain('return { påLinja, lås, fart: !!gpsFart || !!lås, følger: true };');
  });
});

// Funnet av funksjonsrutene (v1.216.2): to korte opphold ved stopp som
// ligger tett, ble til sammen regnet som at du gikk av.
describe('to stopp tett: låsen holder', async () => {
  const { sisteAvviksrekke } = await import('../src/api/ombordLaas.js');
  const låst = () => ({ k: B76([fiks(0)]), stilleFra: null });
  // Bort 20 s ved ett stopp, på turen 30 s, bort 20 s ved det neste.
  const spor = [side(0, 0.008), side(10, 0.008), side(20, 0.008), fiks(30), fiks(40), fiks(50), side(60, 0.008), side(70, 0.008)];
  it('bare den siste sammenhengende rekka teller', () => {
    expect(sisteAvviksrekke(B76(spor), spor)).toHaveLength(2);
  });
  it('og den slipper ikke låsen', () => {
    expect(oppdaterLås(låst(), { låstK: B76(spor), fartMS: 0, spor, nå: spor.at(-1).at }).lås).not.toBeNull();
  });
});

// Rapportert: låsen slapp når T-banen, bussen eller trikken forlot en
// stasjon. Avviket ble målt mot turens punkt i rutetiden, og en forsinket
// tur lå hundrevis av meter «foran» deg på samme strekning.
describe('forsinket fra stasjonen: låsen holder', async () => {
  const { avstandTilRute } = await import('../src/api/ombordLaas.js');
  // Bussen går 90 s for sent: du er der bussen var 90 s tidligere.
  const sen = (t) => ({ lat: posBuss(Math.max(0, t - 90)), lon: 10.83, at: T0 + t * S, acc: 10 });
  it('på ruta er ikke avvik, uansett hvor langt bak rutetiden', () => {
    expect(avstandTilRute(BUSS.map(c => ({ lat: c.quay.latitude, lon: c.quay.longitude })), sen(200))).toBeLessThan(5);
  });
  it('låst gjennom en hel forsinket tur', () => {
    let lås = { k: B76([sen(0)]), kilde: 'sikker', stilleFra: null }; const hendelser = [];
    for (let t = 60; t <= 300; t += 5) {
      const spor = Array.from({ length: 12 }, (_, i) => sen(t - (11 - i) * 5));
      // Det lange sporet, som appen gir låsen: én fiks per 20 s.
      const lang = Array.from({ length: 6 }, (_, i) => sen(Math.max(0, t - (5 - i) * 20)));
      // Står den (ekstra lenge ved stasjonen), er farten 0, og det er da
      // punktet i rutetiden løper fra deg.
      const fart = sen(t).lat === sen(t - 5).lat ? 0 : 7.5;
      const r = oppdaterLås(lås, { låstK: B76(spor), fartMS: fart, spor, lang, nå: T0 + t * S });
      if (r.hendelse) hendelser.push(r.hendelse);
      lås = r.lås || lås;
    }
    expect(hendelser).toEqual([]);
  });
});

describe('en annen linje fra samme stasjon', () => {
  it('tar ikke over et gjett så lenge du er på din egen rute', () => {
    const spor = Array.from({ length: 12 }, (_, i) => fiks(100 + i * 5));
    const annen = { ...T3(spor), nøkkel: 'sjANNEN', call: { serviceJourney: { id: 'sjA', estimatedCalls: [kall('X', 59.9, 9)] } } };
    const r = oppdaterLås({ k: B76(spor), kilde: 'gjettet', stilleFra: null }, { låstK: B76(spor), vinner: annen, vinnerKilde: 'sikker', fartMS: 7.5, spor, nå: spor.at(-1).at });
    expect(r.lås.k.nøkkel).toBe('sj76');
  });
});

describe('å gå av', () => {
  const bort = Array.from({ length: 14 }, (_, i) => side(60 + i * 5, 0.003 + i * 0.00001));
  it('med det korte sporet alene (12 s) kunne bruddet aldri skje; med det lange skjer det', () => {
    const kort = bort.slice(-3);
    expect(oppdaterLås({ k: B76(kort), kilde: 'sikker', stilleFra: null }, { låstK: B76(kort), fartMS: 1.3, spor: kort, nå: kort.at(-1).at }).lås).not.toBeNull();
    expect(oppdaterLås({ k: B76(kort), kilde: 'sikker', stilleFra: null }, { låstK: B76(kort), fartMS: 1.3, spor: kort, lang: bort, nå: bort.at(-1).at }).hendelse).toBe('sluppet:brudd');
  });
  it('i gangfart, bort fra ruta i over et minutt: sluppet', () => {
    expect(oppdaterLås({ k: B76(bort), kilde: 'sikker', stilleFra: null }, { låstK: B76(bort), fartMS: 1.3, spor: bort, nå: bort.at(-1).at }).hendelse).toBe('sluppet:brudd');
  });
  it('i kjørefart utenfor ruta (grov linje i en sving): holdes', () => {
    expect(oppdaterLås({ k: B76(bort), kilde: 'sikker', stilleFra: null }, { låstK: B76(bort), fartMS: 9, spor: bort, nå: bort.at(-1).at }).lås).not.toBeNull();
  });
});

describe('koblingen i auto-reise', () => {
  it('låsen får det lange sporet til bruddet', () => {
    const s = require('node:fs').readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/oppdaterLås\(_lås, \{[^}]*lang: state\.posTrailLang, nå \}\)/);
  });
});

describe('ukjent fart er ikke stillstand (v1.218.452)', () => {
  const låst = () => ({ k: B76([fiks(0)]), stilleFra: null });
  it('REPRODUKSJON: ukjent fart (ingen fersk fiks) starter ikke stoppklokka og slipper ikke låsen', () => {
    const l1 = oppdaterLås(låst(), { fartMS: null, spor: [], nå: T0 + 10 * S }).lås;
    expect(l1.stilleFra).toBeNull();
    const r = oppdaterLås(l1, { fartMS: null, spor: [], nå: T0 + 10 * S + LÅS_STOPP_MS + 1 });
    expect(r.hendelse).toBeNull(); expect(r.lås).not.toBeNull();
  });
  it('kjent stillstand slipper den som før; ukjent fart etterpå nullstiller klokka (ingen kjent stillstand nå)', () => {
    const l1 = oppdaterLås(låst(), { fartMS: 0, spor: [], nå: T0 + 10 * S }).lås;
    expect(l1.stilleFra).toBe(T0 + 10 * S);
    expect(oppdaterLås(l1, { fartMS: 0, spor: [fiks(100)], nå: T0 + 10 * S + LÅS_STOPP_MS + 1 }).hendelse).toBe('sluppet:stille');
    const l2 = oppdaterLås(l1, { fartMS: null, spor: [], nå: T0 + 20 * S }).lås;
    expect(l2.stilleFra).toBeNull();
  });
  it('bruddet (du gikk av) krever kjent, lav fart — ukjent fart slipper ikke', () => {
    const spor = Array.from({ length: 14 }, (_, i) => side(60 + i * 5, 0.003 + i * 0.00001));
    const nå = spor[spor.length - 1].at;
    expect(oppdaterLås(låst(), { låstK: B76(spor), fartMS: 1.2, spor, nå }).hendelse).toBe('sluppet:brudd');
    const ukjent = oppdaterLås(låst(), { låstK: B76(spor), fartMS: null, spor, nå });
    expect(ukjent.hendelse).not.toBe('sluppet:brudd'); expect(ukjent.lås).not.toBeNull();
  });
  it('en lås fra brukerens valg («reise») er uberørt av fart', () => {
    const r = oppdaterLås({ k: B76([fiks(0)]), kilde: 'reise', stilleFra: null }, { fartMS: null, spor: [], nå: T0 + 10 * S + LÅS_STOPP_MS + 1 });
    expect(r.lås && r.lås.kilde).toBe('reise');
  });
});
