/* VIA-SØKET FÅR HTTP 422 (v1.218.338). Rapportert: Mortensrud → via Hellerud → Tveita T ga «Ruta kunne ikke hentes. Sjekk avreise og destinasjon.»
 * Loggen: `trip → 58228 via 58198 → 59517`, `← 422`, `✗ trip HTTP 422`. Stoppene løses riktig; Entur gir opp på via-søket med full last.
 * Ett lettere via-forsøk, så reiser uten via + beskjed. Stubbede Entur-svar: at det lette søket lykkes mot ekte Entur er IKKE verifisert. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
vi.mock('../src/geo.js', () => ({ loadWalkSpeed: () => 'middels' }));
vi.mock('../src/api/adapt.js', () => ({ quayLatLon: () => null }));
const fetchMock = vi.fn();
vi.mock('../src/api/http.js', () => ({ enturFetch: (...a) => fetchMock(...a), ET_CLIENT_NAME: 'test', fetchMedFrist: (...a) => fetchMock(...a) }));
const { fetchTrip, enturFeil, erViaAvvist, RETRY_429_MS, _resetWindowProbe, _resetCoachProbe, _resetInnstilteProbe, _resetBytteProbe, _resetIderProbe, _resetAffectsProbe } = await import('../src/api/entur.js');

const svar = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) });
const reiser = () => svar(200, { data: { trip: { tripPatterns: [{ duration: 600, legs: [] }] } } });
const feil422 = () => svar(422, { errors: [{ message: 'Search too complex' }] });
const spørringer = () => fetchMock.mock.calls.map(c => JSON.parse(c[1].body).query);
const settle = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setTimeout(r, 0)); };
const VIA = { stopId: 'NSR:StopPlace:58228', toStopId: 'NSR:StopPlace:59517', via: 'Hellerud', viaStopId: 'NSR:StopPlace:58198' };
const UTEN_VIA = { stopId: 'NSR:StopPlace:58228', toStopId: 'NSR:StopPlace:59517' };
const kjør = async (dir) => { const ok = vi.fn(), feil = vi.fn(); fetchTrip(dir, ok, feil, Date.parse('2026-11-29T22:10:00Z')); await settle(); return { ok, feil }; };
beforeEach(() => { fetchMock.mockReset(); _resetWindowProbe(); _resetCoachProbe(); _resetInnstilteProbe(); _resetBytteProbe(); _resetIderProbe(); _resetAffectsProbe(); });
afterEach(() => vi.useRealTimers());

describe('via avvist med 422 → lettere via-søk', () => {
  it('ett lett via-søk: samme via-stopp, men uten pointsOnLink/steps/searchWindow og med færre reiser', async () => {
    fetchMock.mockImplementationOnce(feil422).mockImplementation(reiser);
    const { ok, feil } = await kjør(VIA); const q = spørringer();
    expect(feil).not.toHaveBeenCalled(); expect(ok).toHaveBeenCalledTimes(1);
    expect(q[0]).toContain('via:[{visit:{stopLocationIds:["NSR:StopPlace:58198"]}}]'); expect(q[0]).toContain('pointsOnLink'); expect(q[0]).toContain('searchWindow');
    expect(q[1]).toContain('via:[{visit:{stopLocationIds:["NSR:StopPlace:58198"]}}]');
    for (const tungt of ['pointsOnLink', 'steps{', 'searchWindow', 'includeRealtimeCancellations', 'affects{', 'interchangeTo']) expect(q[1], tungt).not.toContain(tungt);
    expect(q[1]).toContain('numTripPatterns:5');
    expect(ok.mock.calls[0][2]).toBe(null);                                   // via lyktes: ingen merknad
  });
  it('lett via-søk feiler også → søk uten via, og onSuccess får viaFeilet {via, status}', async () => {
    fetchMock.mockImplementationOnce(feil422).mockImplementationOnce(feil422).mockImplementation(reiser);
    const { ok, feil } = await kjør(VIA); const q = spørringer();
    expect(feil).not.toHaveBeenCalled(); expect(ok).toHaveBeenCalledTimes(1);
    expect(q).toHaveLength(4); expect(q[2]).not.toContain('via:[');   // 3: kjedens første søk (fra → via), 4: reisene uten via
    expect(ok.mock.calls[0][2]).toEqual({ viaFeilet: { via: 'Hellerud', status: 422, slag: 'avvist' } });
    expect(ok.mock.calls[0][0]).toHaveLength(1);                              // reisene uten via vises
  });
  it('feiler også søket uten via → som i dag (onError), ikke en uendelig løkke', async () => {
    fetchMock.mockImplementation(feil422);
    const { ok, feil } = await kjør(VIA);
    expect(ok).not.toHaveBeenCalled(); expect(feil).toHaveBeenCalledWith('HTTP 422'); expect(spørringer()).toHaveLength(4);
  });
  it('400 og 413 gir også lett forsøk; 401/403/404/500 gir det ikke', async () => {
    for (const s of [400, 413]) { fetchMock.mockReset(); fetchMock.mockImplementationOnce(() => svar(s, {})).mockImplementation(reiser); await kjør(VIA); expect(spørringer(), 'status ' + s).toHaveLength(2); }
    for (const s of [401, 403, 404, 500, 503]) { fetchMock.mockReset(); fetchMock.mockImplementation(() => svar(s, {})); const { feil } = await kjør(VIA); expect(spørringer(), 'status ' + s).toHaveLength(1); expect(feil).toHaveBeenCalledWith('HTTP ' + s); }
    expect([400, 413, 422].every(s => erViaAvvist({ status: s }))).toBe(true); expect(erViaAvvist({ status: 429 })).toBe(false); expect(erViaAvvist(null)).toBe(false);
  });
});

describe('429: ett nytt forsøk, aldri via-fallback', () => {
  it('429 → venter RETRY_429_MS og spør den samme spørringen én gang til (ikke lett via-søk)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fetchMock.mockImplementationOnce(() => svar(429, { message: 'rate limited' })).mockImplementation(reiser);
    const ok = vi.fn(), feil = vi.fn(); fetchTrip(VIA, ok, feil, Date.parse('2026-11-29T22:10:00Z'));
    for (let i = 0; i < 12; i++) await Promise.resolve(); expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(RETRY_429_MS + 10); for (let i = 0; i < 20; i++) await Promise.resolve();
    const q = spørringer(); expect(q).toHaveLength(2); expect(q[1]).toBe(q[0]); expect(q[1]).toContain('pointsOnLink');
    expect(ok).toHaveBeenCalledTimes(1); expect(feil).not.toHaveBeenCalled();
  });
});

describe('uten via, avbrudd og nettverk: uendret', () => {
  it('søk uten via som får 422 → ett kall og onError (ingen fallback å falle tilbake på)', async () => {
    fetchMock.mockImplementation(feil422); const { ok, feil } = await kjør(UTEN_VIA);
    expect(spørringer()).toHaveLength(1); expect(feil).toHaveBeenCalledWith('HTTP 422'); expect(ok).not.toHaveBeenCalled();
  });
  it('søk uten via som lykkes: samme spørring som før, uten viaFeilet', async () => {
    fetchMock.mockImplementation(reiser); const { ok } = await kjør(UTEN_VIA); const q = spørringer();
    expect(q).toHaveLength(1); expect(q[0]).toContain('pointsOnLink'); expect(q[0]).toContain('numTripPatterns:12'); expect(ok.mock.calls[0][2]).toBe(null);
  });
  it('AbortError (nytt søk avbrøt det gamle) gir ingen fallback og ingen feilmelding', async () => {
    fetchMock.mockImplementation(() => Promise.reject(Object.assign(new Error('avbrutt'), { name: 'AbortError' })));
    const { ok, feil } = await kjør(VIA); expect(spørringer()).toHaveLength(1); expect(ok).not.toHaveBeenCalled(); expect(feil).not.toHaveBeenCalled();
  });
  it('nettverksfeil gir ingen via-fallback', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch'))); const { feil } = await kjør(VIA);
    expect(spørringer()).toHaveLength(1); expect(feil).toHaveBeenCalledWith('Failed to fetch');
  });
  it('«også via» uendret: via-halvdelen feiler stille og reisene uten via vises (ingen viaFeilet)', async () => {
    fetchMock.mockImplementation((_u, o) => (JSON.parse(o.body).query.includes('via:[') ? feil422() : reiser()));
    const { ok, feil } = await kjør({ ...VIA, viaOgså: true });
    expect(feil).not.toHaveBeenCalled(); expect(ok).toHaveBeenCalledTimes(1); expect(ok.mock.calls[0][2]).toBe(null);
  });
});

describe('Enturs begrunnelse leses og logges', () => {
  it('enturFeil: JSON-errors, JSON-message, ren tekst, ingen kropp, ødelagt kropp', async () => {
    const e1 = await enturFeil({ status: 422, text: async () => JSON.stringify({ errors: [{ message: 'Search too complex' }] }) });
    expect(e1.message).toBe('HTTP 422'); expect(e1.status).toBe(422); expect(e1.melding).toBe('Search too complex');
    expect((await enturFeil({ status: 400, text: async () => JSON.stringify({ message: 'Bad request' }) })).melding).toBe('Bad request');
    expect((await enturFeil({ status: 502, text: async () => 'upstream   timeout' })).melding).toBe('upstream timeout');
    expect((await enturFeil({ status: 500 })).melding).toBe('');
    expect((await enturFeil({ status: 500, text: async () => { throw new Error('x'); } })).melding).toBe('');
    expect((await enturFeil({ status: 500, json: async () => ({ errors: [{ message: 'via json' }] }) })).melding).toBe('via json');
    expect((await enturFeil({ status: 422, text: async () => 'x'.repeat(500) })).melding).toHaveLength(200);
  });
});

describe('tavla: merknad og feiltekst (kilde/eksport)', () => {
  it('viaMerknadTekst: tom uten viaFeilet; ellers sier den via-navn, status og «viser reiser uten via»', async () => {
    const { viaMerknadTekst } = await import('../src/views/board.js');
    expect(viaMerknadTekst(null)).toBe(''); expect(viaMerknadTekst({})).toBe('');
    expect(viaMerknadTekst({ viaFeilet: { via: 'Hellerud', status: 422 } })).toBe('Entur klarte ikke via Hellerud akkurat nå (HTTP 422) — viser reiser uten via.');
  });
  it('feilteksten: 429 egen tekst; 4xx viser status i stedet for bare «sjekk avreise»; 5xx som før; merknadselementet finnes', () => {
    const b = fs.readFileSync('src/views/board.js', 'utf8');
    expect(b).toContain("'For mange forsøk mot Entur. Vent litt og prøv igjen.'"); expect(b).toContain("'Entur avviste søket (' + msg + ')");
    expect(b).toContain("human = 'Entur svarer ikke akkurat n\\u00e5.'");
    expect(fs.readFileSync('index.html', 'utf8')).toContain('id="board-notice"');
  });
});
