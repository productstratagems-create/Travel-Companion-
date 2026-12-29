/** v1.218.769: stedfeltene i møteplanleggerens ark (DOM). FIKTIVE treff; geokoder, stoppoppslag og reisesøk er stubbet. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
vi.mock('../src/api/entur.js', () => ({ geocodePlace: vi.fn(), fetchTripFra: vi.fn(async () => []) }));
vi.mock('../src/api/stops.js', () => ({ fetchNearbyStops: vi.fn(async () => []) }));
import { geocodePlace, fetchTripFra } from '../src/api/entur.js';
import { åpneMøte } from '../src/mote/visning.js';
import { _nullstillStedCache } from '../src/mote/stedvalg.js';
import { T0 } from './moteFikstur.js';
const T = (label, lat, lon) => ({ label, lat, lon, category: [] });
const flush = () => new Promise(r => setTimeout(r, 0));
const felt = () => [...document.querySelectorAll('#mote-ark .mote-rad')].map(r => ({ navn: r.querySelector('.mote-navn'), sted: r.querySelector('.mote-sted'), st: r.querySelector('.mote-status') }));
const skriv = async (inp, tekst, blur = true) => { inp.value = tekst; inp.dispatchEvent(new Event('input')); if (blur) { inp.dispatchEvent(new Event('blur')); await new Promise(r => setTimeout(r, 260)); await flush(); } };
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); document.body.innerHTML = ''; _nullstillStedCache(); geocodePlace.mockReset(); fetchTripFra.mockClear(); åpneMøte(document); });
afterEach(() => vi.useRealTimers());
describe('stedfeltene sier hva de forstod', () => {
  it('✓ med det valgte stedet, og de andre treffene som ett-trykks valg', async () => {
    geocodePlace.mockResolvedValue([T('Lillestrøm stasjon, Lillestrøm', 59.9556, 11.0497), T('Lillestrøm skole', 59.94, 11.02)]);
    const f = felt(); await skriv(f[1].sted, 'Lillestrøm');
    expect(f[1].st.textContent).toContain('✓ Lillestrøm stasjon, Lillestrøm'); expect(f[1].st.textContent).toContain('Ikke riktig?');
    f[1].st.querySelector('.mote-valg').click();
    expect(f[1].st.textContent).toContain('✓ Lillestrøm skole'); expect(f[1].st.querySelector('.mote-valg').textContent).toBe('Lillestrøm stasjon, Lillestrøm');
  });
  it('ikke funnet, nettfeil og utenfor Norge har hver sin tekst; feltet er aria-invalid og «Finn» er sperret', async () => {
    const f = felt();
    geocodePlace.mockResolvedValue([]); await skriv(f[1].sted, 'Lilestrøm'); expect(f[1].st.textContent).toMatch(/Fant ikke «Lilestrøm»/); expect(f[1].sted.getAttribute('aria-invalid')).toBe('true'); expect(document.getElementById('mote-finn').disabled).toBe(true);
    geocodePlace.mockRejectedValue(new Error('x')); await skriv(f[1].sted, 'Bekkestua'); expect(f[1].st.textContent).toMatch(/Kunne ikke søke/);
    geocodePlace.mockResolvedValue([T('Paris', 48.85, 2.35)]); await skriv(f[1].sted, 'Paris'); expect(f[1].st.textContent).toMatch(/utenfor Norge/);
    geocodePlace.mockResolvedValue([T('Bekkestua stasjon', 59.9161, 10.5878)]); await skriv(f[1].sted, 'Bekkestua stasjon'); expect(document.getElementById('mote-finn').disabled).toBe(false); expect(f[1].sted.getAttribute('aria-invalid')).toBe(null);
  });
  it('for kort tekst gir beskjed uten oppslag', async () => {
    const f = felt(); await skriv(f[1].sted, 'a'); expect(f[1].st.textContent).toMatch(/minst 3 tegn/); expect(geocodePlace).not.toHaveBeenCalled();
  });
  it('ny tekst sletter løsningen (ikke et gammelt treff på ny tekst)', async () => {
    geocodePlace.mockResolvedValue([T('Oslo S', 59.91, 10.75)]); const f = felt(); await skriv(f[1].sted, 'Oslo S'); expect(f[1].st.textContent).toContain('✓');
    await skriv(f[1].sted, 'Oslo S nord', false); expect(f[1].st.textContent).toBe(''); expect(f[1].sted._valgt).toBe(null);
  });
  it('to like startsteder: sagt, ikke blokkert', async () => {
    geocodePlace.mockResolvedValue([T('Oslo S', 59.91, 10.75)]); const f = felt(); f[1].navn.value = 'Kari'; await skriv(f[1].sted, 'Oslo S'); await skriv(f[2].sted, 'Jernbanetorget');
    expect(f[2].st.textContent).toMatch(/Samme sted som/); expect(document.getElementById('mote-finn').disabled).toBe(false);
  });
});
describe('«Finn møtested»', () => {
  it('navn uten startsted: beskjed i feltet, ikke stille hopp over; ingen reisesøk', async () => {
    const f = felt(); f[1].navn.value = 'Kari'; f[0].sted.value = ''; geocodePlace.mockResolvedValue([T('Oslo S', 59.91, 10.75)]); await skriv(f[2].sted, 'Oslo S');
    f[0].sted.value = 'Oslo S'; await skriv(f[0].sted, 'Oslo S');
    document.getElementById('mote-finn').click(); await flush(); await flush();
    expect(f[1].st.textContent).toMatch(/Mangler startsted for Kari/); expect(fetchTripFra).not.toHaveBeenCalled();
  });
  it('eget møtested som ikke finnes blokkerer (var: ignorert stille)', async () => {
    const f = felt(); geocodePlace.mockImplementation(async t => (t === 'Spøkelsesby' ? [] : [T(t, 59.9 + t.length / 1000, 10.7)]));
    await skriv(f[0].sted, 'Oslo S'); await skriv(f[1].sted, 'Majorstuen'); await skriv(document.getElementById('mote-mål'), 'Spøkelsesby');
    expect(document.getElementById('mote-finn').disabled).toBe(true);
    expect(document.querySelector('#mote-ark .mote-felt .mote-status').textContent).toMatch(/Fant ikke «Spøkelsesby»/);
  });
  it('gjenbruker løsningene: ingen nye geokoderkall ved «Finn»', async () => {
    geocodePlace.mockImplementation(async t => [T(t, 59.9 + t.length / 100, 10.7 + t.length / 100)]);
    const f = felt(); await skriv(f[0].sted, 'Oslo S'); await skriv(f[1].sted, 'Majorstuen stasjon'); const før = geocodePlace.mock.calls.length;
    document.getElementById('mote-finn').click(); await flush(); await flush(); await flush();
    expect(geocodePlace.mock.calls.length).toBe(før);
  });
  it('min posisjon avslått: årsaken står i feltet', async () => {
    const f = felt(); f[0].sted.value = '';
    const orig = navigator.geolocation; Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok, feil) => feil({ code: 1 }) } });
    geocodePlace.mockResolvedValue([T('Majorstuen', 59.93, 10.71)]); await skriv(f[1].sted, 'Majorstuen');
    document.getElementById('mote-finn').click(); await flush(); await flush();
    expect(f[0].st.textContent).toMatch(/avslått/); Object.defineProperty(navigator, 'geolocation', { configurable: true, value: orig });
  });
});

describe('autocomplete (v1.218.772)', () => {
  const vent = ms => new Promise(r => setTimeout(r, ms));
  const lister = () => [...document.querySelectorAll('#mote-ark .sugg-list')];
  it('forslag dukker opp mens du skriver; ett trykk velger (✓, ingen ekstra søk ved «Finn», blur overstyrer ikke)', async () => {
    geocodePlace.mockResolvedValue([T('Lillestrøm stasjon, Lillestrøm', 59.9556, 11.0497), T('Lillestrøm skole', 59.94, 11.02)]);
    const f = felt(); f[1].sted.value = 'Lilles'; f[1].sted.dispatchEvent(new Event('input')); await vent(320);
    const l = lister()[1]; expect(l.hidden).toBe(false); expect(l.querySelectorAll('.sugg-btn').length).toBe(2);
    l.querySelectorAll('.sugg-btn')[1].click();
    expect(f[1].sted.value).toBe('Lillestrøm skole'); expect(f[1].st.textContent).toContain('✓ Lillestrøm skole'); expect(l.hidden).toBe(true);
    f[1].sted.dispatchEvent(new Event('blur')); await vent(260);   // første treff skal IKKE overstyre valget
    expect(f[1].st.textContent).toContain('✓ Lillestrøm skole'); expect(f[1].sted._valgt.label).toBe('Lillestrøm skole');
    const før = geocodePlace.mock.calls.length; await skriv(f[0].sted, 'Oslo S'); expect(geocodePlace.mock.calls.length).toBeGreaterThan(før);
  });
  it('også «Eget møtested» har forslag; forslag utenfor Norge blir ikke gyldig valg', async () => {
    geocodePlace.mockResolvedValue([T('Paris, Frankrike', 48.85, 2.35)]);
    const m = document.getElementById('mote-mål'); m.value = 'Par'; m.dispatchEvent(new Event('input')); await vent(320);
    const l = lister()[3]; expect(l.querySelectorAll('.sugg-btn').length).toBe(1); l.querySelector('.sugg-btn').click();
    expect(document.querySelector('#mote-ark .mote-felt .mote-status').textContent).toMatch(/utenfor Norge/); expect(m._valgt).toBe(null); expect(document.getElementById('mote-finn').disabled).toBe(true);
  });
  it('uten valg gjelder fritekst-valideringen som før (blur → første treff + «Ikke riktig?»)', async () => {
    geocodePlace.mockResolvedValue([T('Bekkestua stasjon', 59.9161, 10.5878), T('Bekkestua skole', 59.92, 10.6)]);
    const f = felt(); await skriv(f[1].sted, 'Bekkestua'); expect(f[1].st.textContent).toContain('✓ Bekkestua stasjon'); expect(f[1].st.textContent).toContain('Ikke riktig?');
  });
  it('forlater du feltet før svaret kommer, åpnes ikke lista etterpå', async () => {
    geocodePlace.mockResolvedValue([T('Bekkestua stasjon', 59.9161, 10.5878)]);
    const f = felt(); f[0].sted.value = 'Bekkes'; f[0].sted.dispatchEvent(new Event('input')); f[0].sted.dispatchEvent(new Event('blur')); await vent(420);
    expect(lister()[0].hidden).toBe(true);
  });
});
