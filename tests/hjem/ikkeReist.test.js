// «Strekninger på Hjem» (Mest brukt, Nylige) og skjul-lista i Innstillinger skal bare ha strekninger brukeren HAR REIST (v1.218.494).
// Rapportert: «veldig mange strekninger som listes her, men som bruker ikke har reist.» En startet-men-ikke-bekreftet reise (`count` 0, bare `startet`) er ikke en reist strekning (docs: v1.218.105).
import { describe, it, expect } from 'vitest';
import { routeShortcuts } from '../../src/ui/favs.js';
import { hjemModell } from '../../src/views/hjem/modell.js';

const NÅ = Date.parse('2026-12-12T09:00:00Z');
const h = (fra, til, o = {}) => ({ key: til + '|4|wd', fromName: fra, toName: til, count: 0, startet: 0, bucket: 4, isWeekend: false, lastUsed: NÅ - 1000, ...o });
const fav = (from, to, o = {}) => ({ id: from + to, type: 'route', from, to, uses: 0, ...o });
const tell = () => 0;

describe('routeShortcuts: bare reiste strekninger fra vaner', () => {
  it('før-bildet: startet uten bekreftelse (count 0) var med; nå ikke', () => {
    const r = routeShortcuts([], [h('A', 'B', { startet: 3 }), h('C', 'D', { count: 2 })], tell, 50);
    expect(r.map(x => x.to)).toEqual(['D']);
  });
  it('stjernemerket (lagret) står uten reiser; en vane med ≥ 1 bekreftet reise står', () => {
    expect(routeShortcuts([fav('X', 'Y')], [], tell, 50).map(x => x.to)).toEqual(['Y']);
    expect(routeShortcuts([], [h('P', 'Q', { count: 1 })], tell, 50).length).toBe(1);
  });
  it('en stjernemerket strekning med samme par som en uforsøkt vane: står (lagret)', () => { expect(routeShortcuts([fav('A', 'B')], [h('A', 'B', { startet: 5 })], tell, 50).length).toBe(1); });
});

describe('Hjem', () => {
  it('Mest brukt og Nylige har ikke strekninger uten bekreftet reise', () => {
    const hist = [h('A', 'B', { startet: 4 }), h('C', 'D', { count: 3 }), h('E', 'F', { count: 0, startet: 0 })];
    const m = hjemModell({ hist, tripCount: () => 0, nå: NÅ });
    expect(m.mestBrukt.map(r => r.til)).toEqual(['D']); expect(m.nylige.map(r => r.til)).toEqual(['D']);
  });
});
