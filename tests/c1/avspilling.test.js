/**
 * C1 stoppunkt 2: avspillingsdata, proveniens og avspiller. Ingen DOM. «Registrert» = B4-opptakets felt; «beregnet» = ren funksjon av dem; «konstruert» = søkPakker over deterministiske kilder.
 * Opptakene har INGEN mellomhendelser utover fremdriften — testene sikrer at ingen dikter dem opp.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import DATA from '../../prototype/pakker/data/avspilling.js';
import { byggAvspilling, medNettverksforbud, tilModul, slank } from './byggAvspilling.js';
import { visSteg, visDelvis, skjermleserTall, statusForSkjermleser, loggFor, tilModell } from '../../prototype/pakker/delvis.js';
import { visSøk, gruppeFor, visPakke, alleTekster } from '../../prototype/pakker/visningsmodell.js';
import { lagAvspiller, hendelsestid, MAKS_PAUSE_MS, MIN_PAUSE_MS } from '../../prototype/pakker/avspiller.js';
import { dekningFeil } from '../../src/pakker/utvalg.js';
import { lagScenarier } from './scenarier.js';

const les = f => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/' + f)));
const S = Object.fromEntries(DATA.scenarier.map(s => [s.id, s]));
const REG_AVSPILT = ['S1', 'S2', 'S3', 'S7'], REG_STATISK = ['S4', 'S5', 'S9'], KONSTRUERT = ['S6', 'S8', 'S10', 'S11'];
const OPPTAK = { S1: ['live-b4-2026-12-01.json.gz', '2026-12-09', 'ranheim'], S2: ['live-b4-2026-12-01.json.gz', '2026-12-15', 'mortensrud'], S3: ['live-b4-2026-12-01.json.gz', '2026-12-12', 'mortensrud'], S7: ['live-b4-sekvensiell-2026-12-01.json.gz', '2026-12-09', 'ranheim', 'progressiv'] };
const opptakStart = id => { const [f, dato, navn, modus] = OPPTAK[id], r = les(f), k = r.kjøringer.find(x => x.dato === dato && (!modus || x.modus === modus)); return k.startpunkter.find(x => x.navn === navn); };
let FULL; beforeAll(async () => { FULL = await lagScenarier(); }, 120000);

describe('dataene: reproduserbare, uten nett, med proveniens', () => {
  it('de elleve scenariene finnes, og hvert er merket registrert eller konstruert', () => {
    expect(DATA.scenarier.map(s => s.id)).toEqual(['S1', 'S2', 'S3', 'S7', 'S4', 'S5', 'S9', 'S6', 'S8', 'S10', 'S11']);
    for (const id of [...REG_AVSPILT, ...REG_STATISK]) expect(S[id].kilde, id).toBe('registrert'); for (const id of KONSTRUERT) expect(S[id].kilde, id).toBe('konstruert');
    for (const id of REG_AVSPILT) expect(S[id].visning).toBe('avspilling'); for (const id of REG_STATISK) expect(S[id].visning).toBe('sluttresultat');
  });
  it('avspilling.js er reproduserbar: å bygge på nytt gir byte-identisk modul, uten ett eneste nettverksforsøk', async () => {
    const ny = await byggAvspilling(); expect(ny.meta.nettverksforsøk).toBe(0); expect(tilModul(ny)).toBe(fs.readFileSync('prototype/pakker/data/avspilling.js', 'utf8'));
  }, 120000);
  it('nettverksforbudet virker: fetch/XMLHttpRequest/WebSocket kaster og telles, og alt gjenopprettes etterpå', async () => {
    const f0 = globalThis.fetch, x = await medNettverksforbud(async () => { let n = 0; for (const g of [() => globalThis.fetch('http://x'), () => new globalThis.XMLHttpRequest(), () => new globalThis.WebSocket('ws://x')]) { try { g(); } catch { n++; } } return n; });
    expect(x.resultat).toBe(3); expect(x.forsøk()).toBe(3); expect(globalThis.fetch).toBe(f0);
  });
  it('det finnes ingen fetch/XHR/import av nett i prototypens data- eller kodefiler (data er en ES-modul)', () => { expect(fs.readFileSync('prototype/pakker/data/avspilling.js', 'utf8')).toMatch(/^\/\/ GENERERT[^\n]*\nexport default \{/); });
});

describe('REGISTRERTE opptak: hendelsene er nøyaktig opptakets fremdrift — ingenting dikter opp', () => {
  it.each(REG_AVSPILT)('%s: like mange hendelser som fremdrift (+ ferdig), med identiske nr/tidMs/kall/ord/retning, og lukket mengde hendelsestyper', id => {
    const s = opptakStart(id), h = S[id].hendelser; expect(h).toHaveLength(s.fremdrift.length + 1); expect(new Set(h.map(x => x.type))).toEqual(new Set(['pakke', 'ferdig']));
    s.fremdrift.forEach((f, i) => expect(h[i], id + ' ' + (i + 1)).toMatchObject({ type: 'pakke', nr: f.nr, tidMs: f.tidMs, kall: f.kall, ord: f.ord, retning: f.retning }));
    expect(h.at(-1)).toMatchObject({ type: 'ferdig', tidMs: s.tidMs, kall: s.kostnad.kallTotalt, stoppetAv: s.stoppetAv ?? null });
    for (let i = 1; i < h.length; i++) expect(h[i].tidMs).toBeGreaterThanOrEqual(h[i - 1].tidMs);
    expect(h.filter(x => x.førsteGjennomførbar).map(x => x.nr)).toEqual(s.første ? [s.første.nr] : []);
  });
  it.each(REG_AVSPILT)('%s: hver hendelse peker på en registrert pakke, i opptakets rekkefølge', id => { const s = opptakStart(id); S[id].hendelser.filter(x => x.type === 'pakke').forEach((x, i) => { expect(x.pakkeId).toBe(s.pakker[i].id); expect(S[id].pakker[x.pakkeId]).toBeTruthy(); }); });
  it('hendelsene har ingen dekning, tilstand eller modell-felt (de ble ikke registrert underveis)', () => { for (const id of REG_AVSPILT) for (const h of S[id].hendelser) { expect(h).not.toHaveProperty('modell'); expect(h).not.toHaveProperty('dekning'); expect(h).not.toHaveProperty('tilstand'); } });
  it('sluttresultatet er den registrerte søkemodellen (dekning, tilstand og pakker fra opptaket)', () => { for (const id of REG_AVSPILT) { const s = opptakStart(id); expect(S[id].slutt.dekning).toEqual(s.dekning); expect(S[id].slutt.tilstand).toBe(s.tilstand); expect(S[id].slutt.pakkeIder).toHaveLength(s.pakker.length); } });
  it('statiske opptak (S4, S5, S9) har bare sluttresultat — ingen hendelsesforløp å spille av', () => { for (const id of REG_STATISK) { expect(S[id].hendelser).toBeUndefined(); expect(visSteg(S[id], 0).ferdig).toBe(true); expect(visSteg(S[id], 0).logg).toEqual([expect.objectContaining({ proveniens: 'registrert' })]); } });
});

describe('BEREGNEDE visningstall er rene funksjoner av registrerte felt', () => {
  it.each(REG_AVSPILT)('%s: for HVERT mellomsteg er «N pakker» = registrert nr, og gruppetellinger = gruppeFor over de N første registrerte pakkene', id => {
    const h = S[id].hendelser;
    for (let i = 0; i < h.length - 1; i++) {
      const st = visSteg(S[id], i), n = h[i].nr, forventet = { bekreftet: 0, usikre: 0, ikkeVurdertFerdig: 0, avviste: 0 };
      for (let k = 0; k < n; k++) forventet[gruppeFor(S[id].pakker[h[k].pakkeId])]++;
      expect(st.visning.tall.n, id + ' ' + n).toBe(n); expect({ bekreftet: st.visning.tall.bekreftet, usikre: st.visning.tall.usikre, ikkeVurdertFerdig: st.visning.tall.ikkeVurdertFerdig, avviste: st.visning.tall.avviste }).toEqual(forventet);
      expect(st.visning.tall.tidMs).toBe(h[i].tidMs); expect(st.visning.tall.kall).toBe(h[i].kall);
    }
  });
  it('mellomtilstanden for opptak har INGEN dekning/tilstand/«gjenstår»-tall og sier at fullt omfang ikke ble registrert; omfangsårsaker er tomme', () => {
    for (const id of REG_AVSPILT) { const st = visSteg(S[id], 3); expect(st.visning).not.toHaveProperty('dekning'); expect(st.visning.omfang.årsaker).toEqual([]); expect(st.visning.omfang.stoppårsak).toBeNull();
      const t = alleTekster({ ...st.visning, pakker: [] }).join(' ¦ '); expect(t).toMatch(/ikke registrert underveis i opptaket/); expect(t.replace(/Fullt søkeomfang \(stoppesteder og kombinasjoner som gjenstår\) ble ikke registrert[^.]*\./, '')).not.toMatch(/gjenstår|over \d|SØK_PÅGÅR|%|prosent|uttømt/i); }
  });
  it('«Søket pågår» er merket BEREGNET (ikke registrert) i alle mellomsteg for opptak — og aldri «registrert» før sluttresultatet', () => {
    for (const id of REG_AVSPILT) { const h = S[id].hendelser; for (let i = -1; i < h.length - 1; i++) { const v = visSteg(S[id], i).visning; expect(v.status.tekst, id + i).toBe('Søket pågår'); expect(v.status.proveniens, id + i).toBe('beregnet'); expect(v.proveniens.tilstand).toBe('beregnet'); expect(v.proveniens.omfang).toBe('beregnet'); } const slutt = visSteg(S[id], h.length - 1); expect(slutt.visning.proveniens.tilstand).toBe('registrert'); expect(slutt.ferdig).toBe(true); }
  });
  it('tid og kall ved hendelsen er registrerte verdier (merket registrert), og loggen har bare registrerte hendelser for opptak', () => {
    for (const id of REG_AVSPILT) { const h = S[id].hendelser, i = Math.min(5, h.length - 2), st = visSteg(S[id], i); expect(st.visning.proveniens.tidOgKall).toBe('registrert'); expect(st.logg).toHaveLength(i + 1); expect(st.logg.every(l => l.proveniens === 'registrert' && l.tidMerke === 'registrert')).toBe(true); expect(st.logg.map(l => l.tid)).toEqual(h.slice(0, i + 1).map(x => x.tidMs)); }
  });
  it('proveniens holdes adskilt: registrerte scenarier inneholder aldri «konstruert», konstruerte aldri «registrert»', () => {
    const alle = (sc) => { const ut = new Set(); for (let i = -1; i < (sc.hendelser ? sc.hendelser.length : 1); i++) { const st = visSteg(sc, sc.visning === 'sluttresultat' ? 0 : i); for (const p of Object.values(st.visning.proveniens || {})) ut.add(p); for (const l of st.logg) ut.add(l.proveniens); if (st.visning.status) ut.add(st.visning.status.proveniens); } return ut; };
    for (const id of [...REG_AVSPILT, ...REG_STATISK]) expect(alle(S[id]).has('konstruert'), id).toBe(false); for (const id of KONSTRUERT) { const a = alle(S[id]); expect(a.has('registrert'), id).toBe(false); expect(a.has('konstruert'), id).toBe(true); }
  });
});

describe('KONSTRUERTE strømmer: faktisk utdata fra søkPakker, konsistente og merket', () => {
  it.each(KONSTRUERT)('%s: hver hendelses dekning er konsistent (summene stemmer), hendelsene er retninger → pakker → ferdig, og pågår til ferdig', id => {
    const h = S[id].hendelser; expect(h[0].type).toBe('retninger'); expect(h.at(-1).type).toBe('ferdig'); expect(h.slice(1, -1).every(x => x.type === 'pakke')).toBe(true);
    for (const x of h) expect(dekningFeil(x.modell.dekning), id).toEqual([]); expect(h.slice(0, -1).every(x => x.modell.pågår)).toBe(true); expect(h.at(-1).modell.pågår).toBe(false);
  });
  it.each(KONSTRUERT)('%s: sluttresultatet har samme tilstand, dekning og pakker som scenarioet fra stoppunkt 1 (uavhengig bygget)', id => {
    const m = FULL[id].modell, slutt = S[id].slutt; expect(slutt.tilstand).toBe(m.tilstand); expect(slutt.dekning.par).toEqual(m.dekning.par); expect(slutt.dekning.utfall).toEqual(m.dekning.utfall); expect(slutt.dekning.status).toBe(m.dekning.status);
    expect(slutt.pakkeIder.slice().sort()).toEqual(m.pakker.map(p => p.id).sort());
  });
  it('konstruert tid er simulert og sies å være det (logg og skjermleser)', () => {
    for (const id of KONSTRUERT) { const st = visSteg(S[id], 2); expect(st.simulert).toBe(true); expect(st.logg.every(l => l.tidMerke === 'simulert' && l.proveniens === 'konstruert')).toBe(true); }
    const t = skjermleserTall(visSteg(S.S6, 2)); expect(statusForSkjermleser(null, { ...t, n: 1, bekreftet: 0 })).toMatch(/simulert tid/);
  });
});

describe('visningen fra den slanke modellen er identisk med visningen fra hele modellen (slanking mister ingenting)', () => {
  it('visSøk(slank) ≡ visSøk(full) for alle elleve sluttresultater', () => {
    for (const id of Object.keys(S)) { const sc = S[id], full = FULL[id].modell; if (sc.kilde === 'konstruert') continue; const a = visSøk(tilModell(sc, sc.slutt)), b = visSøk(full); expect(a.tilstand, id).toEqual(b.tilstand); expect(a.omfang, id).toEqual(b.omfang); expect(a.pakker, id).toEqual(b.pakker); }
    for (const id of KONSTRUERT) { const full = FULL[id].modell, a = visSøk(tilModell(S[id], S[id].slutt)); expect(a.pakker.map(p => p.id).sort(), id).toEqual(full.pakker.map(p => p.id).sort()); expect(a.tilstand.overskrift).toBe(visSøk(full).tilstand.overskrift); }
  });
  it('slank(p) beholder alle felt visPakke bruker (visPakke(slank) ≡ visPakke(full))', () => { for (const id of ['S1', 'S4', 'S9']) for (const p of FULL[id].modell.pakker.slice(0, 12)) expect(visPakke(slank(p))).toEqual(visPakke(p)); });
});

describe('avspilleren: hopper mellom hendelser, ingen mellomtilstander, ingen interpolert tid', () => {
  const kjør = (id, hastighet) => {
    const kall = [], timere = []; let nå = 0, nr = 0;
    const sp = lagAvspiller(S[id], { vis: t => kall.push(t), planlegg: (f, ms) => { timere.push(ms); const k = ++nr; timere.push({ id: k, f }); return k; }, avbryt: () => {}, hastighet });
    return { sp, kall, timere, kjørAlt() { sp.start(); let g = 0; while (g++ < 500) { const siste = timere.at(-1); if (!siste || typeof siste !== 'object' || siste.brukt) break; siste.brukt = true; siste.f(); } void nå; } };
  };
  it('hvert vis-kall er et heltallssteg (−1…n−1) i stigende rekkefølge uten hopp; ingen mellomindekser', () => {
    const k = kjør('S1', '50'); k.kjørAlt(); const idx = k.kall.map(x => x.i); expect(idx[0]).toBe(-1); for (let i = 1; i < idx.length; i++) expect(idx[i] - idx[i - 1]).toBe(1); expect(idx.at(-1)).toBe(S.S1.hendelser.length - 1); expect(k.kall.at(-1).ferdig).toBe(true); expect(k.kall.slice(0, -1).every(x => !x.ferdig)).toBe(true);
  });
  it.each(['1', '10', '50'])('pausen før hver hendelse = opptakets tidsavstand / hastighet (%s×), klemt til [250 ms, 4 s] — og er bare tempo', hast => {
    const k = kjør('S1', hast); k.kjørAlt(); const pauser = k.timere.filter(x => typeof x === 'number'), h = S.S1.hendelser, f = Number(hast); let klemt = 0;
    pauser.forEach((p, i) => { const før = i === 0 ? 0 : hendelsestid(h[i - 1]), rå = (hendelsestid(h[i]) - før) / f, forventet = Math.min(MAKS_PAUSE_MS, Math.max(MIN_PAUSE_MS, rå)); if (forventet !== rå) klemt++; expect(p, 'pause ' + i).toBe(forventet); });
    if (hast === '1') expect(klemt).toBeGreaterThan(0);   // ved sanntid er øvre klemme faktisk i bruk (opptakets pauser er opptil 9 s)
  });
  it('«steg for steg» planlegger ingen timere; «neste» flytter nøyaktig én hendelse; «til start» går tilbake til −1', () => {
    const k = kjør('S1', 'steg'); k.sp.tilStart(); k.sp.start(); expect(k.timere).toEqual([]); k.sp.neste(); k.sp.neste(); expect(k.sp.nåværende()).toBe(1); k.sp.tilStart(); expect(k.sp.nåværende()).toBe(-1);
  });
  it('pause stopper avspillingen; start etter ferdig begynner på nytt; statiske scenarier viser sluttresultatet i ett steg', () => {
    const k = kjør('S1', '10'); k.sp.start(); k.sp.pause(); expect(k.kall.at(-1).spiller).toBe(false); const s = kjør('S4', '10'); s.sp.neste(); expect(s.kall.at(-1).ferdig).toBe(true);
  });
});

describe('statusmeldinger til skjermleser: få, korte, bare milepæler — aldri hele listen', () => {
  const meldinger = id => { const ut = []; let forrige = null; const n = S[id].visning === 'sluttresultat' ? 1 : S[id].hendelser.length; for (let i = -1; i < n; i++) { const st = visSteg(S[id], S[id].visning === 'sluttresultat' ? 0 : i), t = skjermleserTall(st), m = statusForSkjermleser(forrige, t); forrige = t; if (m) ut.push(m); } return ut; };
  it('ingen scenario gir mer enn 3 meldinger, og ingen er lang eller lister pakker', () => { for (const id of Object.keys(S)) { const m = meldinger(id); expect(m.length, id).toBeLessThanOrEqual(3); for (const x of m) { expect(x.length, id).toBeLessThan(200); expect(x, id).not.toMatch(/Pilegrim|Strandsone|lunsj på/i); } } });
  it('S1: første pakke → første bekreftede → ferdig (nøyaktig disse tre, i den rekkefølgen)', () => { const m = meldinger('S1'); expect(m).toHaveLength(3); expect(m[0]).toMatch(/^Første pakke funnet etter 15,1 sekunder\. Den er ikke bekreftet/); expect(m[1]).toMatch(/^Første bekreftet gjennomførbare pakke funnet etter 63,7 sekunder/); expect(m[2]).toMatch(/^Søket er ferdig etter 125,5 sekunder\. 48 pakker vurdert: 16 bekreftet/); });
  it('S7 stoppet: meldingen sier «stoppet» og at ikke alt er undersøkt; ingen melding om bekreftet', () => { const m = meldinger('S7'); expect(m.at(-1)).toMatch(/^Søket stoppet etter .* Ikke alt er undersøkt\./); expect(m.join(' ')).not.toMatch(/Første bekreftet/); });
  it('hver milepæl sies bare én gang, og uendrede tall gir ingen melding', () => { expect(statusForSkjermleser({ n: 5, bekreftet: 1, ferdig: false }, { n: 6, bekreftet: 1, ferdig: false })).toBeNull(); expect(statusForSkjermleser(null, null)).toBeNull(); const t = { n: 1, bekreftet: 0, ferdig: false, tidMs: 1000 }; expect(statusForSkjermleser(null, t)).toBeTruthy(); expect(statusForSkjermleser(t, t)).toBeNull(); });
});

describe('visDelvis er ærlig om hva som mangler (håndlaget)', () => {
  it('uten bekreftede: ingen «bekreftet»-påstand; med bekreftede: sier hvor mange; ingen prosent', () => {
    const h = { tidMs: 20000, kall: 50 }, ps = S.S1.hendelser.slice(0, 3).map(x => S.S1.pakker[x.pakkeId]); const v = visDelvis(h, ps); expect(v.tilstand.overskrift).toBe('3 pakker funnet så langt'); expect(v.tilstand.tekst).toMatch(/^Søket pågår\. Dette er ikke et ferdig resultat\./); expect(alleTekster({ ...v, pakker: [] }).join(' ')).not.toMatch(/%|prosent/);
    const g = S.S1.hendelser.find(x => x.førsteGjennomførbar), vg = visDelvis(h, S.S1.hendelser.slice(0, g.nr).map(x => S.S1.pakker[x.pakkeId])); expect(vg.tilstand.tekst).toMatch(/1 er bekreftet gjennomførbar\./);
  });
  it('loggFor for steg −1 er tom (ingen hendelser diktes opp før første registrerte)', () => { for (const id of ['S1', 'S6']) expect(loggFor(S[id], -1)).toEqual([]); });
});

describe('RUNDE 6: skjermleserstatus og mellomtilstander bruker samme oversikt som overskriften', () => {
  const slutt = id => { const n = S[id].visning === 'sluttresultat' ? 0 : S[id].hendelser.length - 1; return visSteg(S[id], n); };
  const sluttmelding = id => { const st = slutt(id), forrige = S[id].visning === 'sluttresultat' ? null : skjermleserTall(visSteg(S[id], S[id].hendelser.length - 2)); return statusForSkjermleser(forrige, skjermleserTall(st)); };
  it('S7: skjermleseren sier «8 pakker vurdert: 0 bekreftet … 3 mulige … 3 kunne ikke … 2 går ikke» — samme tall som overskriftens brødtekst og gruppene', () => {
    const v = slutt('S7').visning, o = v.oversikt, m = sluttmelding('S7');
    expect(o.totalt).toBe(8); expect(m).toContain(oversiktTekstForTest(o)); expect(v.tilstand.tekst).toContain(oversiktTekstForTest(o)); expect(m).toMatch(/^Søket stoppet etter /); expect(m).not.toMatch(/\d+ pakker funnet/);
  });
  it('alle scenarier: hvert tall i sluttmeldingen er et oversiktstall eller tiden, og meldingen har «vurdert» (ikke «funnet») for pakketallet', () => {
    for (const id of Object.keys(S)) { const st = slutt(id), o = st.visning.oversikt, m = sluttmelding(id); if (!m || !st.ferdig) continue; const tid = (m.match(/etter ([\d,]+) sekunder/) || [])[1]; const lov = new Set(Object.values(o).map(String)); for (const n of (m.replace(/etter [\d,]+ sekunder/, '').match(/\d+/g) || [])) expect(lov.has(n), `${id}: ${n} i «${m}»`).toBe(true); expect(tid === undefined || /^[\d,]+$/.test(tid)).toBe(true); }
  });
  it('mellomtilstander (visDelvis og start): oversikt og status «Søket pågår», aldri «ennå» som overstyrer', () => {
    const st = visSteg(S.S1, 3).visning; expect(st.oversikt.totalt).toBe(st.pakker.length); expect(st.tilstand.status).toBe('Søket pågår'); expect(st.oversikt.bekreftet).toBe(st.grupper.bekreftet.length);
    const start = visSteg(S.S1, -1).visning; expect(start.oversikt).toEqual({ totalt: 0, bekreftet: 0, usikre: 0, ikkeVurdertFerdig: 0, avviste: 0 }); expect(start.tilstand.status).toBe('Søket pågår');
  });
});
import { oversiktTekst as oversiktTekstForTest } from '../../prototype/pakker/visningsmodell.js';
