// Satellitter og nabobyer har en storby: Oslo-retningen bevares for pendlere (v1.218.540).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SENTRA, sentrumFor, centreward, kmTo, CENTRE_MAX_KM } from '../src/api/centre.js';

const finn = by => SENTRA.find(s => s.by === by);
const OSLO_S = { lat: 59.9139, lon: 10.7522 };
const mid = (a, b) => ({ lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 });
const mot = (p, mål) => [mid(p, mål), mål];

describe('pendlere inn mot Oslo (målt regresjon i v1.218.539)', () => {
  const stopp = { Strømmen: [59.9540, 11.0030], Skårer: [59.9780, 11.0000], Lørenskog: [59.9300, 10.9650], Høvik: [59.9060, 10.5700], Slependen: [59.8640, 10.4780] };
  for (const [navn, [lat, lon]] of Object.entries(stopp)) {
    it(navn + ': tog/buss inn mot Oslo S er «mot»', () => {
      const p = { lat, lon }; expect(centreward(p, mot(p, OSLO_S))).toBe('mot');
    });
  }
  it('Oslo-stopp som før: Mortensrud, Majorstuen, Nydalen, Grorud, Kolbotn → «mot»', () => {
    for (const [lat, lon] of [[59.8556, 10.8393], [59.9298, 10.7135], [59.9490, 10.7660], [59.9610, 10.8800], [59.8100, 10.8000]]) { const p = { lat, lon }; expect(centreward(p, mot(p, OSLO_S))).toBe('mot'); }
  });
  it('lokalbuss i Lillestrøm inn mot Lillestrøm sentrum er «mot»; bort fra både Lillestrøm og Oslo er «fra»', () => {
    const L = finn('Lillestrøm'); const p = { lat: L.lat + 0.03, lon: L.lon + 0.01 };
    expect(centreward(p, mot(p, { lat: L.lat, lon: L.lon }))).toBe('mot');
    const bort = { lat: p.lat + 0.07, lon: p.lon + 0.07 };   // nordøst, bort fra begge
    expect(centreward(p, [mid(p, bort), bort])).toBe('fra');
  });
});

describe('storby-koblinger', () => {
  const med = SENTRA.filter(s => s.storby);
  it('finnes, og peker på et sted i listen innen 40 km', () => {
    expect(med.length).toBeGreaterThanOrEqual(15);
    for (const s of med) { const b = finn(s.storby); expect(b, s.by + ' → ' + s.storby).toBeTruthy(); expect(kmTo(s, b)).toBeLessThanOrEqual(CENTRE_MAX_KM); expect(b.storby).toBeUndefined(); expect(s.by).not.toBe(s.storby); }
  });
  for (const s of SENTRA.filter(x => x.storby)) {
    it(s.by + ' → ' + s.storby + ': linje inn mot storbyen er «mot», lokal linje inn mot ' + s.by + ' er «mot»', () => {
      const b = finn(s.storby);
      // 3 km ut fra satelitten, på siden som vender bort fra storbyen (så vi står i satellitten, ikke i storbyen)
      const dy = s.lat - b.lat, dx = (s.lon - b.lon) * Math.cos(s.lat * Math.PI / 180), l = Math.hypot(dx, dy) || 1;
      const p = { lat: s.lat + (dy / l) * 3 / 111.2, lon: s.lon + (dx / l) * 3 / (111.2 * Math.cos(s.lat * Math.PI / 180)) };
      expect(sentrumFor(p).by).toBe(s.by);
      expect(centreward(p, mot(p, { lat: b.lat, lon: b.lon })), 'mot storbyen').toBe('mot');
      expect(centreward(p, mot(p, { lat: s.lat, lon: s.lon })), 'mot lokalt sentrum').toBe('mot');
      const bort = { lat: p.lat + (dy / l) * 4 / 111.2, lon: p.lon + (dx / l) * 4 / (111.2 * Math.cos(p.lat * Math.PI / 180)) };
      expect(centreward(p, [mid(p, bort), bort]), 'bort fra begge').toBe('fra');
    });
  }
});

describe('navn og dokumentasjon', () => {
  it('«mot Lillestrøm/Oslo sentrum» med storby; uendret uten', () => {
    const src = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(src).toMatch(/export function motSentrumTekst\(c\) \{[^}]*c\.storby/);
  });
  it('docs/retningschips.md nevner regelen og antall koblinger', () => {
    const doc = fs.readFileSync('docs/retningschips.md', 'utf8'); expect(doc).toContain('storby');
    expect(doc).toContain(SENTRA.filter(s => s.storby).length + ' koblinger');
  });
});
