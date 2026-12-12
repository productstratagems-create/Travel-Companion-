// Vaner: slett enkeltoppføring. Hjem: skjul/vis strekning (v1.218.481).
import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { recordSmartTrip, vaneOversikt, glemVane, loadSmartHist } from '../../src/api/smart.js';
import { skjulFraHjem, visPåHjem, skjulteNøkler, skjulteStrekninger } from '../../src/api/hjemSkjult.js';
import { strekningsnøkkel } from '../../src/strekningsnøkkel.js';
import { hjemModell } from '../../src/views/hjem/modell.js';
const { hjemSkjulHtml } = await import('../../src/views/settings.js');

const NÅ = new Date('2026-11-10T08:10:00+01:00').getTime();
beforeEach(() => { localStorage.clear(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
const hist = (f, t, n = 3) => ({ key: t.toLowerCase() + '|4|wd', fromName: f, toName: t, count: n, bucket: 4, isWeekend: false, lastUsed: NÅ });

describe('slett enkeltvane', () => {
  it('fjerner bare den valgte; oversikten bærer nøkkelen', () => {
    recordSmartTrip('A', 'Mortensrud', null, null, null, null, NÅ); recordSmartTrip('A', 'Jernbanetorget', null, null, null, null, NÅ);
    const rader = vaneOversikt(NÅ); expect(rader).toHaveLength(2); expect(rader.every(r => r.nøkkel)).toBe(true);
    expect(glemVane(rader[0].nøkkel)).toBe(true);
    expect(loadSmartHist()).toHaveLength(1);
    expect(glemVane('finnes-ikke')).toBe(false); expect(glemVane(null)).toBe(false); expect(loadSmartHist()).toHaveLength(1);
  });
});

describe('skjul fra Hjem', () => {
  it('lagres, er idempotent og kan vises igjen', () => {
    expect(skjulFraHjem('Hellerud', 'Mortensrud')).toBe(true); expect(skjulFraHjem(' hellerud ', 'MORTENSRUD')).toBe(false);
    expect(skjulteNøkler().has(strekningsnøkkel('Hellerud', 'Mortensrud'))).toBe(true);
    expect(skjulteStrekninger()).toEqual([{ nøkkel: 'hellerud|mortensrud', fra: 'Hellerud', til: 'Mortensrud' }]);
    expect(visPåHjem('hellerud|mortensrud')).toBe(true); expect(skjulteNøkler().size).toBe(0);
  });
  it('modellen fjerner den fra «Mest brukt» og «Nylige», andre står; ukjent modus telles ikke', () => {
    const h = [hist('Hellerud', 'Mortensrud'), hist('Bogerud', 'Jernbanetorget', 2)];
    const alle = hjemModell({ hist: h, tripCount: () => 1, nå: NÅ });
    expect(alle.mestBrukt.map(r => r.til).sort()).toEqual(['Jernbanetorget', 'Mortensrud']);
    const m = hjemModell({ hist: h, tripCount: () => 1, nå: NÅ, skjult: new Set(['hellerud|mortensrud']) });
    expect(m.mestBrukt.map(r => r.til)).toEqual(['Jernbanetorget']); expect(m.nylige.map(r => r.til)).toEqual(['Jernbanetorget']);
  });
  it('innstillingene lister kandidater med «skjul» og de skjulte med «vis igjen»', () => {
    const k = [{ from: 'Hellerud', to: 'Mortensrud' }, { from: 'Bogerud', to: 'Jernbanetorget' }];
    const html = hjemSkjulHtml(k, [{ nøkkel: 'hellerud|mortensrud', fra: 'Hellerud', til: 'Mortensrud' }]);
    expect(html).toMatch(/mem-hjem-skjul[^>]*data-fra="Bogerud"/); expect(html).not.toMatch(/mem-hjem-skjul[^>]*data-fra="Hellerud"/);
    expect(html).toMatch(/mem-hjem-vis[^>]*data-hk="hellerud\|mortensrud"/);
  });
});
