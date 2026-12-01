/**
 * Live-tracer: (A) User-Agent som Wikimedia godtar i Node, og (B) kildestatus pr. underkilde og feilgrunner i opptakene, så en svelget kildefeil (Wikidata 403) aldri igjen ser ut som «0 treff».
 * Bakgrunn: docs/wikidata-avklaring.md. Ingen nett: fetch injiseres.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { KLIENT_UA, hentHoder, lagHentere, målt, kildeAdvarsler, rapportB2, sammendragMd } from '../scratchpad/tracerPakker.mjs';

const svar = (status, kropp = '{}') => ({ ok: status >= 200 && status < 300, status, json: async () => JSON.parse(kropp), text: async () => kropp });

describe('A: User-Agent for live-adapterne i Node', () => {
  it('har en produktnavn/versjon-UA (ikke «node», ikke tom), uten personopplysninger, og Accept når den trengs', () => {
    expect(KLIENT_UA).toMatch(/^[A-Za-z][\w.-]*\/\d+(\.\d+)*$/); expect(KLIENT_UA).not.toMatch(/^node|undici|@|https?:/i);
    expect(hentHoder('application/json')).toEqual({ 'User-Agent': KLIENT_UA, Accept: 'application/json' }); expect(hentHoder()).toEqual({ 'User-Agent': KLIENT_UA });
  });
  it('json() og tekst() sender User-Agent på HVER forespørsel (også tekst uten Accept)', async () => {
    const sett = []; const h = lagHentere(async (url, o) => { sett.push({ url, h: o.headers }); return svar(200, '{"a":1}'); });
    expect(await h.json('https://query.wikidata.org/sparql?x=1')).toEqual({ a: 1 }); expect(await h.tekst('https://wfs.geonorge.no/x')).toBe('{"a":1}');
    expect(sett.map(s => s.h['User-Agent'])).toEqual([KLIENT_UA, KLIENT_UA]); expect(sett[0].h.Accept).toBe('application/json'); expect(sett[1].h.Accept).toBeUndefined();
  });
  it('en 403 kaster fortsatt («HTTP 403», adapteren svelger ikke feilen selv) og loggføres pr. vert', async () => {
    const h = lagHentere(async () => svar(403, 'Please set a user-agent')); await expect(h.json('https://query.wikidata.org/sparql')).rejects.toThrow('HTTP 403'); await expect(h.json('https://query.wikidata.org/sparql?y')).rejects.toThrow('HTTP 403');
    expect(h.feilgrunner()).toEqual({ 'query.wikidata.org': { 'HTTP 403': 2 } });
  });
  it('nettverksfeil (kast) loggføres også, med verten', async () => {
    const h = lagHentere(async () => { throw new Error('timeout'); }); await expect(h.tekst('https://api.miljodirektoratet.no/x')).rejects.toThrow('timeout'); expect(h.feilgrunner()['api.miljodirektoratet.no']).toEqual({ timeout: 1 });
  });
});

describe('B: kildestatus pr. underkilde i opptakene', () => {
  const kilderMed = svar => ({ opplevelser: async () => svar.shift(), retninger: async () => ({ status: 'ok' }), steder: async () => ({ status: 'ok' }), gå: async () => ({ status: 'ok' }), kollektiv: async () => ({ status: 'ok' }) });
  const ok3 = { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' }, wdFeil = { turrute: 'ok', miljodir: 'ok', wikidata: 'feil' };
  it('målt() teller ok/feil pr. underkilde fra opplevelser-svaret, og en delvis feil er synlig selv om totalstatusen er «ok»', async () => {
    const m = målt(kilderMed([{ status: 'ok', liste: [], kilder: ok3 }, { status: 'ok', liste: [], kilder: wdFeil }, { status: 'ok', liste: [], kilder: wdFeil }]));
    for (let i = 0; i < 3; i++) await m.kilder.opplevelser({});
    expect(m.kildestatus()).toEqual({ turrute: { ok: 3, feil: 0, mangler: 0 }, miljodir: { ok: 3, feil: 0, mangler: 0 }, wikidata: { ok: 1, feil: 2, mangler: 0 } });
    expect(m.øyeblikk().opplevelser.feil).toBe(0);   // totalstatusen sa «ok» hele veien — nettopp derfor var feilen usynlig
  });
  it('nullstill() nuller kildestatus; svar uten underkilde-status (eldre adapter) gir tom oversikt, ikke kast', async () => {
    const m = målt(kilderMed([{ status: 'ok', liste: [], kilder: wdFeil }, { status: 'ok', liste: [] }])); await m.kilder.opplevelser({}); await m.kilder.opplevelser({}); expect(m.kildestatus().wikidata.feil).toBe(1); m.nullstill(); expect(m.kildestatus()).toEqual({});
  });
  it('feilgrunner() hentes fra adapteren hvis den har den, ellers tomt', () => { expect(målt({ ...kilderMed([]), feilgrunner: () => ({ v: { 'HTTP 403': 5 } }) }).feilgrunner()).toEqual({ v: { 'HTTP 403': 5 } }); expect(målt(kilderMed([])).feilgrunner()).toEqual({}); });
  it('kildeAdvarsler: tom når alt er ok; ellers én linje pr. kilde med feil, med antall og årsak (403)', () => {
    expect(kildeAdvarsler({ wikidata: { ok: 32, feil: 0, mangler: 0 } }, {})).toEqual([]);
    const a = kildeAdvarsler({ turrute: { ok: 32, feil: 0, mangler: 0 }, wikidata: { ok: 0, feil: 32, mangler: 0 } }, { 'query.wikidata.org': { 'HTTP 403': 32 } });
    expect(a).toHaveLength(1); expect(a[0]).toMatch(/^ADVARSEL: wikidata feilet for 32 av 32 oppslag/); expect(a[0]).toMatch(/query\.wikidata\.org: HTTP 403 ×32/); expect(a[0]).toMatch(/kandidater/);
  });
});

describe('B: rapportene sier fra om kildefeil — høyt, øverst', () => {
  // Utgangspunkt: et ekte innspilt B4-opptak (eldre opptak har ingen kildestatus). Vi legger bare til kildestatus/advarsler på første startpunkt.
  const opptak = () => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-b4-2026-12-01.json.gz')));
  const med = adv => { const r = opptak(), s = r.kjøringer[0].startpunkter[0]; s.kildestatus = { turrute: { ok: 3, feil: 0, mangler: 0 }, wikidata: { ok: 0, feil: 3, mangler: 0 } }; s.feilgrunner = { 'query.wikidata.org': { 'HTTP 403': 3 } }; s.advarsler = adv; return r; };
  it('rapportB2: advarselsseksjon FØR resultatene, med advarselstekst og kildetabell, når en kilde har feilet', () => {
    const a = ['ADVARSEL: wikidata feilet for 3 av 3 oppslag — kandidater fra kilden er tapt'], md = rapportB2(med(a));
    expect(md).toContain('## ADVARSEL: kilder feilet'); expect(md).toContain(a[0]); expect(md.indexOf('## ADVARSEL: kilder feilet')).toBeLessThan(md.indexOf('## 1. Resultat')); expect(md).toMatch(/\| wikidata \| 0 \| 3 \| 0 \|/); expect(md).toMatch(/\| turrute \| 3 \| 0 \| 0 \|/);
  });
  it('ingen advarselsseksjon når alt er ok, og eldre opptak uten kildestatus gir ingen seksjon og ingen feil', () => {
    expect(rapportB2(med([]))).not.toContain('ADVARSEL: kilder feilet'); expect(rapportB2(opptak())).not.toContain('ADVARSEL'); expect(() => sammendragMd({ modus: 'x', kjørt: 'y', antakelser: { merking: 'm' }, startpunkter: [] })).not.toThrow();
  });
  it('sammendragMd (standardmodus) har samme advarselsseksjon', () => { const r = { modus: 'standard', kjørt: '2026-12-01T00:00:00Z', startpunkter: [{ navn: 'ranheim', pakker: [], forsøk: [], kildestatus: { wikidata: { ok: 0, feil: 2, mangler: 0 } }, advarsler: ['ADVARSEL: wikidata feilet for 2 av 2 oppslag'] }] }; expect(sammendragMd(r)).toContain('## ADVARSEL: kilder feilet'); });
});
