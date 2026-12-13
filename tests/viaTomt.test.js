// Via-stopp i Velg rute ga TOM liste uten forklaring (v1.218.501): Enturs via-søk kan svare 200 med null reiser.
// Nå: lett via-søk → via-kjede (fra → via, via → til) → ærlig beskjed. Stubbede Entur-svar; mot ekte Entur er IKKE prøvd.
import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
vi.mock('../src/geo.js', () => ({ loadWalkSpeed: () => 'middels' }));
vi.mock('../src/api/adapt.js', () => ({ quayLatLon: () => null }));
const fetchMock = vi.fn();
vi.mock('../src/api/http.js', () => ({ enturFetch: (...a) => fetchMock(...a), ET_CLIENT_NAME: 'test', fetchMedFrist: (...a) => fetchMock(...a) }));
const { fetchTrip, _resetWindowProbe, _resetCoachProbe, _resetInnstilteProbe, _resetBytteProbe, _resetIderProbe, _resetAffectsProbe } = await import('../src/api/entur.js');
const { viaKjede, skjøt } = await import('../src/viaKjede.js');
const { viaMerknadTekst } = await import('../src/views/board.js');

const svar = body => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body), text: () => Promise.resolve('') });
const tomt = () => svar({ data: { trip: { tripPatterns: [] } } });
const T = (hm) => `2026-11-29T${hm}:00+01:00`;
const ben = (mode, kode, s, e, fra = 'X', til = 'Y') => ({ mode, expectedStartTime: T(s), expectedEndTime: T(e), fromPlace: { name: fra }, toPlace: { name: til }, line: { publicCode: kode }, serviceJourney: { id: 'SJ' + kode + s } });
const tp = (...legs) => ({ duration: 600, legs });
const med = (...tps) => svar({ data: { trip: { tripPatterns: tps } } });
const spørringer = () => fetchMock.mock.calls.map(c => JSON.parse(c[1].body).query);
const settle = async () => { for (let i = 0; i < 25; i++) await new Promise(r => setTimeout(r, 0)); };
const VIA = { stopId: 'NSR:StopPlace:1', toStopId: 'NSR:StopPlace:3', via: 'Hellerud', viaStopId: 'NSR:StopPlace:2' };
const kjør = async dir => { const ok = vi.fn(), feil = vi.fn(); fetchTrip(dir, ok, feil, Date.parse(T('06:40'))); await settle(); return { ok, feil }; };
beforeEach(() => { fetchMock.mockReset(); _resetWindowProbe(); _resetCoachProbe(); _resetInnstilteProbe(); _resetBytteProbe(); _resetIderProbe(); _resetAffectsProbe(); });
/** Svarer etter hva spørringen ber om: via-søk (via:[…]) → tomt; fra→via; via→til. */
const entur = ({ viaSvar = tomt, a = () => tomt(), b = () => tomt() }) => fetchMock.mockImplementation((_u, o) => {
  const q = JSON.parse(o.body).query;
  if (q.includes('via:[')) return viaSvar();
  if (q.includes('to:{place:"NSR:StopPlace:2"}')) return a();
  if (q.includes('from:{place:"NSR:StopPlace:2"}')) return b();
  return tomt();
});

describe('via-søk som svarer tomt (HTTP 200, ingen reiser)', () => {
  it('REGRESJON: tom via-respons er ikke «ingen reiser» — det lette søket prøves, og lykkes det vises reisene', async () => {
    let via = 0; fetchMock.mockImplementation((_u, o) => { const q = JSON.parse(o.body).query; if (q.includes('via:[')) { via++; return via === 1 ? tomt() : med(tp(ben('metro', '3', '06:48', '07:13'))); } return tomt(); });
    const { ok, feil } = await kjør(VIA); expect(feil).not.toHaveBeenCalled(); expect(ok.mock.calls[0][0]).toHaveLength(1); expect(via).toBeGreaterThanOrEqual(2); expect(ok.mock.calls[0][2]).toBe(null);
  });
  it('tomt også lett → via-kjeden: fra→via og via→til søkes, og reisene settes sammen (merket _via + info slag «kjede»)', async () => {
    entur({ a: () => med(tp(ben('metro', '3', '06:48', '07:01', 'Mortensrud', 'Hellerud'))), b: () => med(tp(ben('metro', '2', '06:50', '06:55', 'Hellerud', 'Tveita')), tp(ben('metro', '2', '07:05', '07:10', 'Hellerud', 'Tveita'))) });
    const { ok } = await kjør(VIA); const r = ok.mock.calls[0][0]; expect(r).toHaveLength(1); expect(r[0]._via).toBe('Hellerud'); expect(r[0].legs.map(l => l.line.publicCode)).toEqual(['3', '2']);
    expect(r[0].legs[1].expectedStartTime).toBe(T('07:05'));   // første avgang ≥ ankomst 07:01 + 2 min — ikke 06:50
    expect(r[0].duration).toBe(22 * 60); expect(ok.mock.calls[0][2]).toEqual({ viaFeilet: { via: 'Hellerud', status: 200, slag: 'kjede' } });
  });
  it('ingen kjede heller → tom liste MED forklaring (slag «tom»), aldri stille', async () => {
    entur({ a: () => med(tp(ben('metro', '3', '06:48', '07:01'))), b: () => tomt() });
    const { ok } = await kjør(VIA); expect(ok.mock.calls[0][0]).toHaveLength(0); expect(ok.mock.calls[0][2]).toEqual({ viaFeilet: { via: 'Hellerud', status: 200, slag: 'tom' } });
  });
  it('uten via-stopp rører ingenting av dette (tomt svar er tomt)', async () => {
    fetchMock.mockImplementation(tomt); const { ok } = await kjør({ stopId: 'NSR:StopPlace:1', toStopId: 'NSR:StopPlace:3' }); expect(ok.mock.calls[0][0]).toHaveLength(0); expect(ok.mock.calls[0][2]).toBe(null); expect(spørringer().length).toBe(1);
  });
});

describe('viaKjede (ren)', () => {
  const A = [tp(ben('bus', '1', '06:00', '06:30')), tp(ben('bus', '1', '06:20', '06:50')), tp(ben('bus', '1', '06:40', '07:10')), tp(ben('bus', '1', '07:00', '07:30'))];
  it('høyst 3 første-halvdeler (≤ 4 søk), bytte-margin 2 min på via-stedet, sortert på ankomst', async () => {
    const kall = []; const B = async t => { kall.push(t); return [tp(ben('bus', '2', '06:30', '07:00')), tp(ben('bus', '2', '06:52', '07:20')), tp(ben('bus', '2', '07:12', '07:40'))].filter(x => Date.parse(x.legs[0].expectedStartTime) >= t); };
    const r = await viaKjede(async () => A, B, Date.parse(T('05:50')), { viaNavn: 'V' });
    expect(r.anrop).toBeLessThanOrEqual(4); expect(kall).toEqual([Date.parse(T('06:32')), Date.parse(T('06:52')), Date.parse(T('07:12'))]);
    expect(r.reiser.map(x => x.legs[1].expectedStartTime)).toEqual([T('06:52'), T('06:52'), T('07:12')]);   // første avgang ≥ egen ankomst + 2 min (06:30→06:52, 06:50→06:52, 07:10→07:12)
    expect(r.reiser.every(x => x._via === 'V')).toBe(true);
    const slutt = r.reiser.map(x => Date.parse(x.legs[1].expectedEndTime)); expect(slutt).toEqual([...slutt].sort((a, b) => a - b));
  });
  it('en gå-bit på under 1 min i skjøten fjernes', () => {
    const a = tp(ben('bus', '1', '06:00', '06:30'), { mode: 'foot', expectedStartTime: T('06:30'), expectedEndTime: T('06:30') }), b = tp({ mode: 'foot', expectedStartTime: T('06:32'), expectedEndTime: T('06:32') }, ben('bus', '2', '06:35', '07:00'));
    expect(skjøt(a, b, 'V').legs.map(l => l.mode)).toEqual(['bus', 'bus']);
  });
});

describe('beskjeden over lista', () => {
  it('tre utfall har hver sin tekst; ingen info gir ingen tekst', () => {
    expect(viaMerknadTekst({ viaFeilet: { via: 'Hellerud', status: 200, slag: 'kjede' } })).toMatch(/satt sammen av fra → Hellerud og Hellerud → til/);
    expect(viaMerknadTekst({ viaFeilet: { via: 'Hellerud', status: 200, slag: 'tom' } })).toMatch(/Fant ingen reise via Hellerud.*Prøv uten via/);
    expect(viaMerknadTekst({ viaFeilet: { via: 'Hellerud', status: 422, slag: 'avvist' } })).toMatch(/Entur klarte ikke via Hellerud.*HTTP 422/); expect(viaMerknadTekst(null)).toBe('');
  });
});
