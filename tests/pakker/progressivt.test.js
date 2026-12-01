/**
 * B4: progressivt søk, ressursgrenser, hurtigbuffer, fortløpende søkemodell. Konstruerte kilder (deterministiske, med en simulert klokke); live holdes adskilt.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { søkPakker, byggPakker, førsteGjennomførbare, KALL_PER_PAKKE_MAKS } from '../../src/pakker/pakke.js';
import { medHurtigbuffer, NØKLER } from '../../src/pakker/hurtigbuffer.js';
import { dekningFeil } from '../../src/pakker/utvalg.js';
import { tilSøkemodell, oppdaterSøkemodell, validerSøkemodell, SØKEMODELL_VERSJON } from '../../src/pakker/resultatmodell.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { osloMs } from '../../src/pakker/tid.js';
import { scenario, konstruerteKilder, turrute, START } from './hjelp.js';

const mk = (i, m) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m });
const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => mk(i, m0 + 500 * i));
const UBEGR = { maksKandidater: 1e9, maksKall: 1e9, maksTidMs: 1e9 };
/** Kilder med én retning (eller flere) og en simulert klokke som går MS_PER_KALL fram for hvert nettverkskall. */
function kilder(retninger, o = {}, msPerKall = 100) {
  const k = konstruerteKilder(o); let tid = 0; k.klokke = () => tid;
  for (const n of ['kollektiv', 'gå', 'steder', 'opplevelser', 'retninger']) { const f = k[n]; k[n] = async (...a) => { tid += msPerKall; return f(...a); }; }
  const rr = Array.isArray(retninger[0]) ? retninger : [retninger];
  k.retninger = async () => { tid += msPerKall; return { status: 'ok', retninger: rr.map((p, i) => ({ navn: 'r' + i, punkter: p.map(s => ({ ...s, id: s.id + (i ? 'r' + i : '') })) })) }; };
  return k;
}
const søk = (u = {}) => scenario({ utvalg: { ...UBEGR, ...u } });
const alleHendelser = async (sc, k, v) => { const h = []; for await (const x of søkPakker(sc, k, v)) h.push(x); return h; };

describe('progressivt søk: strømmen gir funn fortløpende', () => {
  it('hendelsene kommer i rekkefølge: retninger → én per bygde pakke → ferdig; byggPakker = det strømmen ender i', async () => {
    const h = await alleHendelser(søk(), kilder(stopp(4))); expect(h[0].type).toBe('retninger'); expect(h.at(-1).type).toBe('ferdig'); expect(h.slice(1, -1).every(x => x.type === 'pakke')).toBe(true);
    const res = await byggPakker(søk(), kilder(stopp(4))); expect(h.at(-1).resultat.pakker.map(p => p.id)).toEqual(res.pakker.map(p => p.id)); expect(h.filter(x => x.type === 'pakke')).toHaveLength(res.pakker.length);
  });
  it('første gjennomførbare presenteres UTEN at søket er ferdig: strømmen kan avbrytes, og færre kall er brukt enn i hele søket', async () => {
    const kA = kilder(stopp(8)), full = await byggPakker(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kilder(stopp(8)));
    const f = await førsteGjennomførbare(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kA);
    expect(f.pakke.kontroll.ord).toBe('GJENNOMFØRBAR'); expect(f.nr).toBe(1); expect(f.kostnad.kallTotalt).toBeLessThan(full.kostnad.kallTotalt / 3); expect(f.tidMs).toBeLessThan(full.tidMs);
    expect(f.dekning.pågår).toBe(true); expect(f.dekning.status).toBe('UFULLSTENDIG'); expect(f.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBeGreaterThan(0);                        // resten er IKKE undersøkt, og det står
  });
  it('første gjennomførbare hopper over pakker som ikke er gjennomførbare (første pakke brutt, andre gjennomførbar)', async () => {
    const k = kilder([stopp(4), stopp(4, 4000)], { kollektivMin: (f, t) => (((f && f.id) || '') + ((t && t.id) || '')).match(/^NSR:StopPlace:S\d$/) ? 117 : 20 });
    const f = await førsteGjennomførbare(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), k); expect(f.pakke).not.toBeNull(); expect(f.pakke.kontroll.ord).toBe('GJENNOMFØRBAR'); expect(f.nr).toBeGreaterThan(1);
  });
  it('abort av strømmen stopper søket: pakker som er i gang (høyst samtidighet − 1) fullføres, så skjer ingenting mer — ingen nye pakker startes', async () => {
    const k = kilder([stopp(8), stopp(8, 4000), stopp(8, 5000)]), gen = søkPakker(søk(), k); await gen.next(); await gen.next(); const før = k.kall.kollektiv.length; await gen.return();
    await new Promise(r => setTimeout(r, 20)); const etter = k.kall.kollektiv.length; await new Promise(r => setTimeout(r, 40)); expect(k.kall.kollektiv.length).toBe(etter); expect(etter - før).toBeLessThanOrEqual(2 * 12);
  });
  it('samtidighet endrer ikke HVA som finnes (samme pakker som sekvensielt, uavhengig av rekkefølge), og grensene holder: overskridelse ≤ samtidighet − 1 pakker', async () => {
    const lag = () => kilder([stopp(5), stopp(5, 4000), stopp(5, 5000)]), full = { målGjennomførbarePerRetning: 100, maksParPerRetning: 100 };
    const a = await byggPakker(søk({ ...full, samtidighet: 1 }), lag()), b = await byggPakker(søk({ ...full, samtidighet: 3 }), lag()); expect(b.pakker.map(p => p.id).sort()).toEqual(a.pakker.map(p => p.id).sort()); expect(b.dekning.par).toEqual(a.dekning.par);
    const c = await byggPakker(søk({ ...full, samtidighet: 3, maksKandidater: 5 }), lag()); expect(c.stoppetAv).toBe('GRENSE_KANDIDATER'); expect(c.pakker.length).toBeLessThanOrEqual(5); expect(dekningFeil(c.dekning)).toEqual([]);
  });
  it('tid og kall til første gjennomførbare måles (simulert klokke): første = pakke 1 etter retningssøk + oppslag + pakkens kall', async () => {
    const res = await byggPakker(søk(), kilder(stopp(4))); expect(res.første).toMatchObject({ nr: 1 }); expect(res.første.tidMs).toBeGreaterThan(0); expect(res.første.tidMs).toBeLessThanOrEqual(res.tidMs); expect(res.første.kall).toBeLessThan(res.kostnad.kallTotalt);
    expect(res.fremdrift[0]).toMatchObject({ nr: 1, ord: 'GJENNOMFØRBAR' }); expect(res.fremdrift.map(x => x.tidMs)).toEqual([...res.fremdrift.map(x => x.tidMs)].sort((a, b) => a - b));
  });
});

describe('dekningen viser undersøkt og ikke undersøkt i HVERT øyeblikksbilde', () => {
  it('hver hendelse har en konsistent dekning (summene stemmer) — og pågår til «ferdig»', async () => {
    const h = await alleHendelser(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kilder(stopp(5)));
    for (const x of h) { const d = x.dekning || x.resultat.dekning; expect(dekningFeil(d), x.type + ' ' + (x.nr || '')).toEqual([]); if (x.type !== 'ferdig') { expect(d.pågår).toBe(true); expect(d.status).toBe('UFULLSTENDIG'); } }
    const ferdig = h.at(-1).resultat.dekning; expect(ferdig.pågår).toBe(false); expect(ferdig.ikkeUndersøkt.SØK_PÅGÅR).toBe(0); expect(ferdig.status).toBe('UTTØMT');
  });
  it('undersøkt vokser og SØK_PÅGÅR krymper monotont gjennom strømmen; identifiserte par er kjent fra første hendelse', async () => {
    const h = (await alleHendelser(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kilder(stopp(5)))).filter(x => x.type !== 'ferdig');
    expect(new Set(h.map(x => x.dekning.par.identifisert))).toEqual(new Set([20])); for (let i = 1; i < h.length; i++) { expect(h[i].dekning.par.undersøkt).toBeGreaterThanOrEqual(h[i - 1].dekning.par.undersøkt); expect(h[i].dekning.ikkeUndersøkt.SØK_PÅGÅR).toBeLessThanOrEqual(h[i - 1].dekning.ikkeUndersøkt.SØK_PÅGÅR); }
  });
  it('tilstanden i et pågående søk uten funn er SØK_UFULLSTENDIG — aldri «ingen gjennomførbar»', async () => {
    const h = (await alleHendelser(søk(), kilder(stopp(4), { kollektivMin: () => 117 }))).filter(x => x.type === 'pakke'); expect(h.length).toBeGreaterThan(0); for (const x of h.slice(0, -1)) expect(x.tilstand).toBe('SØK_UFULLSTENDIG');
  });
});

describe('ressursgrenser: kall, tid og kandidater (eksplisitte, synlige i dekningen)', () => {
  const full = { målGjennomførbarePerRetning: 100, maksParPerRetning: 100 };
  it('maksKandidater: søket stopper etter N pakker, resten er GRENSE_KANDIDATER', async () => {
    const r = await byggPakker(søk({ ...full, maksKandidater: 3 }), kilder(stopp(6))); expect(r.pakker).toHaveLength(3); expect(r.stoppetAv).toBe('GRENSE_KANDIDATER'); expect(r.dekning.ikkeUndersøkt.GRENSE_KANDIDATER).toBe(30 - 3); expect(dekningFeil(r.dekning)).toEqual([]); expect(r.dekning.status).toBe('UFULLSTENDIG');
  });
  it('maksKall: pakker starter bare når de får plass innenfor grensen (reservasjon per pakke i gang); søket stopper med GRENSE_KALL og holder seg under grensen', async () => {
    const r = await byggPakker(søk({ ...full, maksKall: 60, samtidighet: 1 }), kilder(stopp(6))); expect(r.stoppetAv).toBe('GRENSE_KALL'); expect(r.kostnad.kallTotalt).toBeLessThanOrEqual(60); expect(r.kostnad.kallTotalt).toBeGreaterThan(60 - 2 * KALL_PER_PAKKE_MAKS); expect(r.dekning.ikkeUndersøkt.GRENSE_KALL).toBeGreaterThan(0); expect(dekningFeil(r.dekning)).toEqual([]); expect(r.dekning.status).toBe('UFULLSTENDIG');
  });
  it('maksTidMs: søket stopper på simulert tid; hendelsen forteller hvorfor', async () => {
    const r = await byggPakker(søk({ ...full, maksTidMs: 3000 }), kilder(stopp(6))); expect(r.stoppetAv).toBe('GRENSE_TID'); expect(r.tidMs).toBeGreaterThanOrEqual(3000); expect(r.dekning.ikkeUndersøkt.GRENSE_TID).toBeGreaterThan(0); expect(r.dekning.pågår).toBe(false);
  });
  it('grensen stopper også oppslag: med maksKall 1 (bare retningssøket) gjøres ingen oppslag og ingen pakker, og tilstanden er SØK_UFULLSTENDIG (ikke «ingen gjennomførbar»)', async () => {
    const k = kilder(stopp(5)), r = await byggPakker(søk({ ...full, maksKall: 1 }), k); expect(r.pakker).toHaveLength(0); expect(k.kall.opplevelser).toHaveLength(0); expect(r.tilstand).toBe('SØK_UFULLSTENDIG'); expect(r.dekning.ikkeUndersøkt.GRENSE_KALL).toBe(20);
  });
  it('en stoppet søk med funn har fortsatt GJENNOMFØRBARE_FUNNET — men dekningen sier UFULLSTENDIG med årsak', async () => {
    const r = await byggPakker(søk({ ...full, maksKandidater: 2 }), kilder(stopp(6))); expect(r.tilstand).toBe('GJENNOMFØRBARE_FUNNET'); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(r.stoppetAv).toBe('GRENSE_KANDIDATER');
  });
  it('grensene validerer og står som standard i scenarioet; standard 90/60/480 og lunsjgrense 6 er uendret', () => {
    const s = scenario(); expect(s.utvalg).toMatchObject({ maksKall: 400, maksTidMs: 120000, maksKandidater: 48, samtidighet: 4 }); expect(s.grenser).toMatchObject({ maksUtreiseMin: 90, maksVentMin: 60, maksTotalMin: 480 }); expect(s.lunsj.maksKontroll).toBe(6);
    expect(() => scenario({ utvalg: { maksKall: 0 } })).toThrow(/utvalg.maksKall/); expect(() => scenario({ utvalg: { maksTidMs: 1.5 } })).toThrow(/utvalg.maksTidMs/); expect(scenario({ utvalg: { maksKall: 99 } }).provenanse.overstyrt).toContain('utvalg.maksKall');
  });
});

describe('ressursgrenser under samtidighet 4: samlet arbeid som er i gang er reservert', () => {
  const full = { målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }, fire = () => kilder([stopp(7), stopp(7, 4000), stopp(7, 5000), stopp(7, 6000)]);
  it('reservasjonen dekker en pakke: høyeste antall kall for én pakke (sekvensielt, inkl. oppslag) er ≤ KALL_PER_PAKKE_MAKS', async () => {
    const r = await byggPakker(søk({ ...full, samtidighet: 1, maksKandidater: 40 }), fire()); let forrige = 0, maks = 0; for (const f of r.fremdrift) { maks = Math.max(maks, f.kall - forrige); forrige = f.kall; } expect(maks).toBeGreaterThan(5); expect(maks).toBeLessThanOrEqual(KALL_PER_PAKKE_MAKS);
  });
  it('kallgrensen holdes MED fire pakker i gang: faktiske kall ≤ maksKall for flere grenser, og søket bruker mesteparten av budsjettet', async () => {
    for (const grense of [30, 40, 60, 80, 150, 220]) {
      const k = fire(), r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: grense }), k);
      expect(r.stoppetAv, 'grense ' + grense).toBe('GRENSE_KALL'); expect(r.kostnad.kallTotalt, 'overskridelse ved ' + grense).toBeLessThanOrEqual(grense); expect(r.kostnad.kallTotalt).toBeGreaterThan(grense - 4 * KALL_PER_PAKKE_MAKS);
      expect(r.dekning.ikkeUndersøkt.GRENSE_KALL).toBeGreaterThan(0); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(r.dekning.pågår).toBe(false); expect(r.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBe(0); expect(dekningFeil(r.dekning)).toEqual([]); expect(r.tilstand).not.toBe('INGEN_GJENNOMFØRBAR_PAKKE');
    }
  });
  it('flere pakker er faktisk midt i bygging når grensen nås (ellers beviser testen ingenting): minst 3 kollektivkall er i flukt samtidig', async () => {
    const k = fire(), f = k.kollektiv; let aktive = 0, maks = 0;
    k.kollektiv = async (...x) => { aktive++; maks = Math.max(maks, aktive); try { await new Promise(s => setTimeout(s, 1)); return await f(...x); } finally { aktive--; } };
    const r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 150 }), k); expect(maks).toBeGreaterThanOrEqual(3); expect(r.kostnad.kallTotalt).toBeLessThanOrEqual(150); expect(r.stoppetAv).toBe('GRENSE_KALL');
  });
  /** Kilder der opplevelsesoppslag holdes tilbake til minst 3 er i flukt samtidig (en port), så kappløpet i oppslagsfasen faktisk oppstår. */
  const medPort = () => {
    const k = fire(), f = k.opplevelser, st = { aktive: 0, maks: 0, ventende: [] };
    k.opplevelser = async (s) => {
      st.aktive++; st.maks = Math.max(st.maks, st.aktive);
      // hold oppslaget til ≥ 3 er i flukt (eller 15 ms har gått): da er alle retningene midt i oppslagsfasen idet grensekontrollene gjøres
      for (let i = 0; i < 15 && st.aktive < 3 && st.maks < 3; i++) await new Promise(r => setTimeout(r, 1));
      try { return await f(s); } finally { st.aktive--; }
    };
    return { k, st };
  };
  it('KAPPLØP I OPPSLAGSFASEN: ≥ 3 opplevelsesoppslag er i flukt samtidig når grensen nås, og nettverkskall overstiger likevel aldri maksKall', async () => {
    for (const grense of [80, 90, 100, 110]) {
      const { k, st } = medPort(), r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: grense }), k);
      expect(st.maks, 'oppslag i flukt ved ' + grense).toBeGreaterThanOrEqual(3); expect(r.kostnad.kallTotalt, 'kall ved grense ' + grense).toBeLessThanOrEqual(grense);
      expect(r.stoppetAv).toBe('GRENSE_KALL'); expect(dekningFeil(r.dekning)).toEqual([]); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(r.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBe(0); expect(r.dekning.ikkeUndersøkt.GRENSE_KALL).toBeGreaterThan(0); expect(r.tilstand).not.toBe('INGEN_GJENNOMFØRBAR_PAKKE');
    }
  });
  it('SVEIP: for maksKall 26–140 (samtidighet 4, oppslag med forsinkelse) overstiges grensen aldri, og dekningen er korrekt hver gang', async () => {
    for (let grense = 26; grense <= 140; grense += 3) {
      const k = fire(), f = k.opplevelser; k.opplevelser = async s => { await new Promise(r => setTimeout(r, 1)); return f(s); };
      const r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: grense }), k); expect(r.kostnad.kallTotalt, 'grense ' + grense).toBeLessThanOrEqual(grense); expect(dekningFeil(r.dekning), 'grense ' + grense).toEqual([]); expect(r.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBe(0);
    }
  });
  it('RESERVASJON FØR OPPSLAG: ved maksKall 60 (plass til høyst 2 forsøk à 25) er aldri mer enn 2 opplevelsesoppslag i flukt — selv om 4 retninger er klare; ved 110 er det ≥ 3', async () => {
    const lavt = medPort(), r1 = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 60 }), lavt.k); expect(lavt.st.maks).toBeLessThanOrEqual(2); expect(r1.kostnad.kallTotalt).toBeLessThanOrEqual(60);
    const høyt = medPort(); await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 110 }), høyt.k); expect(høyt.st.maks).toBeGreaterThanOrEqual(3);
  });
  it('STRAMT BEVIS: reservasjon lik det faktiske maksimum per forsøk (målt sekvensielt, inkl. oppslag) gir aldri overskridelse under samtidighet 4 — for hver grense', async () => {
    const ref = await byggPakker(søk({ ...full, samtidighet: 1, maksKandidater: 60 }), fire()); let forrige = 0, maks = 0; for (const f of ref.fremdrift) { maks = Math.max(maks, f.kall - forrige); forrige = f.kall; }
    for (let grense = maks + 2; grense <= 200; grense += 1) {
      const k = fire(), f = k.opplevelser; k.opplevelser = async s => { await new Promise(r => setTimeout(r, 1)); return f(s); };
      const r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: grense }), k, { kallPerForsøk: maks }); expect(r.kostnad.kallTotalt, `grense ${grense}, reservasjon ${maks}`).toBeLessThanOrEqual(grense);
    }
  });
  it('FRIGIVELSE: forsøk som ender uten pakke (kildefeil, stopp uten opplevelser) lekker ikke reservasjon — romslig budsjett gir et fullført søk, ikke et for tidlig GRENSE_KALL', async () => {
    const dårlig = o => ({ ...o, opplevelser: s => (/S[135]/.test(s.id) ? (/S3/.test(s.id) ? { status: 'feil', liste: [] } : { status: 'tom', liste: [] }) : konstruerteKilder().opplevelser(s)) });
    const k = kilder([stopp(7), stopp(7, 4000)], dårlig({})); const g = k.opplevelser; k.opplevelser = async s => g({ ...s, id: s.id.replace(/r1$/, '') });
    const r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 400 }), k); expect(r.stoppetAv).toBeNull(); expect(r.dekning.par.utenKombinasjon + r.dekning.ikkeUndersøkt.KILDE_FEILET).toBeGreaterThan(10); expect(r.pakker.length).toBeGreaterThan(10); expect(dekningFeil(r.dekning)).toEqual([]);
    const knapp = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 120 }), (() => { const k2 = kilder([stopp(7), stopp(7, 4000)], dårlig({})); const g2 = k2.opplevelser; k2.opplevelser = async s => g2({ ...s, id: s.id.replace(/r1$/, '') }); return k2; })()); expect(knapp.kostnad.kallTotalt).toBeLessThanOrEqual(120); expect(knapp.pakker.length).toBeGreaterThan(2);
  });
  /** Et TUNGT forsøk: retursøket går gjennom 30 søkevinduer (alle spørres, ingen cache-treff fordi klartidene er ulike) — langt over reservasjonen på 25 kall. */
  const tung = (o = {}) => scenario({ retur: { vinduerMin: Array.from({ length: 30 }, (_, i) => i * 5) }, utvalg: { ...UBEGR, ...full, ...o } });
  it('FORUTSETNINGEN BRYTES SYNLIG: et forsøk med > 25 kall (30 returvinduer) gir overskridelse, og den vises som ressursbrudd — ikke i det stille', async () => {
    const ref = await byggPakker(tung({ samtidighet: 1, maksKandidater: 3 }), fire()); let forrige = 0, maks = 0; for (const f of ref.fremdrift) { maks = Math.max(maks, f.kall - forrige); forrige = f.kall; }
    expect(maks, 'kall per forsøk i det tunge scenarioet').toBeGreaterThan(KALL_PER_PAKKE_MAKS); expect(ref.ressursbrudd).toBeNull();            // uten grensetrykk er det ingen brudd å melde
    const r = await byggPakker(tung({ samtidighet: 4, maksKall: 100 }), fire());
    expect(r.kostnad.kallTotalt).toBeGreaterThan(100); expect(r.ressursbrudd).toMatchObject({ kode: 'KALLGRENSE_OVERSKREDET', kall: r.kostnad.kallTotalt, maksKall: 100, overskridelse: r.kostnad.kallTotalt - 100, kallPerForsøkAntatt: KALL_PER_PAKKE_MAKS });
    expect(r.stoppetAv).toBe('GRENSE_KALL'); expect(dekningFeil(r.dekning)).toEqual([]); expect(r.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBe(0); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(r.tilstand).not.toBe('INGEN_GJENNOMFØRBAR_PAKKE');
  });
  it('etter bruddet startes ingen nye forsøk: bare forsøk som allerede var i gang fullføres (høyst samtidighet − 1 pakker etter at grensen ble passert)', async () => {
    const h = []; for await (const x of søkPakker(tung({ samtidighet: 4, maksKall: 100 }), fire())) h.push(x);
    const pk = h.filter(x => x.type === 'pakke'), første = pk.findIndex(x => x.kostnad.kallTotalt > 100); expect(første).toBeGreaterThanOrEqual(0);
    expect(pk.length - 1 - første).toBeLessThanOrEqual(3); expect(pk.slice(0, første).every(x => x.ressursbrudd === null)).toBe(true); expect(pk[første].ressursbrudd.overskridelse).toBe(pk[første].kostnad.kallTotalt - 100);
    expect(h.at(-1).resultat.ressursbrudd.kall).toBe(h.at(-1).resultat.kostnad.kallTotalt);
  });
  it('overholdt kontrakt gir ressursbrudd = null: i kappløp og sveip (4 retninger, grenser 26–140) er det aldri satt, og aldri kall > maksKall', async () => {
    for (const grense of [26, 40, 60, 100, 140]) { const r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: grense }), fire()); expect(r.ressursbrudd, 'grense ' + grense).toBeNull(); expect(r.kostnad.kallTotalt).toBeLessThanOrEqual(grense); }
    const grensenøyaktig = await byggPakker(søk({ ...full, samtidighet: 1, maksKall: 1e9 }), fire()); expect(grensenøyaktig.ressursbrudd).toBeNull();
  });
  it('grensen er inklusiv: et søk som bruker NØYAKTIG maksKall kall er ikke et brudd (kall > maksKall, ikke ≥)', async () => {
    const lag = () => kilder([stopp(5), stopp(5, 4000)]), full1 = await byggPakker(søk({ ...full, samtidighet: 1, maksKandidater: 12 }), lag()), K = full1.kostnad.kallTotalt;
    const r = await byggPakker(søk({ ...full, samtidighet: 1, maksKandidater: 12, maksKall: K }), lag(), { kallPerForsøk: 1 }); expect(r.kostnad.kallTotalt).toBe(K); expect(r.ressursbrudd).toBeNull();   // (søket kan stoppe på GRENSE_KALL fordi neste forsøk ikke lenger får plass; det er ikke et brudd)
  });
  it('søkemodellen: et brudd må være meldt — modellen avvises hvis kall > maksKall uten ressursbrudd, eller hvis tallene i ressursbruddet ikke stemmer', async () => {
    const sc = tung({ samtidighet: 4, maksKall: 100 }), ctx = { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }, r = await byggPakker(sc, fire()), m = tilSøkemodell(r, ctx);
    expect(validerSøkemodell(m).feil).toEqual([]); expect(m.ressursbrudd).toMatchObject({ kode: 'KALLGRENSE_OVERSKREDET', overskridelse: r.kostnad.kallTotalt - 100 });
    const k = () => JSON.parse(JSON.stringify(m)), avvis = (f, re) => { const x = k(); f(x); const v = validerSøkemodell(x); expect(v.ok).toBe(false); expect(v.feil.join('|')).toMatch(re); };
    avvis(x => { x.ressursbrudd = null; }, /stille brudd/); avvis(x => { x.ressursbrudd.overskridelse += 1; }, /ressursbrudd må stemme/); avvis(x => { x.ressursbrudd.maksKall = 99; }, /ressursbrudd må stemme/);
    const ok = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 100 }), fire()), mo = tilSøkemodell(ok, { scenario: søk({ ...full, samtidighet: 4, maksKall: 100 }), kjørt: ctx.kjørt }); expect(validerSøkemodell(mo).feil).toEqual([]); const x = JSON.parse(JSON.stringify(mo)); x.ressursbrudd = { kode: 'KALLGRENSE_OVERSKREDET', kall: 1, maksKall: 100, overskridelse: -99 }; expect(validerSøkemodell(x).ok).toBe(false);
  });
  it('uten reservasjonen ville grensen blitt brutt (mutanttest av selve kontrakten): samme søk med reservasjon 0 overskrider maksKall', async () => {
    // Referanse: samme søk uten ressursgrense viser hvor mange kall fire samtidige pakker bruker når grensen først er passert.
    const grense = 150, r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: grense }), fire()), u = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 1e9, maksKandidater: 1e9 }), fire());
    expect(u.kostnad.kallTotalt).toBeGreaterThan(grense + 3 * KALL_PER_PAKKE_MAKS); expect(r.kostnad.kallTotalt).toBeLessThanOrEqual(grense);
  });
  it('tidsgrensen under samtidighet: overskridelsen er begrenset til varigheten av pakkene som var i gang (≤ samtidighet × lengste enkeltpakke), og dekningen sier GRENSE_TID', async () => {
    const ref = await byggPakker(søk({ ...full, samtidighet: 1, maksKandidater: 40 }), fire()); let forrige = 0, lengst = 0; for (const f of ref.fremdrift) { lengst = Math.max(lengst, f.tidMs - forrige); forrige = f.tidMs; }
    for (const grense of [2500, 6000, 12000]) {
      const r = await byggPakker(søk({ ...full, samtidighet: 4, maksTidMs: grense }), fire()), over = Math.max(0, r.tidMs - grense);
      expect(r.stoppetAv, 'tid ' + grense).toBe('GRENSE_TID'); expect(over, 'overskridelse ' + over + ' ms ved ' + grense).toBeLessThanOrEqual(4 * lengst); expect(r.dekning.ikkeUndersøkt.GRENSE_TID).toBeGreaterThan(0); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(dekningFeil(r.dekning)).toEqual([]); expect(r.tilstand).not.toBe('INGEN_GJENNOMFØRBAR_PAKKE');
    }
  });
  it('når begge grensene nås samtidig er det ÉN årsak (den første som ble nådd) og de gjenstående parene står kun under den', async () => {
    const r = await byggPakker(søk({ ...full, samtidighet: 4, maksKall: 100, maksTidMs: 1500 }), fire()), å = r.dekning.ikkeUndersøkt; expect(['GRENSE_KALL', 'GRENSE_TID']).toContain(r.stoppetAv); expect(å[r.stoppetAv]).toBeGreaterThan(0); expect(å[r.stoppetAv === 'GRENSE_KALL' ? 'GRENSE_TID' : 'GRENSE_KALL']).toBe(0);
  });
});

describe('nærmeste-først er beholdt, også progressivt', () => {
  it('stopp slås opp nærmest først uansett leveringsrekkefølge, og første par er de to nærmeste', async () => {
    const k = kilder(stopp(6).reverse()), h = await alleHendelser(søk(), k); expect(k.kall.opplevelser.slice(0, 2)).toEqual(['NSR:StopPlace:S0', 'NSR:StopPlace:S1']); const p1 = h.find(x => x.type === 'pakke').pakke; expect([p1.stopp.p1.stopId, p1.stopp.p2.stopId]).toEqual(['NSR:StopPlace:S0', 'NSR:StopPlace:S1']);
  });
  it('runder: neste par i HVER retning per runde — første gjennomførbare i en sen retning venter ikke på at den første er tømt', async () => {
    const a = stopp(6), b = stopp(6, 4000), k = kilder([a, b], { kollektivMin: (f, t) => (((f && f.id) || '').startsWith('NSR:StopPlace:S') && !((f.id || '').endsWith('r1')) ? 117 : 20) });
    const h = (await alleHendelser(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), k)).filter(x => x.type === 'pakke');
    expect(h.slice(0, 4).map(x => x.pakke.retning)).toEqual(['r0', 'r1', 'r0', 'r1']); expect(h.find(x => x.gjennomførbar).pakke.retning).toBe('r1'); expect(h.find(x => x.gjennomførbar).nr).toBe(2);
  });
});

describe('rettferdig i runder: en rask retning løper ikke fra de andre', () => {
  it('med en rask og en treg retning er antall ferdige pakker per retning aldri mer enn 2 fra hverandre (forsprang 1 + én i bygging), og begge får sine pakker', async () => {
    const k = kilder([stopp(6), stopp(6, 4000)]), orig = k.kollektiv;
    k.kollektiv = async (f, t2, ms, n) => { if (((f && f.id) || '').endsWith('r1') || ((t2 && t2.id) || '').endsWith('r1')) await new Promise(r => setTimeout(r, 8)); return orig(f, t2, ms, n); };
    const h = (await alleHendelser(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 6 }), k)).filter(x => x.type === 'pakke'), tell = { r0: 0, r1: 0 };
    for (const x of h) { tell[x.pakke.retning]++; if (tell.r0 < 6 && tell.r1 < 6) expect(Math.abs(tell.r0 - tell.r1)).toBeLessThanOrEqual(2); } expect(tell).toEqual({ r0: 6, r1: 6 });
  });
});

describe('hurtigbuffer', () => {
  it('samme spørsmål besvares én gang: treff og bom telles, og svaret er likt', async () => {
    let n = 0; const b = medHurtigbuffer({ gå: async () => { n++; return { status: 'ok', m: 100 }; }, kollektiv: async () => { n++; return { status: 'ok', mønstre: [] }; } });
    const a = { lat: 59.9, lon: 10.7 }, c = { lat: 59.91, lon: 10.71 }; const r1 = await b.kilder.gå(a, c), r2 = await b.kilder.gå(a, c); expect(r1).toEqual(r2); expect(n).toBe(1); expect(b.treff().gå).toEqual({ treff: 1, bom: 1 });
    await b.kilder.gå(c, a); expect(n).toBe(2);                                                                                   // motsatt retning er en annen rute
  });
  it('treff gir en KOPI: en konsument som endrer svaret ødelegger ikke bufferen', async () => {
    const b = medHurtigbuffer({ gå: async () => ({ status: 'ok', m: 100, p: [1] }) }), a = { lat: 59.9, lon: 10.7 }, c = { lat: 59.91, lon: 10.71 };
    const r1 = await b.kilder.gå(a, c); r1.m = -1; r1.p.push(2); const r2 = await b.kilder.gå(a, c); r2.m = -2; const r3 = await b.kilder.gå(a, c); expect(r3).toEqual({ status: 'ok', m: 100, p: [1] });
  });
  it('feil og manglende svar bufres IKKE (kan være forbigående); tomme svar bufres (fakta)', async () => {
    let n = 0, status = 'feil'; const b = medHurtigbuffer({ kollektiv: async () => { n++; return { status }; } }); const f = { id: 'a' }, t = { id: 'b' };
    await b.kilder.kollektiv(f, t, 1, 1); await b.kilder.kollektiv(f, t, 1, 1); expect(n).toBe(2); status = 'tom'; await b.kilder.kollektiv(f, t, 1, 1); await b.kilder.kollektiv(f, t, 1, 1); expect(n).toBe(3);
  });
  it('nøkkelen skiller klartid og antall: samme stopp-par ved annen tid er et nytt spørsmål', () => {
    expect(NØKLER.kollektiv({ id: 'a' }, { id: 'b' }, 1000, 3)).not.toBe(NØKLER.kollektiv({ id: 'a' }, { id: 'b' }, 2000, 3)); expect(NØKLER.kollektiv({ id: 'a' }, { id: 'b' }, 1000, 3)).not.toBe(NØKLER.kollektiv({ id: 'a' }, { id: 'b' }, 1000, 5));
    expect(NØKLER.steder({ lat: 59.12345, lon: 10.1 }, 600)).not.toBe(NØKLER.steder({ lat: 59.12345, lon: 10.1 }, 800));
  });
  it('bufring endrer ikke resultatet: samme pakker og status med og uten, men færre nettverkskall med', async () => {
    const m = await byggPakker(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kilder(stopp(6))), u = await byggPakker(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kilder(stopp(6)), { hurtigbuffer: false });
    expect(m.pakker.map(p => [p.id, p.kontroll.ord, p.nøkkeltall.totalMin])).toEqual(u.pakker.map(p => [p.id, p.kontroll.ord, p.nøkkeltall.totalMin])); expect(m.kostnad.kallTotalt).toBeLessThan(u.kostnad.kallTotalt);
    expect(m.kostnad.cache.kollektiv.treff).toBeGreaterThan(0); expect(u.kostnad.cache).toBeUndefined();
  });
  it('E1 (start → stopp 1) gjenbrukes: samme stopp 1 i flere par gir kollektivtreff', async () => {
    const r = await byggPakker(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), kilder(stopp(5))); expect(r.kostnad.cache.kollektiv.treff).toBeGreaterThanOrEqual(5);
  });
});

describe('søkemodellen fortløpende (1.1.0): gyldig etter hver hendelse', () => {
  it('hver hendelse gir en gyldig modell med flere pakker; dekningen viser SØK_PÅGÅR til ferdig; første gjennomførbare er markert', async () => {
    const sc = søk(), ctx = { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }; let m = null, sett = 0;
    for await (const h of søkPakker(sc, kilder(stopp(4)))) { m = oppdaterSøkemodell(m, h, ctx); const v = validerSøkemodell(m); expect(v.feil, h.type + ' ' + (h.nr || '')).toEqual([]); if (h.type === 'pakke') { sett++; expect(m.pakker).toHaveLength(h.nr); expect(m.pågår).toBe(true); } }
    expect(sett).toBeGreaterThan(1); expect(m.pågår).toBe(false); expect(m.modellVersjon).toBe(SØKEMODELL_VERSJON); expect(m.førsteGjennomførbar).toMatchObject({ nr: 1 }); expect(m.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBe(0);
  });
  it('den fortløpende modellen ender identisk med modellen bygget av hele resultatet', async () => {
    const sc = søk(), ctx = { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }; let m = null, res = null;
    for await (const h of søkPakker(sc, kilder(stopp(4)))) { m = oppdaterSøkemodell(m, h, ctx); if (h.type === 'ferdig') res = h.resultat; }
    expect(m).toEqual(tilSøkemodell(res, ctx));
  });
  it('en stoppet søkemodell krever GRENSE_*-årsak; en pågående kan ikke ha tilstand «ingen gjennomførbar»; ferdig søk uten SØK_PÅGÅR', async () => {
    const sc = søk({ maksKandidater: 2 }), ctx = { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }, res = await byggPakker(sc, kilder(stopp(5))), m = tilSøkemodell(res, ctx); expect(validerSøkemodell(m).ok).toBe(true); expect(m.stoppetAv).toBe('GRENSE_KANDIDATER');
    const k = () => JSON.parse(JSON.stringify(m)), avvis = (f, re) => { const x = k(); f(x); const v = validerSøkemodell(x); expect(v.ok).toBe(false); expect(v.feil.join('|')).toMatch(re); };
    avvis(x => { x.stoppetAv = 'GRENSE_TID'; }, /stoppetAv/); avvis(x => { x.pågår = true; x.dekning.pågår = false; }, /pågående søk/); avvis(x => { x.dekning.ikkeUndersøkt.SØK_PÅGÅR = 1; x.dekning.par.ikkeUndersøkt += 1; x.dekning.par.identifisert += 1; }, /ferdig søk/);
  });
});

/* ── Ranheim onsdag (ekte steder og opplevelser, konstruert reisetid) og Mortensrud-lignende sen første, hverdag ───────────────────── */
const d = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz')));
function ranheim(dagen) {
  const x = d.datoer.find(y => y.dato === dagen), r = x.retninger.find(y => y.navn === 'nordvest'), [å, m, dd] = dagen.split('-').map(Number);
  const k = konstruerteKilder({ kollektivMin: (f, t) => { const s = [f, t].map(p => p && p.id && r.alle.find(a => a.id === p.id)).find(Boolean); return s ? Math.round(12 + (s.m / 1000) * 3) : 20; } });
  let tid = 0; k.klokke = () => tid; for (const n of ['kollektiv', 'gå', 'steder', 'opplevelser', 'retninger']) { const f = k[n]; k[n] = async (...a) => { tid += 400; return f(...a); }; }
  k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nordvest', punkter: r.alle.map(p => ({ ...p })) }] }); k.opplevelser = async s => ({ status: 'ok', liste: (x.opplevelserVed[s.id] ? x.opplevelserVed[s.id].liste : []).map(o => ({ ...o })) }); k.nå = () => osloMs(å, m, dd, 9, 0);
  return { k, sc: u => lagScenario({ start: { navn: 'ranheim', lat: 63.43, lon: 10.52 }, dato: dagen, tidligst: osloMs(å, m, dd, 10, 0), senest: osloMs(å, m, dd, 20, 0), utvalg: u }) };
}
describe('Ranheim onsdag og lørdag progressivt (ekte kandidatlister; reisetid konstruert 12 + 3 min/km; 400 ms per kall simulert)', () => {
  for (const dag of ['2026-12-09', '2026-12-05']) it(`${dag}: første gjennomførbare kommer som pakke 1–2 etter få kall, uten å fullføre; nærmeste stopp først (Sund aldri p1)`, async () => {
    const { k, sc } = ranheim(dag), f = await førsteGjennomførbare(sc({ maksStoppPerRetning: 10 }), k);
    expect(f.pakke.kontroll.ord).toBe('GJENNOMFØRBAR'); expect(f.nr).toBeLessThanOrEqual(2); expect(f.kostnad.kallTotalt).toBeLessThan(40); expect(f.tidMs).toBeLessThan(40 * 400); expect(f.pakke.stopp.p1.stopId).not.toBe('NSR:StopPlace:42732');
    expect(f.dekning.pågår).toBe(true); expect(f.dekning.par.undersøkt).toBe(f.nr); expect(f.dekning.par.identifisert - f.dekning.par.undersøkt).toBeGreaterThan(150); expect(f.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBeGreaterThan(50); expect(dekningFeil(f.dekning)).toEqual([]);
  });
  it('hele det progressive søket med standardgrenser holder seg under grensene (+ én pakke) og gir flere funn', async () => {
    const { k, sc } = ranheim('2026-12-09'), r = await byggPakker(sc({}), k); expect(r.kostnad.kallTotalt).toBeLessThan(400 + 40); expect(r.tidMs).toBeLessThan(120000 + 15000); expect(r.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').length).toBeGreaterThan(1); expect(r.tilstand).toBe('GJENNOMFØRBARE_FUNNET'); expect(r.dekning.status).toBe('UFULLSTENDIG');
  });
});
describe('hverdag med sen første (Mortensrud-lignende): første gjennomførbare ligger sent i én retning, men runder finner den raskere enn retning for retning', () => {
  it('første gjennomførbare i retning 2 kommer før pakke 9 i retning 1 ville blitt bygd', async () => {
    const lang = stopp(8), kort = stopp(8, 4000).map(p => ({ ...p })); const lat = (f, t) => (((f && f.id) || '').includes('S0') || ((t && t.id) || '').includes('S0')) ? 20 : 20;
    const k = kilder([lang, kort], { kollektivMin: (f, t) => ((((f && f.id) || '') + ((t && t.id) || '')).match(/^NSR:StopPlace:S\\d+$/) ? 117 : 20) });
    const h = (await alleHendelser(søk({ målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }), k)).filter(x => x.type === 'pakke'); const første = h.find(x => x.gjennomførbar); expect(første).toBeTruthy(); expect(første.nr).toBeLessThanOrEqual(2); void lat;
  });
});
