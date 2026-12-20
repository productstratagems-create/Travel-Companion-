// v1.218.609: «Mine reisemål» — brukeren eier hjemover/jobbover (produktstrategien kap. 8.5): se, endre, slette ett felt, slette hele konteksten.
import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
const SAGT = { hjem: { navn: 'Profilhjem', stopId: 'NSR:StopPlace:7' }, jobb: { navn: 'Profiljobb', stopId: 'NSR:StopPlace:9' } };
vi.mock('../src/profil.js', async (orig) => ({ ...(await orig()), lesSagt: () => SAGT }));
import { kontekstStopp, egneStopp, lagretListe, leggTilStopp, fjernStopp, foretrukket, settForetrukket, fjernForetrukket, slettKontekst, KONTEKSTER, FORETRUKKET_KEY } from '../src/reisekontekst.js';
import { tegnKontekst } from '../src/ui/nav.js';
import { storage } from '../src/storage.js';

beforeEach(() => { storage.set(KONTEKSTER.hjem.key, ''); storage.set(KONTEKSTER.jobb.key, ''); storage.set(FORETRUKKET_KEY, ''); });
const tom = (...ider) => ider.forEach(i => storage.set(KONTEKSTER[i].key, '[]'));   // bevisst tom liste: profilreserven er ikke med
const P = { id: 'NSR:StopPlace:50', name: 'Foretrukket' };

describe('foretrukket avstigning er en egen preferanse', () => {
  it('lagres uten å røre stedene, og stedene uten å røre den', () => {
    tom('hjem');
    leggTilStopp('hjem', { id: 'H1', name: 'Hjem' }); settForetrukket('hjem', P);
    expect(foretrukket('hjem')).toEqual(P); expect(egneStopp('hjem').map(s => s.id)).toEqual(['H1']);
    fjernStopp('hjem', 'H1'); expect(foretrukket('hjem')).toEqual(P);
    leggTilStopp('hjem', { id: 'H2', name: 'Hjem 2' }); fjernForetrukket('hjem');
    expect(foretrukket('hjem')).toBe(null); expect(egneStopp('hjem').map(s => s.id)).toEqual(['H2']);
  });
  it('hjem og jobb har hver sin; jobb røres ikke av hjem', () => {
    settForetrukket('hjem', P); expect(foretrukket('jobb')).toBe(null); settForetrukket('jobb', { id: 'J', name: 'Jobbstopp' }); fjernForetrukket('hjem');
    expect(foretrukket('jobb')).toEqual({ id: 'J', name: 'Jobbstopp' });
  });
  it('personvern: bare id og navn lagres, aldri koordinater', () => {
    tom('jobb');
    settForetrukket('hjem', { ...P, lat: 59.1, lon: 10.2, sted: 'Oslo' });
    expect(JSON.parse(storage.get(FORETRUKKET_KEY)).hjem).toEqual(P);
    leggTilStopp('jobb', { id: 'J', name: 'Jobb', lat: 59.1, lon: 10.2 }); expect(JSON.parse(storage.get(KONTEKSTER.jobb.key))).toEqual([{ id: 'J', name: 'Jobb' }]);
  });
});

describe('slette', () => {
  it('uten egne valg gjelder profilreserven; å slette siste stopp skjuler den (et bevisst valg), ikke tilbake til reserven', () => {
    expect(lagretListe('hjem')).toBe(null); expect(kontekstStopp('hjem').map(s => s.name)).toEqual(['Profilhjem']);
    fjernStopp('hjem', 'NSR:StopPlace:7'); expect(lagretListe('hjem')).toEqual([]); expect(kontekstStopp('hjem')).toEqual([]);
  });
  it('slett hele konteksten: stopp og preferanse borte, reserven skjult, den andre konteksten urørt', () => {
    tom('hjem', 'jobb');
    leggTilStopp('hjem', { id: 'H1', name: 'Hjem' }); settForetrukket('hjem', P); leggTilStopp('jobb', { id: 'J1', name: 'Jobb' }); settForetrukket('jobb', P);
    slettKontekst('hjem');
    expect(kontekstStopp('hjem')).toEqual([]); expect(foretrukket('hjem')).toBe(null);
    expect(kontekstStopp('jobb').map(s => s.id)).toEqual(['J1']); expect(foretrukket('jobb')).toEqual(P);
  });
});

describe('Innstillinger: Mine reisemål (DOM)', () => {
  const mount = id => { document.body.innerHTML = ''; const el = document.createElement('div'); document.body.appendChild(el); tegnKontekst(el, id); return el; };
  it('viser steder og foretrukket avstigning hver for seg, og × på preferansen sletter bare den', () => {
    tom('hjem');
    leggTilStopp('hjem', { id: 'H1', name: 'Hjem' }); settForetrukket('hjem', P);
    const el = mount('hjem');
    expect(el.querySelector('.pref-hjem-valgt').textContent).toContain('Hjem'); expect(el.querySelector('.pref-forh-valgt').textContent).toContain('Foretrukket');
    el.querySelector('[data-fjern-forh]').click();
    expect(foretrukket('hjem')).toBe(null); expect(el.querySelector('.pref-forh-valgt').textContent).toMatch(/ingen valgt/); expect(egneStopp('hjem').map(s => s.id)).toEqual(['H1']);
  });
  it('sier hva den ikke vet: preferansen styrer ennå ikke anbefalingen', () => { expect(mount('jobb').textContent).toMatch(/Styrer ennå ikke hva appen anbefaler/); });
  it('å slette hele konteksten krever to trykk', () => {
    tom('jobb');
    leggTilStopp('jobb', { id: 'J1', name: 'Jobb' }); settForetrukket('jobb', P);
    const el = mount('jobb'), b = el.querySelector('.pref-maal-slett');
    b.click(); expect(egneStopp('jobb').length).toBe(1); expect(foretrukket('jobb')).toEqual(P);
    b.click(); expect(kontekstStopp('jobb')).toEqual([]); expect(foretrukket('jobb')).toBe(null); expect(el.querySelector('.pref-hjem-valgt').textContent).toMatch(/ingen stopp/);
  });
});
