// Reise: den felles visningsmodellen. Alle sju situasjoner, «neste handling» først, ærlig om hva vi ikke vet, og nøkkelen som styrer re-tegning.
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
const med = (nå, o = {}) => ({ jny, fase: reiseFase(legs, nå), ...o });

describe('alle sju situasjoner har neste handling, kart, forløp og alternativer', () => {
  it('DISCOVER: beste avgang du rekker er neste handling, med gangtid og «du rekker den»', () => {
    const m = modell({ discover: disc() }, t(0)); expect(m.situasjon).toBe(S.DISCOVER); expect(m.neste.tittel).toMatch(/Buss 300 mot Jernbanetorget om 8 min/); expect(m.neste.under).toMatch(/Ca\. 4 min å gå til Bogerud/); expect(m.neste.under).toMatch(/Du rekker den/); expect(m.neste.knapper[0].id).toBe('velg'); expect(m.hode.datagrunnlag).toBeNull();   // ingen aktiv reise: ingen «sanntid/rutetid»-brikke
    expect(m.alternativer.rader.map(r => r.id)).toEqual(['a', 'b']); expect(m.hode.etikett).toBe('Finn en reise');
  });
  it('SELECTED: valgt reise med avgangstid, gangtid, spor, ankomst og «Start reisen»; hele ruten i forløpet', () => {
    const m = modell({ valgt, discover: disc() }, t(0)); expect(m.situasjon).toBe(S.SELECTED); expect(m.neste.tittel).toMatch(/Buss 300 mot Jernbanetorget 10:08/); expect(m.neste.under).toMatch(/4 min å gå til Bogerud/); expect(m.neste.fakta[0]).toEqual({ etikett: 'spor', verdi: 'B' });   // ENDRET MED VILJE: sporet står i fakta-raden, ikke inne i setningen expect(m.neste.under).toMatch(/ankommer 10:28/);
    expect(m.neste.knapper.map(k => k.id)).toEqual(['start', 'avvelg']); expect(m.forløp.stopp.map(s => s.navn)).toEqual(['Bogerud', 'Helsfyr']); expect(m.forløp.ankomst).toBe('10:28'); expect(m.alternativer.rader).toHaveLength(1);
  });
  it('APPROACHING: «Gå til …» med gangtid, avgangstid, spor og om brukeren rekker den; hele reisen i forløpet', () => {
    const m = modell(med(t(0), { valgt }), t(0)); expect(m.situasjon).toBe(S.APPROACHING); expect(m.neste.tittel).toBe('Gå til Bogerud'); expect(m.neste.under).toMatch(/ca\. 4 min å gå/); expect(m.neste.under).toMatch(/10:06/); expect(m.neste.fakta[0]).toEqual({ etikett: 'spor', verdi: 'B' });   // ENDRET MED VILJE: sporet står i fakta-raden, ikke inne i setningen expect(m.neste.under).toMatch(/Du rekker den/); expect(m.forløp.rader).toHaveLength(2);
  });
  it('APPROACHING uten valgt-objekt (gjenopprettet reise): alternativene er de andre avgangene nær deg, uten den du har startet med', () => {
    const m = modell(med(t(0), { discover: disc() }), t(0)); expect(m.situasjon).toBe(S.APPROACHING); expect(m.alternativer.tittel).toBe('Andre avganger'); expect(m.alternativer.rader.map(r => r.id)).toEqual(['a', 'b']);   // 10:08 og 10:15 er ikke reisens egen avgang (10:06)
    const alle = modell(med(t(0), { discover: { ...disc(), stopp: [{ ...stopp[0], rader: [rad('x', 6)] }] } }), t(0)); expect(alle.alternativer.rader).toEqual([]);   // reisens egen avgang (10:06 mot Jernbanetorget) filtreres bort
  });
  it('ONBOARD: neste stopp, stopp igjen, hvor du går av, bekreftelse, og aktiv etappe fremhevet', () => {
    const m = modell(med(t(10), { fremdrift: { next: 'Ryen', left: 3 } }), t(10)); expect(m.situasjon).toBe(S.ONBOARD); expect(m.neste.tittel).toBe('Neste stopp: Ryen'); expect(m.neste.under).toMatch(/3 stopp igjen/); expect(m.neste.under).toMatch(/Bytt på Helsfyr 10:20/); expect(m.forløp.rader.map(r => r.status)).toEqual(['aktiv', 'kommer']);
  });
  it('TRANSFER: hvor du går av/bytter, neste transportmiddel, spor, gangforbindelse og overgangstid', () => {
    const m = modell(med(t(22)), t(22)); expect(m.situasjon).toBe(S.TRANSFER); expect(m.neste.tittel).toBe('Bytt til T-bane 5 mot Vestli'); expect(m.neste.under).toMatch(/Går 10:25 \(om 3 min\)/); expect(m.neste.fakta[0]).toEqual({ etikett: 'spor', verdi: '2' });   // ENDRET MED VILJE: sporet står i fakta-raden expect(m.neste.under).toMatch(/3 min gange mellom stoppene/); expect(m.alternativer.tittel).toBe('Hvis byttet ikke går');
  });
  it('TRANSFER med knapp overgang (<2 min) advarer; «blisittende» sier bli sittende', () => {
    const m = modell(med(t(24)), t(24)); expect(m.neste.under).toMatch(/Knapp overgang/); expect(m.neste.tone).toBe('varsel');
    const l2 = [{ ...legs[0], blisittende: true }, legs[1]]; const m2 = modell({ jny: { ...jny, legs: l2 }, fase: reiseFase(l2, t(22)) }, t(22)); expect(m2.neste.tittel).toMatch(/^Bli sittende/);
  });
  it('ARRIVING: gå av, stopp igjen, gjenstående gang og ankomsttid', () => {
    const m = modell(med(t(37), { fremdrift: { next: 'Jernbanetorget', left: 1 } }), t(37)); expect(m.situasjon).toBe(S.ARRIVING); expect(m.neste.tittel).toBe('Gå av på Jernbanetorget'); expect(m.neste.under).toMatch(/1 stopp igjen/); expect(m.neste.under).toMatch(/Ankomst 10:40/); expect(m.neste.tone).toBe('varsel');
  });
  it('COMPLETED: «Du er framme», beregnet vs bekreftet ankomst, mulighet til ny reise, reisemuligheter herfra', () => {
    const m = modell(med(t(45), { discover: disc() }), t(45)); expect(m.situasjon).toBe(S.COMPLETED); expect(m.neste.tittel).toBe('Du er framme!'); expect(m.neste.klokke).toBe('10:40'); expect(m.neste.sted).toBe('Jernbanetorget'); expect(m.neste.under).toMatch(/^Jernbanetorget · kl\. 10:40\. Ankomsten er beregnet etter rutetid, ikke bekreftet/); expect(m.neste.knapper[0]).toMatchObject({ id: 'ny', tekst: 'Finn neste reise' }); expect(m.neste.utforsk.map(u => u.id)).toEqual(['utforsk-pakker', 'utforsk-rute']); expect(m.alternativer.tittel).toBe('Reisemuligheter herfra');
    const b = modell(med(t(45), { avstigningBekreftet: true }), t(45)); expect(b.neste.under).toMatch(/Avstigning bekreftet\.$/);
  });
  it('UNKNOWN: aktiv reise uten tider sier at vi ikke vet hvor du er i den (ingen falsk fase)', () => {
    const uten = [{ ...legs[0], depTime: null }]; const m = modell({ jny: { ...jny, legs: uten }, fase: reiseFase(uten, t(5)) }, t(5)); expect(m.situasjon).toBe(S.UNKNOWN); expect(m.neste.tittel).toMatch(/vi vet ikke hvor du er/);
  });
});

describe('neste handling er alltid først og tydeligst; rekkefølge og vekt følger situasjonen', () => {
  it('kartet står rett etter «hode» og arket («neste») rett etter kartet i alle situasjoner; alle fem komponenter er med', () => {
    for (const k of Object.keys(REKKEFØLGE)) { expect(REKKEFØLGE[k].slice(0, 3)).toEqual(['hode', 'kart', 'neste']); expect([...REKKEFØLGE[k]].sort()).toEqual(['alternativer', 'forløp', 'hode', 'kart', 'neste']); expect(VEKT[k]).toBeTruthy(); }
  });
  it('rekkefølgen etter arket skifter: alternativene før forløpet i Finn og Ferdig, forløpet før alternativene ellers; vekten skiller kart og forløp', () => { expect(REKKEFØLGE.DISCOVER.indexOf('alternativer')).toBeLessThan(REKKEFØLGE.DISCOVER.indexOf('forløp')); expect(REKKEFØLGE.ONBOARD.indexOf('forløp')).toBeLessThan(REKKEFØLGE.ONBOARD.indexOf('alternativer')); expect(VEKT.APPROACHING.kart).toBe('stor'); expect(VEKT.ONBOARD.forløp).toBe('stor'); });
  it('modellen bærer rekkefølge og vekt for situasjonen', () => { const m = modell(med(t(10)), t(10)); expect(m.rekkefølge).toEqual(REKKEFØLGE.ONBOARD); expect(m.vekt).toEqual(VEKT.ONBOARD); });
});

describe('ærlighet: hva vi ikke vet', () => {
  it('grå/utløpt posisjon: aldri «rekker ikke» eller «rekker»; teksten sier at vi ikke vet', () => {
    for (const p of [pos({ kind: 'gammel', usable: false, grå: true }), pos({ kind: 'avslatt', usable: false, grå: true }), null]) {
      const m = modell(med(t(0), { valgt, posisjon: p }), t(0)); expect(m.neste.under).not.toMatch(/Du rekker/); expect(m.neste.under).toMatch(/Vi vet ikke/); expect(m.neste.tone).toBe('ukjent');
      const d = modell({ discover: disc(), posisjon: p }, t(0)); expect(d.neste.under || '').not.toMatch(/Du rekker/);
    }
  });
  it('rekker ikke: sier det og peker på neste avgang', () => { const v = { ...valgt, avgangMs: t(3) }; const m = modell({ valgt: v, discover: disc() }, t(0)); expect(m.neste.under).toMatch(/Du rekker ikke denne/); expect(m.neste.tone).toBe('varsel'); });
  it('ombord: «om bord» sies bare når det er bekreftet; «ombord-tvil» og manglende signal sier «trolig»/«etter rutetid»', () => {
    expect(modell(med(t(10), { ombord: 'ombord' }), t(10)).neste.under).toMatch(/Du er om bord/); expect(modell(med(t(10), { ombord: 'ombord-tvil' }), t(10)).neste.under).toMatch(/Du er trolig om bord/); expect(modell(med(t(10)), t(10)).neste.under).toMatch(/Om bord etter rutetid/); expect(modell(med(t(10)), t(10)).neste.under.match(/etter rutetid/g)).toHaveLength(1);   // ikke sagt to ganger
    expect(modell(med(t(10), { ombord: 'ombord-tvil' }), t(10)).hode.status).toEqual(['usikker']);
  });
  it('sanntid: fersk gir «sanntid», alt annet «etter rutetid» (forsinket/manglende sanntid)', () => {
    expect(modell(med(t(10), { sanntid: 'fersk' }), t(10)).neste.under).toMatch(/sanntid/); for (const s of ['gammel', 'tapt', 'borte', 'frakoblet', null]) { const m = modell(med(t(10), { sanntid: s }), t(10)); expect(m.neste.under).toMatch(/etter rutetid/); expect(m.hode.datagrunnlag).toBe('rutetid'); }
  });
  it('DISCOVER uten posisjon, under henting, ved feil og uten avganger sier hva som er situasjonen', () => {
    expect(modell({ discover: { status: 'ingen-posisjon', stopp: [] } }, t(0)).neste.tittel).toBe('Finn din posisjon'); expect(modell({ discover: { status: 'laster', stopp: [] } }, t(0)).neste.tittel).toMatch(/Henter/);
    expect(modell({ discover: { status: 'feil', stopp: [] } }, t(0)).neste.knapper[0].id).toBe('oppdater'); expect(modell({ discover: { status: 'tom', stopp: [] } }, t(0)).neste.tittel).toBe('Ingen avganger like ved');
  });
  it('hypotese om mål er ikke en valgt reise: ingen «valgt»-fakta i hodet', () => { const m = modell({ discover: disc(), hypotese: { mål: 'X' } }, t(0)); expect(m.hode.fakta).toEqual([]); });
  it('valgt reise uten aktiv reise: hodet sier «valgt», ikke «aktiv»', () => { expect(modell({ valgt, discover: disc() }, t(0)).hode.fakta).toEqual(['valgt']); expect(modell(med(t(10)), t(10)).hode.fakta).toEqual(['aktiv']); });
});

describe('gangtid under ett minutt: «du er ved stoppet», aldri «0 min å gå»', () => {
  it('discover, valgt og på vei sier at du er ved stoppet', () => {
    const v0 = { ...valgt, gangMin: 0 }; const d = modell({ discover: { status: 'ok', stopp: [{ ...stopp[0], gangMin: 0 }], mot: [], hjem: [] } }, t(0)); expect(d.neste.under).toMatch(/Du er ved Bogerud/); expect(d.neste.under).not.toMatch(/0 min/);
    expect(modell({ valgt: v0, discover: disc() }, t(0)).neste.under).toMatch(/du er ved Bogerud/); expect(modell(med(t(0), { valgt: v0 }), t(0)).neste.under).toMatch(/du er ved stoppet/); expect(modell(med(t(0), { valgt: v0 }), t(0)).neste.under).not.toMatch(/\b0 min/);
  });
});
describe('utvalg i DISCOVER (fra Tavla og Auto-reise)', () => {
  const r = (id, m, o = {}) => ({ ...rad(id, m), avgangFra: 'Bogerud', gangMin: 4, spor: 'B', gåOm: m - 4, framme: { navn: 'Helsfyr', ms: t(m + 14) }, ...o });
  const utv = (o = {}) => ({ vis: true, aktiv: 'alle', knapper: [{ id: 'alle', tekst: 'alle', linjer: '' }, { id: 'mot', tekst: 'mot sentrum', linjer: '3' }, { id: 'hjem', tekst: 'hjemover', linjer: '' }, { id: 'andre', tekst: 'andre retninger', linjer: '77 5' }], merknad: null, hjemMangler: false, sortering: { tekst: 'T-bane først ⇅', desc: false, meningsfull: true }, ...o });
  const kort = (o = {}) => ({ radId: 'a', navn: 'Helsfyr', framme: t(22), reisetid: '14 min', grunn: 'du pleier hit torsdager rundt nå', vane: true, retning: 'vet-ikke', linje: linje, mot: 'Majorstuen', nesteMs: t(8), spor: '1', gåOm: 4, flere: 2, ...o });
  const d = (o = {}) => ({ status: 'ok', stopp, mot: [], hjem: [], rader: [r('b', 15), r('a', 8)], utvalg: utv(), pleier: [kort()], overskrift: 'andre reisealternativer', ...o });
  it('radene står i adapterens rekkefølge (type først), men «beste» regnes på tid blant dem du rekker', () => {
    const m = modell({ discover: d() }, t(0)); expect(m.alternativer.rader.map(x => x.id)).toEqual(['a', 'b']); expect(m.neste.knapper[0].rad).toBe('a');   // anbefalt (a) står alltid først i lista; resten i adapterens rekkefølge
  });
  it('rad: spor, «gå om n min» / «gå nå» (bare når du rekker den) og «framme hh:mm»', () => {
    const m = modell({ discover: d({ rader: [r('a', 8), r('c', 5, { gåOm: 0 })] }) }, t(0)); const a = m.alternativer.rader.find(x => x.id === 'a'), c = m.alternativer.rader.find(x => x.id === 'c');
    expect(a.spor).toBe('B'); expect(a.gåOm).toBe('gå om 4 min'); expect(a.framme).toBe('framme 10:22'); expect(c.gåOm).toBe('gå nå');
  });
  it('grå/ukjent posisjon: aldri «gå nå»/«gå om» (stillhet er ikke «rekker»)', () => {
    for (const p of [pos({ kind: 'gammel', usable: false, grå: true }), null]) { const m = modell({ discover: d(), posisjon: p }, t(0)); for (const x of m.alternativer.rader) expect(x.gåOm).toBeNull(); for (const k of m.alternativer.pleier.kort) expect(k.gåOm).toBeNull(); }
  });
  it('retningsknapper: aktiv markert, linjene bak, vis=false skjuler dem; merknad og sortering følger med', () => {
    const m = modell({ discover: d({ utvalg: utv({ aktiv: 'mot', merknad: 'skjult i kartets filter: Buss' }) }) }, t(0)); expect(m.alternativer.valg.knapper.filter(k => k.aktiv).map(k => k.id)).toEqual(['mot']); expect(m.alternativer.valg.knapper.find(k => k.id === 'andre').linjer).toBe('77 5');
    expect(m.alternativer.valg.merknad).toBe('skjult i kartets filter: Buss'); expect(m.alternativer.valg.sortering.tekst).toBe('T-bane først ⇅'); expect(modell({ discover: d({ utvalg: utv({ vis: false }) }) }, t(0)).alternativer.valg.vis).toBe(false); expect(modell({ discover: d({ utvalg: null }) }, t(0)).alternativer.valg).toBeNull();
  });
  it('hjemover uten stopp: tom liste forklarer hvorfor (ikke bare «Ingen avganger»)', () => { const m = modell({ discover: d({ rader: [], utvalg: utv({ aktiv: 'hjem', hjemMangler: true }) }) }, t(0)); expect(m.alternativer.tom).toMatch(/Legg til hjemover-stopp i Innstillinger/); });
  it('«dit du pleier nå»: kortene med mål, framme, reisetid, grunn, linje, spor, gå-om og «+2 andre veier»; tittel etter vane; ingen boks uten vaner', () => {
    const m = modell({ discover: d() }, t(0)); const p = m.alternativer.pleier; expect(p.tittel).toBe('Dit du pleier nå'); expect(p.kort[0]).toMatchObject({ id: 'a', navn: 'Helsfyr', framme: 'framme 10:22', reisetid: '14 min', grunn: 'du pleier hit torsdager rundt nå', mot: 'Majorstuen', spor: '1', gåOm: 'gå om 4 min', flere: '+2 andre veier' });
    expect(modell({ discover: d({ pleier: [kort({ vane: false, grunn: 'valgt før', flere: 1 })] }) }, t(0)).alternativer.pleier).toMatchObject({ tittel: 'Steder du har valgt før' }); expect(modell({ discover: d({ pleier: [] }) }, t(0)).alternativer.pleier).toBeNull(); expect(modell({ discover: d({ pleier: undefined }) }, t(0)).alternativer.pleier).toBeNull();
    expect(modell({ discover: d({ pleier: [kort({ flere: 1 })] }) }, t(0)).alternativer.pleier.kort[0].flere).toBe('+1 annen vei');
  });
  it('overskriften følger Auto-reise: «Andre reisealternativer» med kort over, ellers «Reisealternativer»', () => { expect(modell({ discover: d() }, t(0)).alternativer.tittel).toBe('Andre reisealternativer'); expect(modell({ discover: d({ overskrift: 'reisealternativer', pleier: [] }) }, t(0)).alternativer.tittel).toBe('Reisealternativer'); });
  it('nøkkelen endres når retning eller kort endres (DOM må tegnes på nytt), ikke ellers', () => {
    const n = x => modell({ discover: d(x) }, t(0)).nøkkel; expect(n({})).toBe(n({})); expect(n({})).not.toBe(n({ utvalg: utv({ aktiv: 'mot' }) })); expect(n({})).not.toBe(n({ pleier: [] }));
  });
});

describe('fakta-rad i neste handling: SPOR · GÅR · GÅ OM (skimbart, aldri gjettet)', () => {
  const f = m => (m.neste.fakta || []).map(x => `${x.etikett} ${x.verdi}`);
  const r = (id, m, o = {}) => ({ ...rad(id, m), avgangFra: 'Bogerud', gangMin: 4, spor: 'B', gåOm: m - 4, framme: null, ...o });
  const d = (rader) => ({ status: 'ok', stopp, mot: [], hjem: [], rader });
  it('DISCOVER: spor, klokkeslett og gå om fra beste avgang du rekker; sporet står ikke også i setningen', () => {
    const m = modell({ discover: d([r('a', 8)]) }, t(0)); expect(f(m)).toEqual(['spor B', 'går 10:08', 'gå om 4 min']); expect(m.neste.under).not.toMatch(/spor/i); expect(m.neste.under).toMatch(/Ca\. 4 min å gå til Bogerud/);
  });
  it('«gå nå» når du må gå med én gang', () => { expect(f(modell({ discover: d([r('a', 8, { gåOm: 0 })]) }, t(0)))).toEqual(['spor B', 'går 10:08', 'gå nå']); });
  it('uten spor utelates sporet (aldri «spor ?»); uten god posisjon utelates «gå om» (aldri «gå nå» av stillhet)', () => {
    expect(f(modell({ discover: d([r('a', 8, { spor: null })]) }, t(0)))).toEqual(['går 10:08', 'gå om 4 min']);
    for (const p of [pos({ kind: 'gammel', usable: false, grå: true }), null]) expect(f(modell({ discover: d([r('a', 8)]), posisjon: p }, t(0)))).toEqual(['spor B', 'går 10:08']);
  });
  it('SELECTED og APPROACHING: spor og avgangstid (+ gå om), TRANSFER: spor og avgang for neste etappe; ikke lenger inne i setningen', () => {
    const s = modell({ valgt, discover: disc() }, t(0)); expect(f(s)).toEqual(['spor B', 'går 10:08', 'gå om 4 min']); expect(s.neste.under).not.toMatch(/spor B/);
    const a = modell(med(t(0), { valgt }), t(0)); expect(f(a).slice(0, 2)).toEqual(['spor B', 'går 10:06']); expect(a.neste.under).not.toMatch(/spor B/);
    const tr = modell(med(t(22)), t(22)); expect(f(tr)).toEqual(['spor 2', 'går 10:25']); expect(tr.neste.under).not.toMatch(/spor 2/);
  });
  it('ONBOARD og ARRIVING har ingen fakta-rad (ingenting å gå til)', () => { expect(modell(med(t(10)), t(10)).neste.fakta || []).toEqual([]); expect(modell(med(t(37)), t(37)).neste.fakta || []).toEqual([]); });
});

describe('karusell: beste avgang først, så de neste du rekker', () => {
  const r = (id, m, o = {}) => ({ ...rad(id, m), avgangFra: 'Bogerud', gangMin: 4, spor: 'B', gåOm: m - 4, framme: null, ...o });
  const dd = rader => ({ status: 'ok', stopp, mot: [], hjem: [], rader });
  const ids = m => m.neste.kandidater.map(k => k.knapper[0].rad);
  it('kandidatene er radene du rekker, sortert på tid, med beste først; neste er kandidat 1 (uendret kontrakt)', () => {
    const m = modell({ discover: dd([r('c', 20), r('a', 8), r('b', 14), r('x', 2)]) }, t(0)); expect(ids(m)).toEqual(['a', 'b', 'c']);   // x (om 2 min, 4 min å gå) rekkes ikke
    expect(m.neste.knapper[0].rad).toBe('a'); expect(m.neste.kandidater[0].tittel).toBe(m.neste.tittel); expect(m.neste.kandidater[0].fakta).toEqual(m.neste.fakta);
  });
  it('hver kandidat har sin egen fakta-rad (spor, går, gå om) og «Velg denne»', () => {
    const m = modell({ discover: dd([r('a', 8, { spor: 'B' }), r('b', 14, { spor: 'F' })]) }, t(0)); expect(m.neste.kandidater.map(k => k.fakta.map(f => f.verdi))).toEqual([['B', '10:08', 'om 4 min'], ['F', '10:14', 'om 10 min']]); expect(m.neste.kandidater[1].knapper[0].tekst).toBe('Velg denne');
  });
  it('høyst fem kandidater (KARUSELL_MAKS)', () => { expect(KARUSELL_MAKS).toBe(5); const m = modell({ discover: dd([8, 10, 12, 14, 16, 18, 20].map((x, i) => r('r' + i, x))) }, t(0)); expect(ids(m)).toEqual(['r0', 'r1', 'r2', 'r3', 'r4']); });
  it('én kandidat gir ingen karusell (vanlig enkeltkort); ingen avgang du rekker gir «Velg en avgang» uten karusell', () => {
    expect(modell({ discover: dd([r('a', 8), r('x', 2)]) }, t(0)).neste.kandidater).toBeUndefined(); expect(modell({ discover: dd([r('x', 2), r('y', 3)]) }, t(0)).neste.kandidater).toBeUndefined();
  });
  it('uten god posisjon (vet ikke om du rekker): de tidligste avgangene, uten «gå om» og uten «rekker»', () => {
    const m = modell({ discover: dd([r('b', 14), r('a', 8), r('x', 2)]), posisjon: pos({ kind: 'gammel', usable: false, grå: true }) }, t(0)); expect(ids(m)).toEqual(['x', 'a', 'b']); for (const k of m.neste.kandidater) expect((k.fakta || []).map(f => f.etikett)).not.toContain('gå');
  });
  it('nøkkelen endres når kandidatene endres', () => { const n = rader => modell({ discover: dd(rader) }, t(0)).nøkkel; expect(n([r('a', 8), r('b', 14)])).not.toBe(n([r('a', 8), r('c', 15)])); });
});

describe('kartet: synlig som standard (arket ligger over), kan skjules der du velger avgang', () => {
  it('kanSkjules i DISCOVER, SELECTED og COMPLETED; ikke i APPROACHING, ONBOARD, TRANSFER, ARRIVING; aldri skjult som standard', () => {
    const k = m => [m.kart.kanSkjules, m.kart.skjultStandard]; expect(k(modell({ discover: disc() }, t(0)))).toEqual([true, false]); expect(k(modell({ valgt, discover: disc() }, t(0)))).toEqual([true, false]); expect(k(modell(med(t(45)), t(45)))).toEqual([true, false]);
    for (const [inn, nå] of [[med(t(0), { valgt }), t(0)], [med(t(10)), t(10)], [med(t(22)), t(22)], [med(t(37)), t(37)]]) expect(k(modell(inn, nå))).toEqual([false, false]);
  });
});

describe('hodebrikke: én i DISCOVER når posisjonen er god', () => {
  const dd = () => ({ status: 'ok', stopp, mot: [], hjem: [], her: { navn: 'Bogerud', gangMin: 4 } });
  it('god posisjon: bare «Du er ved X · ca. N min å gå» (posisjonsbrikken skjules); dårlig posisjon: begge', () => {
    expect(modell({ discover: dd() }, t(0)).hode.visPosisjon).toBe(false);
    for (const p of [pos({ kind: 'unoyaktig', acc: 180 }), pos({ kind: 'gammel', usable: false, grå: true }), pos({ kind: 'leter', usable: false })]) expect(modell({ discover: dd(), posisjon: p }, t(0)).hode.visPosisjon).toBe(true);
  });
  it('uten stopp-brikke (ingen stopp) og i andre situasjoner står posisjonsbrikken som før', () => {
    expect(modell({ discover: { status: 'tom', stopp: [], mot: [], hjem: [] } }, t(0)).hode.visPosisjon).toBe(true); expect(modell(med(t(10)), t(10)).hode.visPosisjon).toBe(true);
  });
});

describe('posisjonTekst: følgen for brukeren, ikke sensorbeskrivelse', () => {
  it('god, unøyaktig, grå og manglende posisjon', () => {
    expect(posisjonTekst(pos()).tekst).toBe('Du er her'); expect(posisjonTekst(pos({ kind: 'unoyaktig', acc: 180 })).tekst).toBe('Posisjonen er ca. ±180 m'); expect(posisjonTekst(pos({ kind: 'gammel', usable: false, grå: true })).grå).toBe(true);
    expect(posisjonTekst(pos({ kind: 'leter', usable: false })).tekst).toBe('Leter etter posisjonen din'); expect(posisjonTekst(null).grå).toBe(true);
  });
});

describe('nøkkel: bare synlige endringer gir ny tegning', () => {
  it('60 posisjonsfikser med litt variasjon i nøyaktighet og posisjon gir samme nøkkel; en ny minutt-tekst gir ny', () => {
    const nøkler = new Set(); for (let i = 0; i < 60; i++) nøkler.add(modell(med(t(10) + i * 500, { fremdrift: { next: 'Ryen', left: 3 }, posisjon: pos({ acc: 8 + (i % 5) }) }), t(10) + i * 500).nøkkel);
    expect(nøkler.size).toBeLessThanOrEqual(2);   // klokka kan krysse ett minutt i løpet av 30 s; fiksene gjør det ikke
    expect(modell(med(t(10), { fremdrift: { next: 'Ryen', left: 3 } }), t(10)).nøkkel).not.toBe(modell(med(t(11), { fremdrift: { next: 'Ryen', left: 2 } }), t(11)).nøkkel);
  });
});

describe('designet: Anbefalt, reisetid, meter, Direkte og På vei/Ankomst', () => {
  const metadata = (m) => m.alternativer.rader;
  const framme = (id, m, ank) => rad(id, m, { framme: { navn: 'Jernbanetorget', ms: t(ank) } });
  const stoppD = [{ navn: 'Bogerud', gangMin: 6, gangM: 450, gangKilde: 'gangrute', rader: [framme('a', 8, 32), framme('b', 15, 40)] }];
  it('nøyaktig én rad er «Anbefalt», og det er den første du rekker (samme som neste handling)', () => {
    const m = modell({ discover: disc({ stopp: stoppD }) }, t(0)), anb = metadata(m).filter(r => r.anbefalt);
    expect(anb.map(r => r.id)).toEqual(['a']); expect(m.neste.anbefalt).toBe(true);
    expect(m.neste.kandidater.map(k => [k.knapper[0].rad, k.anbefalt])).toEqual([['a', true], ['b', false]]);
  });
  it('en rad du ikke rekker er aldri «Anbefalt» (ikke noe valg uten grunnlag)', () => {
    const m = modell({ discover: disc({ stopp: [{ ...stoppD[0], gangMin: 30, rader: [framme('a', 8, 32)] }] }) }, t(0));
    expect(metadata(m).some(r => r.anbefalt)).toBe(false);
  });
  it('reisetid = ankomst − avgang, og meter fra stoppet; uten ankomst: ingen reisetid (vi vet ikke)', () => {
    const m = modell({ discover: disc({ stopp: stoppD }) }, t(0)), a = metadata(m).find(r => r.id === 'a');
    expect(a.reisetid).toBe('24 min'); expect(a.gangM).toBe(450); expect(a.direkte).toBe(true); expect(m.neste.reisetid).toBe('24 min'); expect(m.neste.framme).toBe('10:32'); expect(m.neste.gangM).toBe(450);
    const u = modell({ discover: disc() }, t(0)); expect(metadata(u)[0].reisetid).toBeNull(); expect(u.neste.reisetid).toBeNull();
  });
  it('valgt: framme, reisetid og meter i neste handling', () => {
    const m = modell({ valgt: { ...valgt, gangM: 450 }, discover: disc() }, t(0));
    expect(m.neste.framme).toBe('10:28'); expect(m.neste.reisetid).toBe('20 min'); expect(m.neste.gangM).toBe(450);
  });
  it('På vei: pille og «Ankomst ca.» fra reisens ankomst; ikke i Finn', () => {
    const m = modell(med(t(2)), t(2)); expect(m.situasjon).toBe(S.APPROACHING); expect(m.hode.pille).toBe('På vei'); expect(m.hode.ankomst).toBe('Ankomst ca. 10:40');
    const d = modell({ discover: disc() }, t(0)); expect(d.hode.pille).toBeNull(); expect(d.hode.ankomst).toBeNull();
  });
  it('pille og «Ankomst ca.» gjelder alle fire reisesituasjonene (på vei, om bord, bytte, nærmer seg), men ikke Valgt eller Ferdig', () => {
    for (const [m, sit] of [[2, S.APPROACHING], [10, S.ONBOARD], [22, S.TRANSFER], [38, S.ARRIVING]]) { const x = modell(med(t(m)), t(m)); expect(x.situasjon).toBe(sit); expect([sit, x.hode.pille, x.hode.ankomst]).toEqual([sit, 'På vei', 'Ankomst ca. 10:40']); }
    const f = modell(med(t(45)), t(45)); expect([f.hode.pille, f.hode.ankomst]).toEqual([null, null]);
  });
  it('nøkkelen endres når anbefalt-valget endres, men ikke av posisjonsstøy', () => {
    const a = modell({ discover: disc({ stopp: stoppD }) }, t(0)).nøkkel, b = modell({ discover: disc({ stopp: stoppD }), posisjon: pos({ acc: 15 }) }, t(0)).nøkkel;
    expect(a).toBe(b);
    const c = modell({ discover: disc({ stopp: [{ ...stoppD[0], rader: [framme('b', 15, 40), framme('a', 8, 32)] }] }) }, t(0)).nøkkel; expect(c).toBe(a);
  });
});

describe('sammenligning pr. transportmiddel og foretrukket modus', () => {
  const tog = (id, m, o = {}) => rad(id, m, { linje: { code: 'R14', bg: '#000', fg: '#fff', mode: 'rail', modus: 'rail' }, mot: 'Lillestrøm', framme: { navn: 'Lillestrøm', ms: t(m + 20) }, ...o });
  const bus = (id, m, o = {}) => rad(id, m, { linje: { ...linje, modus: 'bus' }, framme: { navn: 'Jernbanetorget', ms: t(m + 30) }, ...o });
  const bane = (id, m, o = {}) => rad(id, m, { linje: { code: '3', bg: '#ec700c', fg: '#fff', mode: 'metro', modus: 'metro' }, mot: 'Stortinget', framme: { navn: 'Stortinget', ms: t(m + 25) }, ...o });
  const d = (rader, foretrukket = null) => disc({ foretrukket, stopp: [{ navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde: 'gangrute', rader }] });
  const m = (rader, pref) => modell({ discover: d(rader, pref) }, t(0));
  it('beste avgang pr. modus i fast rekkefølge, den første du rekker (ikke den tidligste); færre enn to moduser gir ingen sammenligning', () => {
    const x = m([bus('b1', 2), bus('b2', 10), bane('m1', 9), tog('t1', 14)]); expect(x.sammenlign.rader.map(r => [r.modus, r.navn, r.id])).toEqual([['metro', 'T-bane', 'm1'], ['bus', 'Buss', 'b2'], ['rail', 'Tog', 't1']]);   // b1 (om 2) rekkes ikke med 4 min gange → b2
    expect(m([bus('b1', 9), bus('b2', 12)]).sammenlign).toBeNull(); expect(MODI.map(a => a[0])).toEqual(['metro', 'tram', 'bus', 'rail', 'water']);
  });
  it('uten foretrukket styrer dagens regel Anbefalt (første du rekker); raden bærer gå om, framme og reisetid', () => {
    const x = m([bus('b1', 9), bane('m1', 12)]); expect(x.neste.anbefalt).toBe(true); expect(x.neste.grunn).toBeNull(); expect(x.sammenlign.foretrukket).toBeNull();
    const r = x.sammenlign.rader.find(a => a.modus === 'metro'); expect(r).toMatchObject({ id: 'm1', reisetid: '25 min', framme: 'framme 10:37', foretrukket: false, anbefalt: false }); expect(x.sammenlign.rader.find(a => a.modus === 'bus').anbefalt).toBe(true);
  });
  it('foretrukket modus styrer Anbefalt (toppkort og rad) selv om en annen avgang går først, og kortet sier hvorfor', () => {
    const x = m([bus('b1', 9), bane('m1', 14)], 'metro'); expect(x.neste.knapper[0].rad).toBe('m1'); expect(x.neste.modus).toBe('metro'); expect(x.neste.grunn).toBe('Foretrukket: T-bane');
    expect(x.alternativer.rader.filter(r => r.anbefalt).map(r => r.id)).toEqual(['m1']); expect(x.sammenlign.rader.filter(r => r.foretrukket).map(r => r.modus)).toEqual(['metro']); expect(x.sammenlign.rader.filter(r => r.anbefalt).map(r => r.modus)).toEqual(['metro']);
  });
  it('foretrukket modus som ikke rekkes (eller ikke finnes) faller tilbake til første du rekker og sier det; ugyldig modus ignoreres', () => {
    const ikke = m([bus('b1', 9), bane('m1', 2)], 'metro'); expect(ikke.neste.knapper[0].rad).toBe('b1'); expect(ikke.neste.grunn).toBe('T-bane rekkes ikke herfra nå – første du rekker');
    const mangler = m([bus('b1', 9), bus('b2', 12)], 'rail'); expect(mangler.neste.knapper[0].rad).toBe('b1'); expect(mangler.neste.grunn).toMatch(/Tog rekkes ikke/);
    const ugyldig = m([bus('b1', 9), bane('m1', 14)], 'ferge'); expect(ugyldig.neste.knapper[0].rad).toBe('b1'); expect(ugyldig.neste.grunn).toBeNull();
  });
  it('uten god posisjon: foretrukket modus bruker den tidligste i modusen (vi vet ikke om du rekker), og sammenligningen viser tidligste pr. modus', () => {
    const inn = { discover: d([bus('b1', 9), bane('m1', 2)], 'metro'), posisjon: pos({ grå: true, usable: true, kind: 'gammel' }) }, x = modell(inn, t(0));
    expect(x.neste.knapper && x.neste.knapper.length ? x.neste.knapper[0].rad : null).toBe('m1');   // tidligste i modusen
  });
  it('nøkkelen endres av foretrukket også når ingenting rekkes (uten Anbefalt/grunn), siden «Foretrekk»-knappen er synlig', () => {
    const lang = (pref) => modell({ discover: disc({ foretrukket: pref, stopp: [{ navn: 'Bogerud', gangMin: 40, gangM: 3000, gangKilde: 'gangrute', rader: [bus('b1', 9), bane('m1', 14)] }] }) }, t(0));
    const a = lang(null), b = lang('metro'); expect(a.neste.grunn).toBeFalsy(); expect(b.neste.grunn).toBeFalsy(); expect(a.sammenlign).toBeTruthy(); expect(a.nøkkel).not.toBe(b.nøkkel);
  });
  it('nøkkelen endres av foretrukket modus og av ny raskeste pr. modus, ikke av posisjonsstøy', () => {
    const a = m([bus('b1', 9), bane('m1', 14)]).nøkkel, b = m([bus('b1', 9), bane('m1', 14)], 'metro').nøkkel, c = m([bus('b1', 9), bane('m1', 15)]).nøkkel;
    expect(a).not.toBe(b); expect(a).not.toBe(c); expect(m([bus('b1', 9), bane('m1', 14)]).nøkkel).toBe(a);
  });
});

describe('TRINN 3b: «anbefalt» i Reise følger valgt kriterium (samme velgAnbefalt som Auto-kort)', () => {
  const kall = (m, ankM) => ({ serviceJourney: { id: 'SJ:' + m, estimatedCalls: [
    { quay: { stopPlace: { id: 'NSR:1', name: 'Bogerud' } }, expectedDepartureTime: new Date(t(m)).toISOString(), aimedDepartureTime: new Date(t(m)).toISOString() },
    { quay: { stopPlace: { id: 'NSR:9', name: 'Mållet' } }, expectedArrivalTime: new Date(t(ankM)).toISOString(), aimedArrivalTime: new Date(t(ankM)).toISOString() }] } });
  const A = rad('a', 5, { call: kall(5, 50) }), B = rad('b', 9, { call: kall(9, 30) });   // A går først, B er framme først
  const D = disc({ stopp: [{ id: 'NSR:1', navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde: 'gangrute', rader: [A, B] }] });
  const valg = (o = {}) => { const n = modell({ discover: D, vanlige: [{ name: 'Mållet' }], ...o }, t(0)).neste; return { id: n.knapper[0].rad }; };
  it('tidligst-framme (standard): B er anbefalt selv om A går først', () => { expect(valg().id).toBe('b'); expect(valg({ optimaliser: 'tidligst-framme' }).id).toBe('b'); });
  it('første-du-rekker: A', () => { expect(valg({ optimaliser: 'første-du-rekker' }).id).toBe('a'); });
  it('mest-margin: B (gå om 5 mot 1)', () => { expect(valg({ optimaliser: 'mest-margin' }).id).toBe('b'); });
  it('uten kjent ankomst (ingen vanlig mål) er standard som før: første du rekker', () => { expect(valg({ vanlige: [] }).id).toBe('a'); });
  it('foretrukket modus begrenser kandidatene, kriteriet velger blant dem', () => {
    const tog = rad('t', 12, { call: kall(12, 40), linje: { code: 'R14', bg: '#000', fg: '#fff', mode: 'rail', modus: 'rail' } });
    const DD = disc({ foretrukket: 'rail', stopp: [{ id: 'NSR:1', navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde: 'gangrute', rader: [A, B, tog] }] });
    expect(modell({ discover: DD, vanlige: [{ name: 'Mållet' }] }, t(0)).neste.knapper[0].rad).toBe('t');
  });
});

describe('TRINN 4: «oppdatert»-tid i Reise (si hva du ikke vet)', () => {
  const alt = (hentet, påNett = true) => modell({ discover: disc({ hentet, påNett }) }, t(0)).alternativer.oppdatert;
  it('ferske tider, gamle tider, frakoblet og ukjent sies ulikt; ukjent hentetid påstår ingenting', () => {
    expect(alt(t(-1))).toMatchObject({ gammel: false }); expect(alt(t(-1)).tekst).toMatch(/^oppdatert \d/);
    expect(alt(t(-5))).toMatchObject({ gammel: true, tekst: 'oppdatert for 5 min siden · trykk ↻' });
    expect(alt(t(-1), false)).toMatchObject({ gammel: true }); expect(alt(t(-1), false).tekst).toMatch(/^frakoblet/);
    expect(alt(null)).toBeNull();
  });
});

describe('TRINN 3c: margintekst på Reises anbefalte kort (samme marginTekst som Auto-kort)', () => {
  const m = (o = {}, gangKilde = 'gangrute') => modell({ buf: 2, discover: disc({ stopp: [{ id: 's', navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde, rader: [rad('a', 9)] }] }), ...o }, t(0)).neste.margin;
  it('rekker med margin: «Går du om N min …»; anslått gangtid og gammel posisjon sies som usikre', () => {
    expect(m()).toMatchObject({ tone: 'ok' }); expect(m().tekst).toMatch(/^Går du om 5 min, rekker du med ca\. 2 min margin/);
    expect(m({}, 'beregnet')).toMatchObject({ tone: 'usikker' });
  });
});

describe('TRINN 4: «avganger du ikke rekker» foldes, slettes ikke', () => {
  const mm = (rader, pos) => modell({ ...(pos ? { posisjon: pos } : {}), discover: disc({ stopp: [{ id: 's', navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde: 'gangrute', rader }] }) }, t(0)).alternativer;
  it('med god posisjon: avgangen om 2 min (4 min gange) står i folden, de du rekker i lista', () => {
    const a = mm([rad('for-tidlig', 2), rad('ok', 9)]); expect(a.rader.map(r => r.id)).toEqual(['ok']); expect(a.ikkeRekker.map(r => r.id)).toEqual(['for-tidlig']);
  });
  it('bare uten-rekke: lista sier det (ikke «ingen avganger»), folden har dem', () => { const a = mm([rad('x', 1)]); expect(a.rader).toEqual([]); expect(a.tom).toMatch(/rekker akkurat nå/); expect(a.ikkeRekker.length).toBe(1); });
  it('uten god posisjon vet vi ikke: ingenting foldes', () => { const a = mm([rad('for-tidlig', 2), rad('ok', 9)], { grå: true, usable: false, kind: 'gammel' }); expect(a.ikkeRekker).toEqual([]); expect(a.rader.length).toBe(2); });
});

describe('TRINN 4: «hvor langt» og kommune/fylke-merke i Reise', () => {
  it('rekkeviddeModell: bare med minst to kategorier å velge mellom; tall før filteret; valgt vises selv om tom', async () => {
    const { rekkeviddeModell } = await import('../../src/views/reise/visningsmodell.js');
    expect(rekkeviddeModell(null)).toBeNull(); expect(rekkeviddeModell({ valgt: null, tall: { lokalt: 5, regionalt: 0, nasjonalt: 0 } })).toBeNull();
    const m = rekkeviddeModell({ valgt: null, tall: { lokalt: 4, regionalt: 2, nasjonalt: 0, ukjent: 1 } });
    expect(m.knapper.map(k => [k.id, k.tekst, k.antall])).toEqual([[null, 'alle', undefined], ['lokalt', 'nært', 4], ['regionalt', 'regionalt', 2]]); expect(m.ukjent).toBe(1);
    expect(rekkeviddeModell({ valgt: 'nasjonalt', tall: { lokalt: 4, regionalt: 0, nasjonalt: 0 } }).knapper.map(k => k.id)).toEqual([null, 'lokalt', 'nasjonalt']);
  });
  it('merket (stedMerke) følger raden til radens modell; uten merke ingen påstand', () => {
    const a = modell({ discover: disc({ rader: [{ ...rad('a', 9), stedMerke: 'Drammen · regionalt' }, rad('b', 12)], stopp: [{ id: 's', navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde: 'gangrute', rader: [] }] }) }, t(0)).alternativer.rader;
    expect(a.find(r => r.id === 'a').merke).toBe('Drammen · regionalt'); expect(a.find(r => r.id === 'b').merke).toBeNull();
  });
});

describe('TRINN 5: etter reisen — «Mot sentrum» og «Hjemover» fra der du står', () => {
  it('COMPLETED viser snarveiene som rader (bare grupper med innhold); DISCOVER har dem som forløp, ikke som snarveier', () => {
    const m = modell(med(t(45), { discover: disc({ mot: [rad('mot1', 50)], hjem: [] }) }), t(45));
    expect(m.situasjon).toBe(S.COMPLETED); expect(m.alternativer.snarveier.map(g => [g.tittel, g.rader.map(r => r.id)])).toEqual([['Mot sentrum', ['mot1']]]);
    expect(modell({ discover: disc({ mot: [rad('mot1', 50)] }) }, t(0)).alternativer.snarveier).toBeUndefined();
  });
});

describe('KOMPAKT DISCOVER (v1.218.472): stopplinje øverst, avgangene som rader', () => {
  const mm = (rader, o = {}) => modell({ discover: disc({ stopp: [{ id: 's', navn: 'Bogerud', gangMin: 4, gangM: 300, gangKilde: o.kilde || 'gangrute', rader }] }), ...o }, t(0));
  it('neste har stopplinje (navn + «N min å gå»), og ingen avviks-linje når alt er greit', () => {
    const m = mm([rad('a', 9)]); expect(m.neste.stopplinje).toMatchObject({ navn: 'Bogerud', gang: '4 min å gå', avvik: null });
  });
  it('avviks-linje bare når marginen er usikker eller stram (anslått gangtid)', () => {
    const m = mm([rad('a', 9)], { kilde: 'beregnet' }); expect(m.neste.stopplinje.avvik).toMatchObject({ tone: 'usikker' });
  });
  it('anbefalt avgang er første rad, selv om en tidligere avgang ikke rekkes; øvrige rader i tidsrekkefølge', () => {
    const m = mm([rad('for-tidlig', 2), rad('a', 9), rad('b', 12)]); expect(m.alternativer.rader.map(r => r.id)).toEqual(['a', 'b']); expect(m.alternativer.rader[0].anbefalt).toBe(true);
  });
  it('«fra <stopp>» står ikke på radene når alle går fra stoppet stopplinja nevner (bare fra et ANNET stopp)', () => {
    const m = mm([rad('a', 9)]); expect(m.alternativer.rader[0].fra).toBeNull();
  });
});
